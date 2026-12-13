import { Router } from "express";
import { requireUser } from "../middleware/auth.js";
import { getApiKeyInfo, rotateApiKey } from "../services/apiKeys.js";
import { env } from "../lib/env.js";

export const apiKeyRouter = Router();
apiKeyRouter.use(requireUser);

/** The MCP URL is derived from the request so it is correct on any deployment. */
function mcpUrl(req: { protocol: string; get(name: string): string | undefined }) {
  const host = req.get("x-forwarded-host") ?? req.get("host");
  const proto = req.get("x-forwarded-proto") ?? req.protocol;
  return host ? `${proto}://${host}/mcp` : `${env.appUrl}/mcp`;
}

apiKeyRouter.get("/", async (req, res) => {
  res.json({ data: { mcp_url: mcpUrl(req), key: await getApiKeyInfo(req.userId!) } });
});

/** Generates a new key (invalidating the old one). The raw key is returned only here. */
apiKeyRouter.post("/", async (req, res) => {
  const created = await rotateApiKey(req.userId!);
  res.status(201).json({ data: { mcp_url: mcpUrl(req), key: created } });
});
