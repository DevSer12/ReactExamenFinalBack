import { pool } from "../../db.js";
import { randomUUID } from "node:crypto";

export async function list(req, res, next) {
  try {
    const [rows] = await pool.query("SELECT * FROM pets WHERE owner_id=? ORDER BY created_at DESC", [req.user.id]);
    res.json(rows);
  } catch (e) { next(e); }
}
export async function get(req, res, next) {
  try {
    const [rows] = await pool.query("SELECT * FROM pets WHERE id=? AND owner_id=?", [req.params.id, req.user.id]);
    if (!rows.length) return res.status(404).json({ error: "NOT_FOUND" });
    res.json(rows[0]);
  } catch (e) { next(e); }
}
export async function create(req, res, next) {
  try {
    const id = randomUUID();
    const { nombre, especie, raza, sexo, edad, peso, color } = req.body;
    await pool.query(
      `INSERT INTO pets (id, owner_id, nombre, especie, raza, sexo, edad, peso, color) VALUES (?,?,?,?,?,?,?,?,?)`,
      [id, req.user.id, nombre, especie, raza, sexo, edad ?? null, peso ?? null, color]
    );
    const [rows] = await pool.query("SELECT * FROM pets WHERE id=?", [id]);
    res.status(201).json(rows[0]);
  } catch (e) { next(e); }
}
export async function update(req, res, next) {
  try {
    const { nombre, especie, raza, sexo, edad, peso, color } = req.body;
    await pool.query(
      `UPDATE pets SET nombre=?, especie=?, raza=?, sexo=?, edad=?, peso=?, color=? WHERE id=? AND owner_id=?`,
      [nombre, especie, raza, sexo, edad ?? null, peso ?? null, color, req.params.id, req.user.id]
    );
    const [rows] = await pool.query("SELECT * FROM pets WHERE id=? AND owner_id=?", [req.params.id, req.user.id]);
    res.json(rows[0]);
  } catch (e) { next(e); }
}
export async function remove(req, res, next) {
  try {
    await pool.query("DELETE FROM pets WHERE id=? AND owner_id=?", [req.params.id, req.user.id]);
    res.status(204).end();
  } catch (e) { next(e); }
}