import { pool } from "../../db.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";

function sign(u) {
  return jwt.sign({ id: u.id, role: u.role }, process.env.JWT_SECRET, { expiresIn: "7d" });
}

export async function register(req, res, next) {
  try {
    const { firstName, lastName, email, phone, documentType, documentNumber, password } = req.body;

    const [dup] = await pool.query(
      "SELECT id FROM users WHERE email=? OR document_number=?",
      [email.toLowerCase(), documentNumber]
    );
    if (dup.length) return res.status(409).json({ error: "DUPLICATE", message: "El correo o documento ya están registrados" });

    const id = randomUUID();
    const hash = await bcrypt.hash(password, 10);

    await pool.query(
      `INSERT INTO users (id, first_name, last_name, email, phone, document_type, document_number, password_hash, role)
       VALUES (?,?,?,?,?,?,?,?, 'CLIENTE')`,
      [id, firstName, lastName, email.toLowerCase(), phone, documentType, documentNumber, hash]
    );

    const token = sign({ id, role: "CLIENTE" });
    const [rows] = await pool.query(
      "SELECT id, first_name, last_name, email, phone, document_type, document_number, role FROM users WHERE id=?",
      [id]
    );

    res.status(201).json({ token, user: rows[0] });
  } catch (e) { next(e); }
}


export async function login(req, res, next) {
  try {
    let { email, password } = req.body || {};
    email = (email || "").toLowerCase().trim();
    password = (password || "").trim();
    if (!email || !password) {
      return res.status(400).json({ error: "BAD_REQUEST", message: "Email y contraseña son obligatorios" });
    }
    const [rows] = await pool.query("SELECT * FROM users WHERE email=?", [email]);
    if (!rows.length) {
      return res.status(401).json({ error: "INVALID_CREDENTIALS", message: "Credenciales inválidas" });
    }
    const u = rows[0];
    const ok = await bcrypt.compare(password, u.password_hash);
    if (!ok) {
      return res.status(401).json({ error: "INVALID_CREDENTIALS", message: "Credenciales inválidas" });
    }
    const token = sign({ id: u.id, role: u.role });
    res.json({ token });
  } catch (e) { next(e); }
}

export async function me(req, res, next) {
  try {
    const hdr = req.headers.authorization || "";
    const token = hdr.startsWith("Bearer ") ? hdr.slice(7) : null;
    if (!token) return res.status(200).json(null);
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const [rows] = await pool.query(
      "SELECT id, first_name, last_name, email, phone, document_type, document_number, role FROM users WHERE id=?",
      [payload.id]
    );
    res.json(rows[0] || null);
  } catch (e) { next(e); }
}

export async function debugLogin(req, res, next) {
  try {
    let { email, password } = req.body || {};
    email = (email || "").toLowerCase().trim();
    password = (password || "").trim();

    if (!email || !password) {
      return res.status(400).json({ error: "BAD_REQUEST", message: "Email y contraseña son obligatorios" });
    }

    const [rows] = await pool.query("SELECT * FROM users WHERE email=?", [email]);
    if (!rows.length) {
      return res.json({ email, exists: false, receivedPassword: password });
    }

    const u = rows[0];
    const ok = await bcrypt.compare(password, u.password_hash);

    res.json({
      emailReceived: email,
      passwordReceived: password,
      userInDB: {
        id: u.id,
        email: u.email,
        hash: u.password_hash,
      },
      compareResult: ok,
    });
  } catch (e) {
    next(e);
  }
}