import { Router } from "express";
import { requireUser } from "../middleware/auth.js";
import {
  createFollowupSchema,
  listFollowupsSchema,
  updateFollowupSchema,
} from "../schemas/followup.js";
import * as svc from "../services/followups.js";

export const followupsRouter = Router();
followupsRouter.use(requireUser);

// Express 5 forwards rejected promises from async handlers to the error handler,
// so no try/catch boilerplate is needed here.
followupsRouter.get("/", async (req, res) => {
  const filters = listFollowupsSchema.parse(req.query);
  res.json({ data: await svc.listFollowups(req.userId!, filters) });
});

followupsRouter.get("/stats", async (req, res) => {
  const { day_start, day_end } = listFollowupsSchema
    .pick({ day_start: true, day_end: true })
    .parse(req.query);
  res.json({ data: await svc.followupStats(req.userId!, { start: day_start, end: day_end }) });
});

followupsRouter.post("/", async (req, res) => {
  const input = createFollowupSchema.parse(req.body);
  res.status(201).json({ data: await svc.createFollowup(req.userId!, input, "web") });
});

followupsRouter.get("/:id", async (req, res) => {
  res.json({ data: await svc.getFollowup(req.userId!, req.params.id) });
});

followupsRouter.patch("/:id", async (req, res) => {
  const patch = updateFollowupSchema.parse(req.body);
  res.json({ data: await svc.updateFollowup(req.userId!, req.params.id, patch) });
});

followupsRouter.delete("/:id", async (req, res) => {
  await svc.deleteFollowup(req.userId!, req.params.id);
  res.status(204).end();
});
