/**
 * End-to-end tests against a REAL Supabase project (no mocks).
 * They run only when SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and SUPABASE_SECRET_KEY are set,
 * e.g.:  npm test  (with a filled-in .env at the repo root, loaded below).
 *
 * Each run creates two throwaway users and deletes them (and their data) at the end.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import request from "supertest";
import { createClient } from "@supabase/supabase-js";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { createApp } from "../src/app.js";

try {
  process.loadEnvFile(new URL("../../../.env", import.meta.url).pathname);
} catch {
  /* no .env file: rely on the real environment */
}

const URL_ = process.env.SUPABASE_URL;
const PUB = process.env.SUPABASE_PUBLISHABLE_KEY ?? process.env.SUPABASE_ANON_KEY;
const SECRET = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
const enabled = Boolean(URL_ && PUB && SECRET);

describe.skipIf(!enabled)("integration (real Supabase)", () => {
  const app = createApp();
  const admin = enabled ? createClient(URL_!, SECRET!, { auth: { persistSession: false } }) : null!;
  const users: { id: string; token: string }[] = [];
  let server: Server;
  let baseUrl: string;

  async function makeUser() {
    const email = `test+${Date.now()}${Math.random().toString(36).slice(2, 6)}@followupflow.test`;
    const password = "Test-password-123!";
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    if (error) throw error;
    const pub = createClient(URL_!, PUB!, { auth: { persistSession: false } });
    const { data: s, error: e2 } = await pub.auth.signInWithPassword({ email, password });
    if (e2) throw e2;
    const u = { id: data.user.id, token: s.session!.access_token };
    users.push(u);
    return u;
  }

  beforeAll(async () => {
    server = app.listen(0);
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    server?.close();
    for (const u of users) await admin.auth.admin.deleteUser(u.id); // cascades to their rows
  });

  it("REST: full create -> list -> get -> update -> stats -> delete cycle", async () => {
    const u = await makeUser();
    const auth = { Authorization: `Bearer ${u.token}` };

    const created = await request(app)
      .post("/api/followups")
      .set(auth)
      .send({ customer_name: "Priya Shah", company: "Acme", title: "Send proposal", due_at: "2020-01-01T10:00:00Z", priority: "high" });
    expect(created.status).toBe(201);
    const f = created.body.data;
    expect(f).toMatchObject({ customer_name: "Priya Shah", status: "pending", source: "web", user_id: u.id });

    const list = await request(app).get("/api/followups?search=acme").set(auth);
    expect(list.body.data.map((x: { id: string }) => x.id)).toContain(f.id);

    const overdue = await request(app).get("/api/followups?due=overdue").set(auth);
    expect(overdue.body.data).toHaveLength(1);

    const stats1 = await request(app).get("/api/followups/stats").set(auth);
    expect(stats1.body.data.overdue).toBe(1);

    const done = await request(app).patch(`/api/followups/${f.id}`).set(auth).send({ status: "completed" });
    expect(done.status).toBe(200);
    expect(done.body.data.status).toBe("completed");
    expect(done.body.data.completed_at).not.toBeNull();

    const reopened = await request(app).patch(`/api/followups/${f.id}`).set(auth).send({ status: "pending" });
    expect(reopened.body.data.completed_at).toBeNull();

    const bad = await request(app).patch(`/api/followups/${f.id}`).set(auth).send({ due_at: "whenever" });
    expect(bad.status).toBe(400);

    const del = await request(app).delete(`/api/followups/${f.id}`).set(auth);
    expect(del.status).toBe(204);
    const gone = await request(app).get(`/api/followups/${f.id}`).set(auth);
    expect(gone.status).toBe(404);
  });

  it("REST: users cannot see or change each other's follow-ups", async () => {
    const a = await makeUser();
    const b = await makeUser();
    const created = await request(app)
      .post("/api/followups")
      .set({ Authorization: `Bearer ${a.token}` })
      .send({ customer_name: "Secret", title: "Private", due_at: "2030-01-01T10:00:00Z" });
    const id = created.body.data.id;
    const asB = { Authorization: `Bearer ${b.token}` };
    expect((await request(app).get(`/api/followups/${id}`).set(asB)).status).toBe(404);
    expect((await request(app).patch(`/api/followups/${id}`).set(asB).send({ title: "x" })).status).toBe(404);
    expect((await request(app).delete(`/api/followups/${id}`).set(asB)).status).toBe(404);
    expect((await request(app).get(`/api/followups`).set(asB)).body.data).toHaveLength(0);
  });

  it("MCP: Claude-style client can create, list, update and delete via the official SDK", async () => {
    const u = await makeUser();
    const keyRes = await request(app).post("/api/api-key").set({ Authorization: `Bearer ${u.token}` });
    expect(keyRes.status).toBe(201);
    const apiKey: string = keyRes.body.data.key.key;
    expect(apiKey).toMatch(/^ffk_/);

    const client = new Client({ name: "integration-test", version: "1.0.0" });
    await client.connect(
      new StreamableHTTPClientTransport(new URL(`${baseUrl}/mcp`), {
        requestInit: { headers: { Authorization: `Bearer ${apiKey}` } },
      }),
    );

    const tools = await client.listTools();
    expect(tools.tools.map((t) => t.name).sort()).toEqual(
      ["create_followup", "delete_followup", "get_followup", "list_followups", "update_followup"],
    );

    const text = (r: unknown) => ((r as { content: { text: string }[] }).content[0].text);
    const idOf = (r: unknown) => text(r).match(/"id": "([0-9a-f-]{36})"/)![1];

    const created = await client.callTool({
      name: "create_followup",
      arguments: { customer_name: "Rahul Mehta", company: "Globex", title: "Demo call", due_at: "2030-05-01T15:00:00+05:30", channel: "call" },
    });
    expect(created.isError).toBeFalsy();
    const id = idOf(created);

    // The record Claude created is visible to the human in the web app, flagged as from Claude.
    const web = await request(app).get(`/api/followups/${id}`).set({ Authorization: `Bearer ${u.token}` });
    expect(web.body.data).toMatchObject({ source: "claude", customer_name: "Rahul Mehta", due_at: "2030-05-01T09:30:00+00:00" });

    const listed = await client.callTool({ name: "list_followups", arguments: { search: "globex" } });
    expect(text(listed)).toContain("Found 1 follow-up");

    const updated = await client.callTool({ name: "update_followup", arguments: { id, status: "completed" } });
    expect(text(updated)).toContain('"status": "completed"');

    const invalid = await client.callTool({ name: "create_followup", arguments: { customer_name: "X", title: "Y", due_at: "tomorrow-ish" } });
    expect(invalid.isError).toBe(true);
    expect(text(invalid)).toMatch(/valid date/);

    const deleted = await client.callTool({ name: "delete_followup", arguments: { id } });
    expect(text(deleted)).toContain("Deleted");
    const missing = await client.callTool({ name: "get_followup", arguments: { id } });
    expect(missing.isError).toBe(true);

    await client.close();

    // Rotating the key invalidates the old one.
    await request(app).post("/api/api-key").set({ Authorization: `Bearer ${u.token}` });
    const stale = await request(app).post("/mcp").set("Authorization", `Bearer ${apiKey}`).send({});
    expect(stale.status).toBe(401);
  });
});
