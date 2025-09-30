import { pool } from "../../db.js";

export async function getMe(req, res, next) {
  try {
    const [rows] = await pool.query(
      "SELECT id, first_name, last_name, email, phone, document_type, document_number, role FROM users WHERE id=?",
      [req.user.id]
    );
    res.json(rows[0] || null);
  } catch (e) { next(e); }
}

export async function updateMe(req, res, next) {
  try {
    const { firstName, lastName, email, phone, documentType, documentNumber } = req.body;
    await pool.query(
      `UPDATE users SET first_name=?, last_name=?, email=?, phone=?, document_type=?, document_number=? WHERE id=?`,
      [firstName, lastName, email.toLowerCase(), phone, documentType, documentNumber, req.user.id]
    );
    const [rows] = await pool.query(
      "SELECT id, first_name, last_name, email, phone, document_type, document_number, role FROM users WHERE id=?",
      [req.user.id]
    );
    res.json(rows[0]);
  } catch (e) { next(e); }
}