function sendIfDbError(res, err, fallbackMessage) {
  if (!err || typeof err !== "object") return false;

  const byCode = {
    ER_ACCESS_DENIED_ERROR:
      "MySQL login failed. Set DB_USER and DB_PASSWORD in server/.env (or .env.example). Use quotes if password has & or #: DB_PASSWORD=\"your&pass\".",
    ER_BAD_DB_ERROR: "Database missing. In the server folder run: npm run init-db (check DB_NAME matches your MySQL database).",
    ER_NO_SUCH_TABLE: "Tables missing. In the server folder run: npm run init-db",
  };

  if (byCode[err.code]) {
    res.status(503).json({ error: byCode[err.code] });
    return true;
  }

  if (err.code === "ECONNREFUSED" || err.code === "ETIMEDOUT") {
    res.status(503).json({
      error:
        "Cannot reach MySQL. Start MySQL and check DB_HOST / DB_PORT in server/.env or .env.example.",
    });
    return true;
  }

  return false;
}

function logAndSend(res, err, fallbackMessage) {
  if (sendIfDbError(res, err, fallbackMessage)) return;
  console.error(err);
  res.status(500).json({ error: fallbackMessage || "Server error" });
}

module.exports = { sendIfDbError, logAndSend };
