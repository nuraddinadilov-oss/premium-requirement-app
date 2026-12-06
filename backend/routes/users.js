// Fayl: backend/routes/users.js
const express = require("express");
const { pool } = require("../db");

const router = express.Router();

const mapUserRow = (r) => ({
  id: r.id,
  fullname: r.fullname,
  position: r.position || "",
  department: r.department || "",
  email: r.email || "",
  roleKey: r.role_key || "",
  password: r.password || "",
  isActive: r.is_active !== false,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

// Bütün istifadəçiləri gətir
router.get("/", async (_req, res, next) => {
  const client = await pool.connect();
  try {
    const result = await client.query(
      `SELECT id, fullname, position, department, email, role_key, password, is_active, created_at, updated_at
       FROM users
       ORDER BY id DESC`,
    );
    res.json({ ok: true, items: result.rows.map(mapUserRow) });
  } catch (err) {
    next(err);
  } finally {
    client.release();
  }
});

// Yeni istifadəçi yarat
router.post("/", async (req, res, next) => {
  const client = await pool.connect();
  try {
    const fullname = String(req.body?.fullname || "").trim();
    const position = String(req.body?.position || "").trim();
    const department = String(req.body?.department || "").trim();
    const emailRaw = String(req.body?.email || "")
      .trim()
      .toLowerCase();
    const email = emailRaw || null;
    const roleKey = String(req.body?.roleKey || "").trim() || null;
    const password = String(req.body?.password || "").trim() || "123456";
    const isActive =
      req.body?.isActive === undefined ? true : Boolean(req.body.isActive);

    if (!fullname) {
      return res
        .status(400)
        .json({ ok: false, error: "Ad və soyad boş ola bilməz" });
    }

    const result = await client.query(
      `INSERT INTO users (fullname, position, department, email, role_key, password, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, fullname, position, department, email, role_key, password, is_active, created_at, updated_at`,
      [
        fullname,
        position || "İstifadəçi",
        department,
        email,
        roleKey,
        password,
        isActive,
      ],
    );

    res.status(201).json({ ok: true, item: mapUserRow(result.rows[0]) });
  } catch (err) {
    if (err.code === "23505") {
      return res
        .status(409)
        .json({ ok: false, error: "Bu e-poçt ilə istifadəçi artıq mövcuddur" });
    }
    next(err);
  } finally {
    client.release();
  }
});

// İstifadəçini redaktə et
router.put("/:id", async (req, res, next) => {
  const client = await pool.connect();
  try {
    const id = Number(req.params.id);
    const fullname = String(req.body?.fullname || "").trim();
    const position = String(req.body?.position || "").trim();
    const department = String(req.body?.department || "").trim();
    const emailRaw = String(req.body?.email || "")
      .trim()
      .toLowerCase();
    const email = emailRaw || null;
    const roleKey = String(req.body?.roleKey || "").trim() || null;
    const isActive =
      req.body?.isActive === undefined ? true : Boolean(req.body.isActive);

    if (!fullname) {
      return res
        .status(400)
        .json({ ok: false, error: "Ad və soyad boş ola bilməz" });
    }

    const currentRes = await client.query(
      `SELECT password FROM users WHERE id = $1`,
      [id],
    );
    if (!currentRes.rows.length) {
      return res.status(404).json({ ok: false, error: "İstifadəçi tapılmadı" });
    }

    const incomingPass = String(req.body?.password || "").trim();
    const finalPassword =
      incomingPass || currentRes.rows[0].password || "123456";

    const result = await client.query(
      `UPDATE users
       SET fullname = $1,
           position = $2,
           department = $3,
           email = $4,
           role_key = $5,
           password = $6,
           is_active = $7,
           updated_at = NOW()
       WHERE id = $8
       RETURNING id, fullname, position, department, email, role_key, password, is_active, created_at, updated_at`,
      [
        fullname,
        position || "İstifadəçi",
        department,
        email,
        roleKey,
        finalPassword,
        isActive,
        id,
      ],
    );

    res.json({ ok: true, item: mapUserRow(result.rows[0]) });
  } catch (err) {
    if (err.code === "23505") {
      return res.status(409).json({
        ok: false,
        error: "Bu e-poçt başqa istifadəçidə istifadə olunur",
      });
    }
    next(err);
  } finally {
    client.release();
  }
});

// Aktiv / Passiv statusunu dəyiş
router.patch("/:id/status", async (req, res, next) => {
  const client = await pool.connect();
  try {
    const id = Number(req.params.id);
    const isActive = Boolean(req.body?.isActive);

    const result = await client.query(
      `UPDATE users
       SET is_active = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING id, fullname, position, department, email, role_key, password, is_active, created_at, updated_at`,
      [isActive, id],
    );

    if (!result.rows.length) {
      return res.status(404).json({ ok: false, error: "İstifadəçi tapılmadı" });
    }

    res.json({ ok: true, item: mapUserRow(result.rows[0]) });
  } catch (err) {
    next(err);
  } finally {
    client.release();
  }
});

// İstifadəçini sil
router.delete("/:id", async (req, res, next) => {
  const client = await pool.connect();
  try {
    const id = Number(req.params.id);
    const result = await client.query(
      `DELETE FROM users WHERE id = $1 RETURNING id`,
      [id],
    );

    if (!result.rows.length) {
      return res.status(404).json({ ok: false, error: "İstifadəçi tapılmadı" });
    }

    res.json({ ok: true, deletedId: id });
  } catch (err) {
    if (err.code === "23503") {
      return res.status(409).json({
        ok: false,
        error:
          "Bu istifadəçi tələblərdə və ya təsdiq tarixçəsində qeyd olunub. Silmək əvəzinə Passiv edin.",
      });
    }
    next(err);
  } finally {
    client.release();
  }
});

module.exports = router;
