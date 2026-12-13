import { describe, expect, it } from "vitest";
import { createFollowupSchema, updateFollowupSchema, listFollowupsSchema } from "../src/schemas/followup.js";

describe("createFollowupSchema", () => {
  const valid = { customer_name: " Priya Shah ", title: "Send proposal", due_at: "2026-12-20T15:00:00+05:30" };

  it("trims text and normalises due_at to UTC ISO", () => {
    const out = createFollowupSchema.parse(valid);
    expect(out.customer_name).toBe("Priya Shah");
    expect(out.due_at).toBe("2026-12-20T09:30:00.000Z");
  });

  it("rejects missing required fields", () => {
    expect(() => createFollowupSchema.parse({ title: "x", due_at: "2026-12-20" })).toThrow();
    expect(() => createFollowupSchema.parse({ ...valid, customer_name: "   " })).toThrow();
  });

  it("rejects invalid dates, emails and enums", () => {
    expect(() => createFollowupSchema.parse({ ...valid, due_at: "next friday" })).toThrow(/valid date/);
    expect(() => createFollowupSchema.parse({ ...valid, contact_email: "nope" })).toThrow();
    expect(() => createFollowupSchema.parse({ ...valid, priority: "urgent" })).toThrow();
  });

  it("rejects fields the client must not set (user_id, source)", () => {
    expect(() => createFollowupSchema.parse({ ...valid, user_id: "x" })).toThrow();
    expect(() => createFollowupSchema.parse({ ...valid, source: "claude" })).toThrow();
  });

  it("turns empty optional strings into null", () => {
    const out = createFollowupSchema.parse({ ...valid, company: "", contact_email: "" });
    expect(out.company).toBeNull();
    expect(out.contact_email).toBeNull();
  });
});

describe("updateFollowupSchema", () => {
  it("allows partial updates", () => {
    expect(updateFollowupSchema.parse({ status: "completed" })).toEqual({ status: "completed" });
  });
  it("rejects an empty patch", () => {
    expect(() => updateFollowupSchema.parse({})).toThrow(/at least one field/);
  });
});

describe("listFollowupsSchema", () => {
  it("coerces limit from a query string and applies defaults", () => {
    expect(listFollowupsSchema.parse({ limit: "5" }).limit).toBe(5);
    expect(listFollowupsSchema.parse({}).limit).toBe(100);
  });
});
