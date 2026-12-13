// Vercel serverless entry point. vercel.json rewrites /api/* and /mcp here;
// Express still sees the original URL, so normal routing applies.
import { createApp } from "../apps/server/src/app.js";

export default createApp();
