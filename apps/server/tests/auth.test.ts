import { describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { generateRawKey, hashKey } from "../src/services/apiKeys.js";

// These tests never reach the database: requests are rejected before any query.
const app = createApp();

describe("health", () => {
  it("responds ok", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("ok");
  });
});

describe("REST auth", () => {
  it("rejects requests without a session token", async () => {
    const res = await request(app).get("/api/followups");
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("unauthorized");
  });
  it("returns JSON 404 for unknown API routes", async () => {
    const res = await request(app).get("/api/nope");
    expect(res.status).toBe(404);
  });
});

describe("MCP auth", () => {
  it("rejects requests without an API key", async () => {
    const res = await request(app).post("/mcp").send({ jsonrpc: "2.0", id: 1, method: "tools/list" });
    expect(res.status).toBe(401);
    expect(res.body.error.message).toMatch(/Authorization: Bearer/);
  });
  it("rejects keys with the wrong format", async () => {
    const res = await request(app).post("/mcp").set("Authorization", "Bearer abc").send({});
    expect(res.status).toBe(401);
  });
  it("GET /mcp is 405 in stateless mode", async () => {
    const res = await request(app).get("/mcp");
    expect(res.status).toBe(405);
  });
});

describe("API key helpers", () => {
  it("generates unique, prefixed, high-entropy keys", () => {
    const a = generateRawKey();
    const b = generateRawKey();
    expect(a).toMatch(/^ffk_[A-Za-z0-9_-]{43}$/);
    expect(a).not.toBe(b);
  });
  it("hashes deterministically", () => {
    expect(hashKey("ffk_x")).toBe(hashKey("ffk_x"));
    expect(hashKey("ffk_x")).toHaveLength(64);
  });
});
