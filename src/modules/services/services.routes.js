
import { Router } from "express";
import * as ctrl from "./services.controller.js";
const r = Router();
r.get("/", ctrl.list);
export default r;