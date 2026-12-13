import express from "express";
import { followupsRouter } from "./routes/followups.js";
import { apiKeyRouter } from "./routes/apiKey.js";
import { mcpRouter } from "./mcp/route.js";
import { errorHandler } from "./middleware/errors.js";

/** Builds the Express app. Shared by the local dev server and the Vercel function. */
export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", true);
  app.use(express.json({ limit: "100kb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", time: new Date().toISOString() });
  });
  app.use("/api/followups", followupsRouter);
  app.use("/api/api-key", apiKeyRouter);
  app.use("/mcp", mcpRouter);

  app.use("/api", (_req, res) => {
    res.status(404).json({ error: { code: "not_found", message: "Route not found" } });
  });
  app.use(errorHandler);
  return app;
}
