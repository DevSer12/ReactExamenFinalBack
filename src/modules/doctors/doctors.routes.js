// src/modules/doctors/doctors.routes.js
import { Router } from "express";
import {
  listAll,
  listMine,
  listToday,
  attend,
  noShow,
  reschedule,
  cancel,
} from "./doctors.controller.js";

const router = Router();

router.get("/", listAll);
router.get("/appointments", listMine)
router.get("/appointments/today", listToday);
router.put("/appointments/:id/attend", attend);
router.put("/appointments/:id/no-show", noShow);
router.put("/appointments/:id/reschedule", reschedule);
router.put("/appointments/:id/cancel", cancel);

export default router;