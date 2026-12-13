import { Router, type Request, type Response } from "express";
import cors from "cors";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { requireApiKey } from "../middleware/auth.js";
import { buildMcpServer } from "./server.js";

/**
 * Remote MCP endpoint using the Streamable HTTP transport in STATELESS mode.
 *
 * Why stateless: on serverless hosting each request may hit a different
 * instance, so in-memory sessions would be lost. Instead, every POST builds a
 * fresh server + transport, handles the JSON-RPC message, and is discarded.
 * Cost: O(1) extra work per request (registering 5 tools), which is negligible.
 */
export const mcpRouter = Router();

// Browser-based clients (e.g. MCP Inspector) need CORS; Claude itself calls server-to-server.
mcpRouter.use(
  cors({
    origin: "*",
    allowedHeaders: ["Content-Type", "Authorization", "Mcp-Session-Id", "Mcp-Protocol-Version", "Last-Event-ID"],
    exposedHeaders: ["Mcp-Session-Id"],
    methods: ["GET", "POST", "DELETE", "OPTIONS"],
  }),
);

mcpRouter.post("/", requireApiKey, async (req: Request, res: Response) => {
  const server = buildMcpServer(req.userId!);
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined, // stateless
    enableJsonResponse: true, // plain JSON responses: simpler and serverless-friendly
  });
  res.on("close", () => {
    void transport.close();
    void server.close();
  });
  await server.connect(transport);
  await transport.handleRequest(req, res, req.body);
});

// Stateless servers have no session stream to open or terminate.
const methodNotAllowed = (_req: Request, res: Response) =>
  res.status(405).set("Allow", "POST").json({
    jsonrpc: "2.0",
    error: { code: -32000, message: "Method not allowed. Use POST." },
    id: null,
  });
mcpRouter.get("/", methodNotAllowed);
mcpRouter.delete("/", methodNotAllowed);
