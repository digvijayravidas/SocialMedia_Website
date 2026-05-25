import path from "path";
import "./config/loadEnv";

import express from "express";

import cors from "cors";
import { pool} from "./config/db";
import { sendIfDbError } from "./utils/dbRespond";



const authRoutes = require("./routes/auth");
const usersRoutes = require("./routes/users");
const postsRoutes = require("./routes/posts");

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const publicDir = path.join(__dirname, "..");

// app.use(cors({ origin: true, credentials: true }));
const corsOptions = {
    origin: ["http://127.0.0.1:5502"],
    methods: "GET, POST, PUT, PATCH, DELETE",
    credentials: true,
};
app.use(cors(corsOptions));

app.use(express.json());

app.get("/api/health", async (req, res) => {
  try {
    await pool.execute("SELECT 1");
    res.json({ ok: true, database: "connected" });
  } catch (e) {
    if (sendIfDbError(res, e, "")) return;
    res.status(503).json({ ok: false, error: e.message || "Database check failed" });
  }
});

app.use("/api/auth", authRoutes);
app.use("/api/users", usersRoutes);
app.use("/api/posts", postsRoutes);

app.use(express.static(publicDir));

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: "Server error" });
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT})`);
  pool
    .execute("SELECT 1")
    .then(() => console.log("MySQL: connected"))
    .catch((e) => {
      console.error("MySQL: NOT connected —", e.code || e.message);
    });
});
