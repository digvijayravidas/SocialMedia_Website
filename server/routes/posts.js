import express from "express";
import { pool } from "../config/db";
import { authOptional, requireAuth } from "../middleware/auth";
import { logAndSend } from "../utils/dbRespond";



const router = express.Router();

function mapPostRow(r) {
  return {
    id: r.id,
    user_id: r.user_id,
    content: r.content,
    image_url: r.image_url,
    created_at: r.created_at,
    author: {
      display_name: r.display_name,
      username: r.username,
      avatar_url: r.author_avatar,
    },
    comment_count: Number(r.comment_count),
    like_count: Number(r.like_count),
    liked_by_me: Boolean(r.liked_by_me),
  };
}

router.get("/", authOptional, async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 20;
    const offset = parseInt(req.query.offset) || 0;
    const userId = req.query.user_id ? parseInt(req.query.user_id) : null;
    
    let where = "";
    const params = [];
    
    const viewerId = req.user ? parseInt(req.user.id) : 0;
    params.push(viewerId);

    if (userId) {
      where = "WHERE p.user_id = ?";
      params.push(userId);
    }

    params.push(limit, offset);

    const sql = `
      SELECT p.id, p.user_id, p.content, p.image_url, p.created_at,
             u.display_name, u.username, u.avatar_url AS author_avatar,
             (SELECT COUNT(*) FROM comments c WHERE c.post_id = p.id) AS comment_count,
             (SELECT COUNT(*) FROM post_likes pl WHERE pl.post_id = p.id) AS like_count,
             EXISTS(SELECT 1 FROM post_likes pl2 WHERE pl2.post_id = p.id AND pl2.user_id = ?) AS liked_by_me
      FROM posts p
      JOIN users u ON u.id = p.user_id
      ${where}
      ORDER BY p.created_at DESC
      LIMIT ? OFFSET ?`;

    const [rows] = await pool.query(sql, params);
    
    res.json({ posts: rows.map(mapPostRow) });
  } catch (e) {
    logAndSend(res, e, "Failed to load posts");
  }
});

router.post("/", requireAuth, async (req, res) => {
  try {
    const { content, image_url } = req.body || {};
    if (!content || !String(content).trim()) {
      return res.status(400).json({ error: "content is required" });
    }
    const img = image_url && String(image_url).trim() ? String(image_url).trim() : null;
    const [r] = await pool.execute(
      `INSERT INTO posts (user_id, content, image_url) VALUES (?, ?, ?)`,
      [req.user.id, String(content).trim(), img]
    );
    res.status(201).json({ id: r.insertId });
  } catch (e) {
    logAndSend(res, e, "Failed to create post");
  }
});

router.get("/:postId/comments", async (req, res) => {
  try {
    const postId = Number(req.params.postId);
    if (!postId) return res.status(400).json({ error: "Invalid post id" });
    const [rows] = await pool.execute(
      `SELECT c.id, c.content, c.created_at, u.id AS user_id, u.display_name, u.username, u.avatar_url
       FROM comments c
       JOIN users u ON u.id = c.user_id
       WHERE c.post_id = ?
       ORDER BY c.created_at ASC`,
      [postId]
    );
    res.json({ comments: rows });
  } catch (e) {
    logAndSend(res, e, "Failed to load comments");
  }
});

router.post("/:postId/comments", requireAuth, async (req, res) => {
  try {
    const postId = Number(req.params.postId);
    if (!postId) return res.status(400).json({ error: "Invalid post id" });
    const { content } = req.body || {};
    if (!content || !String(content).trim()) {
      return res.status(400).json({ error: "content is required" });
    }
    const [p] = await pool.execute(`SELECT id FROM posts WHERE id = ?`, [postId]);
    if (!p[0]) return res.status(404).json({ error: "Post not found" });
    const [r] = await pool.execute(
      `INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)`,
      [postId, req.user.id, String(content).trim().slice(0, 2000)]
    );
    const [rows] = await pool.execute(
      `SELECT c.id, c.content, c.created_at, u.id AS user_id, u.display_name, u.username, u.avatar_url
       FROM comments c
       JOIN users u ON u.id = c.user_id
       WHERE c.id = ?`,
      [r.insertId]
    );
    res.status(201).json({ comment: rows[0] });
  } catch (e) {
    logAndSend(res, e, "Failed to add comment");
  }
});

router.post("/:postId/like", requireAuth, async (req, res) => {
  try {
    const postId = Number(req.params.postId);
    if (!postId) return res.status(400).json({ error: "Invalid post id" });
    const [p] = await pool.execute(`SELECT id FROM posts WHERE id = ?`, [postId]);
    if (!p[0]) return res.status(404).json({ error: "Post not found" });
    await pool.execute(`INSERT IGNORE INTO post_likes (post_id, user_id) VALUES (?, ?)`, [postId, req.user.id]);
    const [[{ c }]] = await pool.execute(`SELECT COUNT(*) AS c FROM post_likes WHERE post_id = ?`, [postId]);
    res.json({ like_count: Number(c), liked: true });
  } catch (e) {
    logAndSend(res, e, "Failed to like");
  }
});

router.delete("/:postId/like", requireAuth, async (req, res) => {
  try {
    const postId = Number(req.params.postId);
    if (!postId) return res.status(400).json({ error: "Invalid post id" });
    await pool.execute(`DELETE FROM post_likes WHERE post_id = ? AND user_id = ?`, [postId, req.user.id]);
    const [[{ c }]] = await pool.execute(`SELECT COUNT(*) AS c FROM post_likes WHERE post_id = ?`, [postId]);
    res.json({ like_count: Number(c), liked: false });
  } catch (e) {
    logAndSend(res, e, "Failed to unlike");
  }
});

router.get("/:postId", authOptional, async (req, res) => {
  try {
    const postId = Number(req.params.postId);
    if (!postId) return res.status(400).json({ error: "Invalid post id" });
    const viewerId = req.user ? req.user.id : 0;
    const [rows] = await pool.execute(
      `SELECT p.id, p.user_id, p.content, p.image_url, p.created_at,
              u.display_name, u.username, u.avatar_url AS author_avatar,
              (SELECT COUNT(*) FROM comments c WHERE c.post_id = p.id) AS comment_count,
              (SELECT COUNT(*) FROM post_likes pl WHERE pl.post_id = p.id) AS like_count,
              EXISTS(SELECT 1 FROM post_likes pl2 WHERE pl2.post_id = p.id AND pl2.user_id = ?) AS liked_by_me
       FROM posts p
       JOIN users u ON u.id = p.user_id
       WHERE p.id = ?`,
      [viewerId, postId]
    );
    if (!rows[0]) return res.status(404).json({ error: "Post not found" });
    res.json({ post: mapPostRow(rows[0]) });
  } catch (e) {
    logAndSend(res, e, "Failed to load post");
  }
});

export default router;