# FollowUpFlow

**Never forget to get back to a customer.** Tell Claude who you promised to follow up with; FollowUpFlow keeps every follow-up on one live dashboard where you (or your team) can review, edit, reschedule and close them.

FollowUpFlow is a business that **runs on Claude with no AI inside**. The customer's own Claude plan does the language understanding. Claude talks to FollowUpFlow through a remote **MCP server**, and FollowUpFlow does everything Claude can't: store records permanently, show what's overdue, let a person edit them, and keep working after the chat ends.

| | |
|---|---|
| Live app | _added after deployment_ |
| MCP server URL | _added after deployment_ (`https://<app-domain>/mcp`) |
| Test login | _added after deployment_ |

---

## How it works

```
 You, in Claude                     Claude (your plan)                 FollowUpFlow
 "Remind me to call Priya   ──▶    understands the request,   ──MCP──▶  /mcp  ──▶  Postgres
  at Acme next Fri 3pm"            fills customer, date, notes          (5 tools)     │
                                                                                      ▼
                                                     Web app  ◀── /api (REST) ◀───────┘
                                                     you see it, edit it, mark it done
```

- **Claude does:** understanding plain English, converting "next Friday 3pm" into a date, choosing the right tool.
- **FollowUpFlow does:** validating, saving, permissions, the dashboard, editing. No OpenAI/Anthropic SDKs or keys anywhere.

## Connect FollowUpFlow to Claude

1. Sign up in the web app and open **Connect Claude**. Click **Generate API key** and copy it (shown once).
2. In Claude, go to **Customize → Connectors** ([link](https://claude.ai/customize/connectors)), click **Add → Add custom connector**.
3. Name `FollowUpFlow`, URL `https://<app-domain>/mcp`, then **Continue**.
4. Sign-in: choose **API key**, paste the key, send it as `Authorization: Bearer`.
   If your dialog has no API key option: choose **No sign-in**, open **Request headers** (under Advanced), pick `authorization`, value `Bearer <your key>`.
5. Click **Add**, enable FollowUpFlow in a chat's tools menu, and try:
   - "Remind me to call Priya Shah from Acme next Friday at 3pm about the renewal. High priority."
   - "What follow-ups are overdue?"
   - "Move my follow-up with Priya to Monday 10am and note she wants a discount."
   - "Mark the Acme renewal as done."

Claude Code: `claude mcp add --transport http followupflow https://<app-domain>/mcp --header "Authorization: Bearer <key>"`

The server also accepts the key as `x-api-key: <key>`.

### MCP tools

| Tool | What it does |
|---|---|
| `create_followup` | Create a follow-up (customer, title, due date, optional company/contact/notes/channel/priority). Marked "via Claude" in the app. |
| `list_followups` | List with filters: status, overdue/today/upcoming, date range, text search. |
| `get_followup` | Fetch one by id. |
| `update_followup` | Change any field, reschedule, or set status to completed/cancelled. |
| `delete_followup` | Delete permanently (Claude is told to confirm first). |

Every tool response includes a deep link (`/app?open=<id>`) that opens the record in the editor.

## Tech stack

| Layer | Choice |
|---|---|
| Frontend | React 19, Vite, TypeScript, Tailwind CSS v4, React Router |
| Backend | Node.js, Express 5, TypeScript, zod validation |
| MCP | Official `@modelcontextprotocol/sdk`, Streamable HTTP transport, stateless mode |
| Database & auth | Supabase (Postgres + Auth), Row Level Security |
| Hosting | Vercel (static frontend + one serverless function for `/api` and `/mcp`) |
| Tests | Vitest, Supertest, MCP SDK client against the real server and database |

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for design decisions.

## Project structure

```
apps/
  server/src/
    app.ts              Express app (shared by local server and Vercel)
    routes/             REST endpoints for the web app
    mcp/                MCP server (tools) and HTTP route
    services/           Business logic shared by REST and MCP
    schemas/            zod schemas (validation for both doors)
    middleware/         Session auth, API-key auth, error handler
  server/tests/         Unit + real-Supabase integration tests
  web/src/
    pages/              Landing, Login/Signup, Dashboard, Connect Claude
    components/         Form, modal, badges, layout
    lib/                API client, auth context, date helpers
api/index.ts            Vercel serverless entry
supabase/migrations/    SQL schema
```

## Run locally

Prerequisites: Node 20+, a free Supabase project.

1. **Database:** in Supabase, open **SQL Editor**, paste [`supabase/migrations/001_init.sql`](supabase/migrations/001_init.sql), click **Run**. Then do the same with [`supabase/migrations/002_grants.sql`](supabase/migrations/002_grants.sql), which grants the API roles access to the tables (needed on projects that don't expose new tables to the Data API automatically).
   For instant sign-up, turn off **Authentication → Sign In / Providers → Email → Confirm email**.
2. **Env:** `cp .env.example .env` and fill in the values from **Project Settings → API Keys**.
3. **Install and run:**
   ```bash
   npm install
   npm run dev        # API on :3001, web on :5173 (proxied)
   ```
4. **Tests:**
   ```bash
   npm test           # unit tests always; integration tests run when .env has Supabase keys
   ```

### Environment variables

| Name | Where | Secret? |
|---|---|---|
| `SUPABASE_URL` | server | no |
| `SUPABASE_SECRET_KEY` | server only | **yes**, bypasses RLS |
| `APP_URL` | server, used in links returned to Claude | no |
| `VITE_SUPABASE_URL` | browser build | no |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | browser build | no (public by design) |

## Deploy (Vercel)

1. Import the GitHub repo in Vercel (framework preset: **Other**; `vercel.json` sets build and output).
2. Add the env vars above for Production.
3. Deploy. The app, `/api/*` and `/mcp` are served from the same domain.
4. Set `APP_URL` to the production URL and redeploy.

## Security notes

- API keys are 256-bit random, stored only as SHA-256 hashes, shown once, rotatable.
- Every query is scoped by `user_id` on the server; RLS is also enabled as a second layer.
- The secret Supabase key never reaches the browser. `user_id` and `source` are always set by the server.
- No AI SDKs or AI keys in the codebase.
