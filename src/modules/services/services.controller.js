import { pool } from "../../db.js";
export async function list(req, res, next) {
  try {
    const [rows] = await pool.query("SELECT * FROM services ORDER BY nombre ASC");
    res.json(rows);
  } catch (e) { next(e); }
}