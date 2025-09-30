import jwt from "jsonwebtoken";
import { pool } from "../../db.js";

const JWT_SECRET = process.env.JWT_SECRET || "dev_secret_change_me";

export async function authMiddleware(req, res, next) {
  const authHeader = req.headers?.authorization || "";
  console.log("[AUTH] Authorization:", authHeader);

  if (!authHeader.toLowerCase().startsWith("bearer ")) {
    console.warn("[AUTH] Missing Bearer prefix");
    return res.status(401).json({ error: "TOKEN_REQUIRED" });
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    console.warn("[AUTH] Empty token");
    return res.status(401).json({ error: "TOKEN_REQUIRED" });
  }

  let payload;
  try {
    payload = jwt.verify(token, JWT_SECRET);
  } catch (err) {
    console.warn("[AUTH] INVALID_TOKEN:", err?.name, err?.message);
    return res.status(401).json({ error: "INVALID_TOKEN" });
  }

  const [rows] = await pool.query(
    "SELECT id, email, role, first_name, last_name FROM users WHERE id=?",
    [payload.userId || payload.id]
  );
  if (!rows.length) {
    console.warn("[AUTH] USER_NOT_FOUND:", payload.userId || payload.id);
    return res.status(401).json({ error: "USER_NOT_FOUND" });
  }

  req.user = {
    id: rows[0].id,
    email: rows[0].email,
    role: (rows[0].role || "").toUpperCase(),
    firstName: rows[0].first_name,
    lastName: rows[0].last_name,
  };
  next();
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: "UNAUTHORIZED" });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: "FORBIDDEN" });
    }
    next();
  };
}