import { pool } from "../../db.js";
import { randomUUID } from "node:crypto";

const MS_24H = 24 * 60 * 60 * 1000;
function parseLocal(dateStr) {
  if (!dateStr) return new Date(NaN);
  return new Date(String(dateStr).replace(" ", "T"));
}

const pad = (n) => String(n).padStart(2, "0");

function formatSQLLocal(d) {
  const y = d.getFullYear();
  const m = pad(d.getMonth() + 1);
  const day = pad(d.getDate());
  const hh = pad(d.getHours());
  const mm = pad(d.getMinutes());
  const ss = pad(d.getSeconds());
  return `${y}-${m}-${day} ${hh}:${mm}:${ss}`;
}

function isSunday(d) {
  return d.getDay() === 0;
}

function isValidSlot(d) {
  const h = d.getHours(), m = d.getMinutes();
  if (h < 9 || h > 18) return false;
  if (h === 18 && m !== 0) return false;
  return m === 0 || m === 30;
}

export async function listMine(req, res, next) {
  try {
    const [rows] = await pool.query(
      `SELECT a.*, s.nombre AS service_nombre, p.nombre AS pet_nombre
       FROM appointments a
       JOIN services s ON s.id = a.service_id
       JOIN pets p ON p.id = a.pet_id
       WHERE p.owner_id = ?
       ORDER BY a.date DESC`,
      [req.user.id]
    );
    res.json(rows);
  } catch (e) { next(e); }
}

export async function create(req, res, next) {
  try {
    const { petId, serviceId, date, doctorId, notas } = req.body;

    const [own] = await pool.query(
      "SELECT id FROM pets WHERE id=? AND owner_id=?",
      [petId, req.user.id]
    );
    if (!own.length) return res.status(403).json({ error: "NOT_OWNER" });

    const d = parseLocal(date);
    if (Number.isNaN(d.getTime())) return res.status(400).json({ error: "INVALID_DATE" });
    if (d < new Date()) return res.status(400).json({ error: "PAST_DATE" });
    if (isSunday(d)) return res.status(400).json({ error: "SUNDAY_NOT_ALLOWED" });
    if (!isValidSlot(d)) return res.status(400).json({ error: "INVALID_SLOT", message: "Solo 09:00–18:00 en saltos de 30 min" });

    const [srv] = await pool.query("SELECT requiere_med FROM services WHERE id=?", [serviceId]);
    if (!srv.length) return res.status(400).json({ error: "SERVICE_NOT_FOUND" });
    const requiresMed = !!srv[0].requiere_med;
    if (requiresMed && !doctorId) return res.status(400).json({ error: "DOCTOR_REQUIRED" });

    const dateSQL = formatSQLLocal(d);

    const [pc] = await pool.query(
      "SELECT id FROM appointments WHERE pet_id=? AND date=?",
      [petId, dateSQL]
    );
    if (pc.length) return res.status(409).json({ error: "PET_CONFLICT" });

    if (requiresMed) {
      const [dc] = await pool.query(
        "SELECT id FROM appointments WHERE doctor_id=? AND date=?",
        [doctorId, dateSQL]
      );
      if (dc.length) return res.status(409).json({ error: "DOCTOR_CONFLICT" });
    }

    const id = randomUUID();
    await pool.query(
      `INSERT INTO appointments (id, pet_id, service_id, doctor_id, date, estado, notas)
       VALUES (?,?,?,?,?, 'PENDIENTE', ?)`,
      [id, petId, serviceId, requiresMed ? doctorId : null, dateSQL, notas || null]
    );

    const [rows] = await pool.query("SELECT * FROM appointments WHERE id=?", [id]);
    res.status(201).json(rows[0]);
  } catch (e) { next(e); }
}

export async function updateOwn(req, res, next) {
  try {
    const { id } = req.params;
    const { date, notas } = req.body;

    const [found] = await pool.query(
      `SELECT a.*, s.requiere_med
       FROM appointments a
       JOIN pets p ON p.id=a.pet_id
       JOIN services s ON s.id=a.service_id
       WHERE a.id=? AND p.owner_id=?`,
      [id, req.user.id]
    );
    if (!found.length) return res.status(404).json({ error: "NOT_FOUND" });
    const a = found[0];

    const current = parseLocal(a.date);
    if (current.getTime() - Date.now() <= MS_24H) {
      return res.status(400).json({ error: "WINDOW_24H", message: "Solo puede reprogramar con más de 24h" });
    }

    const d = parseLocal(date);
    if (Number.isNaN(d.getTime())) return res.status(400).json({ error: "INVALID_DATE" });
    if (isSunday(d)) return res.status(400).json({ error: "SUNDAY_NOT_ALLOWED" });
    if (!isValidSlot(d)) return res.status(400).json({ error: "INVALID_SLOT" });

    const dateSQL = formatSQLLocal(d);

    const [pc] = await pool.query(
      "SELECT id FROM appointments WHERE pet_id=? AND date=? AND id<>?",
      [a.pet_id, dateSQL, id]
    );
    if (pc.length) return res.status(409).json({ error: "PET_CONFLICT" });

    if (a.doctor_id) {
      const [dc] = await pool.query(
        "SELECT id FROM appointments WHERE doctor_id=? AND date=? AND id<>?",
        [a.doctor_id, dateSQL, id]
      );
      if (dc.length) return res.status(409).json({ error: "DOCTOR_CONFLICT" });
    }

    await pool.query("UPDATE appointments SET date=?, notas=? WHERE id=?", [dateSQL, notas || null, id]);
    const [rows] = await pool.query("SELECT * FROM appointments WHERE id=?", [id]);
    res.json(rows[0]);
  } catch (e) { next(e); }
}

export async function cancelOwn(req, res, next) {
  try {
    const { id } = req.params;
    const [found] = await pool.query(
      `SELECT a.* FROM appointments a
       JOIN pets p ON p.id=a.pet_id
       WHERE a.id=? AND p.owner_id=?`,
      [id, req.user.id]
    );
    if (!found.length) return res.status(404).json({ error: "NOT_FOUND" });
    const a = found[0];

    const current = parseLocal(a.date);
    if (current.getTime() - Date.now() <= MS_24H) {
      return res.status(400).json({ error: "WINDOW_24H" });
    }

    await pool.query("UPDATE appointments SET estado='CANCELADA' WHERE id=?", [id]);
    res.status(204).end();
  } catch (e) { next(e); }
}