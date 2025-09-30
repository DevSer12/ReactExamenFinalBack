import { Router } from "express";
import { body } from "express-validator";
import { requireAuth } from "../../middlewares/auth.js";
import * as ctrl from "./appointments.controller.js";

const r = Router();
r.get("/mine", requireAuth, ctrl.listMine);
r.post("/", requireAuth,
  body("petId").notEmpty(),
  body("serviceId").notEmpty(),
  body("date").isISO8601(),
  ctrl.create
);
r.put("/:id", requireAuth, ctrl.updateOwn);    
r.delete("/:id", requireAuth, ctrl.cancelOwn); 
export default r;