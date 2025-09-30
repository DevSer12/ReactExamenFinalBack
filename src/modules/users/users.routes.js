import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.js";
import * as ctrl from "./users.controller.js";
const r = Router();
r.get("/me", requireAuth, ctrl.getMe);
r.put("/me", requireAuth, ctrl.updateMe);
export default r;