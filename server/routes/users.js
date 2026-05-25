import express from "express";
import { pool } from "../config/db";
import { authOptional, requireAuth } from "../middleware/auth";
import { logAndSend } from "../utils/dbRespond";



const router = express.Router();

function parseUserId(param) {
  const id = Number(param);
  if (!Number.isInteger(id) || id < 1) return null;
  return id;
}

router.get("/:id", authOptional, async (req, res) => {
  try {
    const id = parseUserId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid user id" });
    const [rows] = await pool.execute(
      `SELECT id, username, display_name, bio, avatar_url, cover_url, job, study, location, hometown, created_at FROM users WHERE id = ?`,
      [id]
    );
    if (!rows[0]) return res.status(404).json({ error: "User not found" });

    const [[{ follower_count }]] = await pool.execute(
      `SELECT COUNT(*) AS follower_count FROM follows WHERE following_id = ?`,
      [id]
    );
    const [[{ following_count }]] = await pool.execute(
      `SELECT COUNT(*) AS following_count FROM follows WHERE follower_id = ?`,
      [id]
    );

    let following_them = false;
    let they_follow_you = false;
    if (req.user) {
      const [[a]] = await pool.execute(
        `SELECT 1 AS v FROM follows WHERE follower_id = ? AND following_id = ?`,
        [req.user.id, id]
      );
      following_them = !!a;
      const [[b]] = await pool.execute(
        `SELECT 1 AS v FROM follows WHERE follower_id = ? AND following_id = ?`,
        [id, req.user.id]
      );
      they_follow_you = !!b;
    }

    res.json({
      user: rows[0],
      follower_count: Number(follower_count),
      following_count: Number(following_count),
      following_them,
      they_follow_you,
    });
  } catch (e) {
    logAndSend(res, e, "Failed to load user");
  }
});

router.get("/:id/followers", async (req, res) => {
  try {
    const id = parseUserId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid user id" });
    const limit = Math.min(Number(req.query.limit) || 30, 100);
    const offset = Number(req.query.offset) || 0;
    const [rows] = await pool.execute(
      `SELECT u.id, u.username, u.display_name, u.avatar_url
       FROM follows f
       JOIN users u ON u.id = f.follower_id
       WHERE f.following_id = ?
       ORDER BY f.created_at DESC
       LIMIT ? OFFSET ?`,
      [id, limit, offset]
    );
    res.json({ followers: rows });
  } catch (e) {
    logAndSend(res, e, "Failed to load followers");
  }
});

router.get("/:id/following", async (req, res) => {
  try {
    const id = parseUserId(req.params.id);
    if (!id) return res.status(400).json({ error: "Invalid user id" });
    const limit = Math.min(Number(req.query.limit) || 30, 100);
    const offset = Number(req.query.offset) || 0;
    const [rows] = await pool.execute(
      `SELECT u.id, u.username, u.display_name, u.avatar_url
       FROM follows f
       JOIN users u ON u.id = f.following_id
       WHERE f.follower_id = ?
       ORDER BY f.created_at DESC
       LIMIT ? OFFSET ?`,
      [id, limit, offset]
    );
    res.json({ following: rows });
  } catch (e) {
    logAndSend(res, e, "Failed to load following");
  }
});

router.post("/:id/follow", requireAuth, async (req, res) => {
  try {
    const targetId = parseUserId(req.params.id);
    if (!targetId) return res.status(400).json({ error: "Invalid user id" });
    if (targetId === req.user.id) {
      return res.status(400).json({ error: "Cannot follow yourself" });
    }
    const [exists] = await pool.execute(`SELECT id FROM users WHERE id = ?`, [targetId]);
    if (!exists[0]) return res.status(404).json({ error: "User not found" });
    await pool.execute(`INSERT IGNORE INTO follows (follower_id, following_id) VALUES (?, ?)`, [req.user.id, targetId]);
    res.status(201).json({ ok: true });
  } catch (e) {
    logAndSend(res, e, "Failed to follow");
  }
});

router.delete("/:id/follow", requireAuth, async (req, res) => {
  try {
    const targetId = parseUserId(req.params.id);
    if (!targetId) return res.status(400).json({ error: "Invalid user id" });
    await pool.execute(`DELETE FROM follows WHERE follower_id = ? AND following_id = ?`, [req.user.id, targetId]);
    res.json({ ok: true });
  } catch (e) {
    logAndSend(res, e, "Failed to unfollow");
  }
});

export default router;
