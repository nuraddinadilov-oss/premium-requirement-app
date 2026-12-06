const express = require("express");
const cors = require("cors");
require("dotenv").config();

const { pool } = require("./db");
const requestsRouter = require("./routes/requests");
const usersRouter = require("./routes/users");

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.use(cors());
app.use(express.json({ limit: "15mb" }));

app.get("/api/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ ok: true, service: "premium-req-backend", db: "connected" });
  } catch (err) {
    console.error("Health check xətası:", err);
    res.status(500).json({ ok: false, error: "Baza bağlantısı uğursuzdur" });
  }
});

app.use("/api/requests", requestsRouter);
app.use("/api/users", usersRouter);

app.use((err, _req, res, _next) => {
  console.error("Server xətası:", err);
  res.status(500).json({ ok: false, error: "Daxili server xətası baş verdi" });
});

app.listen(PORT, () => {
  console.log(`Server http://localhost:${PORT} ünvanında işləyir`);
});
