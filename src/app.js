import express from "express";
import cors from "cors";
import morgan from "morgan";
import authRoutes from "./modules/auth/auth.routes.js";
import userRoutes from "./modules/users/users.routes.js";
import petRoutes from "./modules/pets/pets.routes.js";
import serviceRoutes from "./modules/services/services.routes.js";
import appointmentsRoutes from "./modules/appointments/appointments.routes.js";
import doctorsRoutes from "./modules/doctors/doctors.routes.js";
import { authMiddleware, requireRole } from "./modules/auth/auth.middleware.js";
import { errorMiddleware } from "./middlewares/error.js";

const app = express();
app.use(cors());
app.use(express.json());
app.use(morgan("dev"));

app.use("/auth", authRoutes);
app.use("/users", userRoutes);
app.use("/pets", petRoutes);
app.use("/services", serviceRoutes);
app.use("/appointments", authMiddleware, appointmentsRoutes);
app.use("/doctors", authMiddleware, doctorsRoutes);


app.use(errorMiddleware);
export default app;