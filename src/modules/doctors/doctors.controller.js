// src/modules/doctors/doctors.controller.js
import { pool } from "../../db.js";

const MS_24H = 24 * 60 * 60 * 1000;

function toMySQLLocal(dateStr) {
  if (!dateStr) return null;
  const s = String(dateStr).trim().replace("T", " ");
  return s.length === 16 ? `${s}:00` : s.slice(0, 19);
}

const isSunday = (d) => d.getDay() === 0;
const isValidSlot = (d) => {
  const h = d.getHours();
  const m = d.getMinutes();
  if (h < 9 || h > 18) return false;
  if (h === 18 && m !== 0) return false;
  return m === 0 || m === 30;
};

async function getDoctorByUser(userId) {
  const [rows] = await pool.query(
    "SELECT d.* FROM doctors d WHERE d.user_id = ?",
    [userId]
  );
  return rows[0] || null;
}

export async function listAll(req, res, next) {
  try {
    const [rows] = await pool.query(
      "SELECT id, nombre FROM doctors ORDER BY nombre ASC"
    );
    res.json(rows);
  } catch (e) { next(e); }
}

export async function listMine(req, res, next) {
  try {
    const doc = await getDoctorByUser(req.user.id);
    if (!doc) return res.status(403).json({ error: "NOT_DOCTOR" });

    const { from, to } = req.query;
    let sql = `
      SELECT a.*, s.nombre AS service_nombre, p.nombre AS pet_nombre
      FROM appointments a
      JOIN services s ON s.id = a.service_id
      JOIN pets p ON p.id = a.pet_id
      WHERE a.doctor_id = ?
    `;
    const params = [doc.id];

    if (from) { sql += " AND DATE(a.date) >= ?"; params.push(from); }
    if (to)   { sql += " AND DATE(a.date) <= ?"; params.push(to);   }

    sql += " ORDER BY a.date ASC";
    const [rows] = await pool.query(sql, params);
    res.json(rows);
  } catch (e) { next(e); }
}

export async function listToday(req, res, next) {
  try {
    const doc = await getDoctorByUser(req.user.id);

    if (!doc) {
      console.warn("listToday: usuario sin doctor vinculado", { userId: req.user.id });
      return res.json([]);
    }

    const [rows] = await pool.query(
      `SELECT a.*, s.nombre AS service_nombre, p.nombre AS pet_nombre
       FROM appointments a
       JOIN services s ON s.id = a.service_id
       JOIN pets p ON p.id = a.pet_id
       WHERE a.doctor_id = ? AND DATE(a.date) = CURDATE()
       ORDER BY a.date ASC`,
      [doc.id]
    );
    res.json(rows);
  } catch (e) {
    console.error("listToday error:", e);
    next(e);
  }
}

export async function attend(req, res, next) {
  try {
    const doc = await getDoctorByUser(req.user.id);
    if (!doc) return res.status(403).json({ error: "NOT_DOCTOR" });

    const { id } = req.params;
    const { diagnostico, tratamiento, notas } = req.body;

    const [found] = await pool.query(
      "SELECT * FROM appointments WHERE id=? AND doctor_id=?",
      [id, doc.id]
    );
    if (!found.length) return res.status(404).json({ error: "NOT_FOUND" });

    await pool.query(
      "UPDATE appointments SET diagnostico=?, tratamiento=?, notas=?, estado='REALIZADA' WHERE id=?",
      [diagnostico || null, tratamiento || null, notas || null, id]
    );

    const [rows] = await pool.query("SELECT * FROM appointments WHERE id=?", [id]);
    res.json(rows[0]);
  } catch (e) { next(e); }
}

export async function noShow(req, res, next) {
  try {
    const doc = await getDoctorByUser(req.user.id);
    if (!doc) return res.status(403).json({ error: "NOT_DOCTOR" });

    const { id } = req.params;

    const [found] = await pool.query(
      "SELECT * FROM appointments WHERE id=? AND doctor_id=?",
      [id, doc.id]
    );
    if (!found.length) return res.status(404).json({ error: "NOT_FOUND" });

    await pool.query("UPDATE appointments SET estado='NO_PRESENTO' WHERE id=?", [id]);

    const [rows] = await pool.query("SELECT * FROM appointments WHERE id=?", [id]);
    res.json(rows[0]);
  } catch (e) { next(e); }
}

export async function reschedule(req, res, next) {
  try {
    const doc = await getDoctorByUser(req.user.id);
    if (!doc) return res.status(403).json({ error: "NOT_DOCTOR" });

    const { id } = req.params;
    const { date, notas } = req.body;

    const [found] = await pool.query(
      "SELECT * FROM appointments WHERE id=? AND doctor_id=?",
      [id, doc.id]
    );
    if (!found.length) return res.status(404).json({ error: "NOT_FOUND" });

    if (new Date(found[0].date).getTime() - Date.now() <= MS_24H) {
      return res.status(400).json({ error: "WINDOW_24H", message: "Solo puede reprogramar con más de 24h" });
    }

    const dateSQL = toMySQLLocal(date);
    if (!dateSQL) return res.status(400).json({ error: "INVALID_DATE" });

    const d = new Date(dateSQL.replace(" ", "T"));
    if (Number.isNaN(d.getTime())) return res.status(400).json({ error: "INVALID_DATE" });
    if (isSunday(d)) return res.status(400).json({ error: "SUNDAY_NOT_ALLOWED" });
    if (!isValidSlot(d)) return res.status(400).json({ error: "INVALID_SLOT" });

    const [conf] = await pool.query(
      "SELECT id FROM appointments WHERE doctor_id=? AND date=? AND id<>?",
      [doc.id, dateSQL, id]
    );
    if (conf.length) return res.status(409).json({ error: "DOCTOR_CONFLICT" });

    await pool.query("UPDATE appointments SET date=?, notas=? WHERE id=?", [dateSQL, notas || null, id]);
    const [rows] = await pool.query("SELECT * FROM appointments WHERE id=?", [id]);
    res.json(rows[0]);
  } catch (e) { next(e); }
}

export async function cancel(req, res, next) {
  try {
    const doc = await getDoctorByUser(req.user.id);
    if (!doc) return res.status(403).json({ error: "NOT_DOCTOR" });

    const { id } = req.params;

    const [found] = await pool.query(
      "SELECT * FROM appointments WHERE id=? AND doctor_id=?",
      [id, doc.id]
    );
    if (!found.length) return res.status(404).json({ error: "NOT_FOUND" });

    await pool.query("UPDATE appointments SET estado='CANCELADA' WHERE id=?", [id]);
    const [rows] = await pool.query("SELECT * FROM appointments WHERE id=?", [id]);
    res.json(rows[0]);
  } catch (e) { next(e); }
}