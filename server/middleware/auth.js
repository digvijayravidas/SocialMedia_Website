import jwt from "jsonwebtoken";

function authOptional(req, res, next) {
  const h = req.headers.authorization;
  if (!h || !h.startsWith("Bearer ")) {
    req.user = null;
    return next();
  }
  const token = h.slice(7);
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET || "dev-secret-change-me");
  } catch {
    req.user = null;
  }
  next();
}

function requireAuth(req, res, next) {
  const h = req.headers.authorization;
  if (!h || !h.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Authentication required" });
  }
  try {
    req.user = jwt.verify(h.slice(7), process.env.JWT_SECRET || "dev-secret-change-me");
    next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
}

module.exports = { authOptional, requireAuth };
