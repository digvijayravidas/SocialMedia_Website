import express from "express";
import { pool } from "../config/db";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { requireAuth } from "../middleware/auth";
import { logAndSend } from "../utils/dbRespond";




const router = express.Router();

function userPublicRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    username: row.username,
    display_name: row.display_name,
    bio: row.bio,
    avatar_url: row.avatar_url,
    cover_url: row.cover_url,
    job: row.job,
    study: row.study,
    location: row.location,
    hometown: row.hometown,
    created_at: row.created_at,
  };
}

router.post("/register", async (req, res) => {
  try {
    const { username, email, password, display_name } = req.body || {};
    if (!username || !email || !password || !display_name) {
      return res.status(400).json({ error: "username, email, password, and display_name are required" });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: "Password must be at least 6 characters" });
    }
    const hash = await bcrypt.hash(password, 10);
    const [r] = await pool.execute(
      `INSERT INTO users (username, email, password_hash, display_name, avatar_url)
       VALUES (?, ?, ?, ?, ?)`,
      [username.trim().toLowerCase(), email.trim().toLowerCase(), hash, display_name.trim(), "images/profile-picture.png"]
    );
    const userId = r.insertId;
    const token = jwt.sign({ id: userId, username: username.trim().toLowerCase() }, process.env.JWT_SECRET , {
      expiresIn: "7d",
    });
    const [rows] = await pool.execute(
      `SELECT id, username, display_name, bio, avatar_url, cover_url, job, study, location, hometown, created_at FROM users WHERE id = ?`,
      [userId]
    );
    res.status(201).json({ token, user: userPublicRow(rows[0]) });
  } catch (e) {
    if (e.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ error: "Username or email already taken" });
    }
    logAndSend(res, e, "Registration failed");
  }
});

router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: "email (or username) and password are required" });
    }
    const id = String(email).trim().toLowerCase();
    const [rows] = await pool.execute(
      `SELECT id, username, password_hash, display_name, bio, avatar_url, cover_url, job, study, location, hometown, created_at
       FROM users WHERE email = ? OR username = ? LIMIT 1`,
      [id, id]
    );
    const row = rows[0];
    if (!row || !(await bcrypt.compare(password, row.password_hash))) {
      return res.status(401).json({ error: "Invalid email or password" });
    }
    const token = jwt.sign({ id: row.id, username: row.username }, process.env.JWT_SECRET || "dev-secret-change-me", {
      expiresIn: "7d",
    });
    delete row.password_hash;
    res.json({ token, user: userPublicRow(row) });
  } catch (e) {
    logAndSend(res, e, "Login failed");
  }
});

router.get("/me", requireAuth, async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT id, username, display_name, bio, avatar_url, cover_url, job, study, location, hometown, created_at FROM users WHERE id = ?`,
      [req.user.id]
    );
    if (!rows[0]) return res.status(404).json({ error: "User not found" });
    res.json({ user: userPublicRow(rows[0]) });
  } catch (e) {
    logAndSend(res, e, "Failed to load profile");
  }
});

export default router;