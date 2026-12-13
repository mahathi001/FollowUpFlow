# Architecture and design decisions

## Components

| Component | Responsibility | Talks to |
|---|---|---|
| React web app | Login, dashboard, edit forms, Connect Claude page | REST API (`/api`) with the user's Supabase session JWT |
| REST API (Express) | CRUD for the web app | Service layer |
| MCP server (`/mcp`) | 5 tools for Claude | Service layer |
| Service layer | Validation, ownership, queries | Supabase Postgres |
| Supabase | Postgres data + user accounts | |

Both "doors" (REST for people, MCP for Claude) call the **same service functions with the same zod schemas**, so a rule is written once and enforced for both.

## Request flows

**Claude creates a follow-up**
1. User types a request in Claude. Claude decides to call `create_followup` and converts "next Friday 3pm" to an ISO date itself.
2. Claude sends a JSON-RPC `tools/call` POST to `/mcp` with `Authorization: Bearer ffk_...`.
3. `requireApiKey` hashes the key (SHA-256) and looks up the owner in `api_keys`.
4. A fresh MCP server is built for that user; the tool re-validates input with zod and inserts the row with `source = 'claude'`.
5. The response includes a deep link. The dashboard polls every 8s, so the new row appears with a "via Claude" badge.

**A person edits it**
1. Web app sends `PATCH /api/followups/:id` with the Supabase session JWT.
2. `requireUser` verifies the JWT with Supabase Auth; the service updates the row only where `user_id` matches.
3. A database trigger maintains `updated_at` and `completed_at`.

## Key decisions

| Decision | Why | Tradeoff |
|---|---|---|
| Personal API key in a header for MCP auth | Supported by Claude custom connectors on all plans; per-user isolation; fast to build | Users copy a key once. OAuth would be smoother and is the natural next step. |
| Stateless Streamable HTTP | Works on serverless (no sticky sessions); simple | No server-initiated notifications (not needed here) |
| JSON responses (`enableJsonResponse`) | Simpler than SSE streams on serverless | No streaming of partial results (tools are fast) |
| One Express app for REST + MCP | Single deployment, shared logic, same domain (no CORS for the web app) | Both scale together (fine at this size) |
| Server uses Supabase secret key + explicit `user_id` filter, RLS also on | Simple server code; RLS is defence in depth | Must never forget the `user_id` filter (centralised in the service layer) |
| Polling (8s) instead of Realtime | No extra config; good enough to show Claude-created items live | Up to 8s delay |
| Hash-only key storage (SHA-256) | Leaked DB doesn't leak usable keys; 256-bit keys make slow hashes unnecessary | Key can't be shown again, only rotated |

## Data model

`followups`: id, user_id, customer_name, company, contact_email, contact_phone, title, notes, channel (call/email/meeting/whatsapp/other), priority (low/medium/high), status (pending/completed/cancelled), due_at, completed_at, source (web/claude), created_at, updated_at. Index on `(user_id, status, due_at)`.

`api_keys`: user_id (PK), key_hash (unique), key_prefix, created_at, last_used_at.

## Complexity

- List: one indexed query, O(log n + k) for k results, capped at 200.
- Stats: 4 parallel COUNT queries on the same index, one round trip of latency.
- API key check: one unique-index lookup, O(log n).
