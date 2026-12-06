const express = require("express");
const { pool } = require("../db");

const router = express.Router();

const DEFAULT_WAREHOUSE_MANAGER = {
  role: "Anbar müdiri",
  approverName: "Ədilov Nurəddin",
  purpose: "Anbar qalığının daxil edilməsi",
};

const DEFAULT_WAREHOUSE_FINAL_APPROVER = {
  role: "Anbar müdiri",
  approverName: "Ədilov Nurəddin",
  purpose: "Şöbə müdirinin təsdiqindən sonra təkrar təsdiq",
};

function resolveDeptManager(reqData = {}) {
  const pos = String(
    reqData.createdByPosition || reqData.requesterPosition || "",
  )
    .trim()
    .toLowerCase();
  const dept = String(
    reqData.createdByDepartment || reqData.category || "",
  ).trim();

  if (pos.includes("sətəm") || dept.toLowerCase().includes("sətəm")) {
    return {
      role: "Sətəm şöbəsinin direktoru",
      approverName: "Nəsirov Sabir",
      purpose: "Anbar qalığına baxaraq tələbin razılaşdırılması",
    };
  }

  if (
    pos.includes("mexanik") ||
    pos.includes("nəqliyyat") ||
    dept.toLowerCase().includes("nəqliyyat")
  ) {
    return {
      role: "Nəqliyyat Dep. direktoru",
      approverName: "Rəhimov Səməd",
      purpose: "Anbar qalığına baxaraq tələbin razılaşdırılması",
    };
  }

  return {
    role: "Tələb yaradanın müdiri",
    approverName: dept ? `${dept} rəhbəri` : "Şöbə müdiri",
    purpose: "Anbar qalığına baxaraq tələbin razılaşdırılması",
  };
}

function buildEightSteps(reqData = {}, workflowStarted = false) {
  const creatorName =
    reqData.createdByName || reqData.requesterName || "Tələb yaradan";
  const creatorRole =
    reqData.createdByPosition || reqData.requesterPosition || "Tələb yaradan";
  const deptMgr = resolveDeptManager(reqData);
  const nowIso = new Date().toISOString();

  const baseSteps = [
    {
      stepNumber: 1,
      stepCode: "REQUESTER_SUBMIT",
      roleName: `Tələb yaradan (${creatorRole})`,
      approverName: creatorName,
      purpose: "Tələbin yaradılması və göndərilməsi",
    },
    {
      stepNumber: 2,
      stepCode: "WAREHOUSE_STOCK_ENTRY",
      roleName: DEFAULT_WAREHOUSE_MANAGER.role,
      approverName: DEFAULT_WAREHOUSE_MANAGER.approverName,
      purpose: DEFAULT_WAREHOUSE_MANAGER.purpose,
    },
    {
      stepNumber: 3,
      stepCode: "DEPT_MANAGER_APPROVAL",
      roleName: deptMgr.role,
      approverName: deptMgr.approverName,
      purpose: deptMgr.purpose,
    },
    {
      stepNumber: 4,
      stepCode: "WAREHOUSE_SECOND_APPROVAL",
      roleName: DEFAULT_WAREHOUSE_FINAL_APPROVER.role,
      approverName: DEFAULT_WAREHOUSE_FINAL_APPROVER.approverName,
      purpose: DEFAULT_WAREHOUSE_FINAL_APPROVER.purpose,
    },
    {
      stepNumber: 5,
      stepCode: "DEPUTY_DIRECTOR_APPROVAL",
      roleName: "Direktor müavini",
      approverName: "Eyvazov Vəfa",
      purpose: "Direktor müavini tərəfindən razılaşdırma",
    },
    {
      stepNumber: 6,
      stepCode: "GENERAL_AFFAIRS_DEPUTY_APPROVAL",
      roleName: "Ümumi İşlər üzrə Direktor müavini",
      approverName: "Cahid Quliyev",
      purpose: "Ümumi İşlər üzrə Direktor müavini tərəfindən razılaşdırma",
    },
    {
      stepNumber: 7,
      stepCode: "DIRECTOR_FINAL_APPROVAL",
      roleName: "Direktor",
      approverName: "Xəyyam Osmanov",
      purpose: "Direktor tərəfindən yekun təsdiq",
    },
    {
      stepNumber: 8,
      stepCode: "PROCUREMENT_SPECIALIST",
      roleName: "Satınalma mütəxəssisi",
      approverName: "Satınalma mütəxəssisi",
      purpose: "Təsdiqlənmiş tələbin satınalma üzrə icrası",
    },
  ];

  return baseSteps.map((st, idx) => {
    if (idx === 0) {
      return {
        ...st,
        status: workflowStarted ? "COMPLETED" : "CURRENT",
        actedBy: workflowStarted ? creatorName : null,
        actedAt: workflowStarted ? reqData.createdAt || nowIso : null,
        note: workflowStarted ? "Tələb göndərildi" : "Yaradıldı",
      };
    }
    if (idx === 1 && workflowStarted) {
      return {
        ...st,
        status: "CURRENT",
        actedBy: null,
        actedAt: null,
        note: "",
      };
    }
    return {
      ...st,
      status: "PENDING",
      actedBy: null,
      actedAt: null,
      note: "",
    };
  });
}

async function upsertUser(
  client,
  { fullname, position, department, email, roleKey },
) {
  const cleanName = String(fullname || "").trim();
  const cleanPos = String(position || "").trim();
  const cleanDept = String(department || "").trim();
  const cleanEmail =
    String(email || "")
      .trim()
      .toLowerCase() || null;

  if (!cleanName && !cleanEmail) return null;

  if (cleanEmail) {
    const res = await client.query(
      `INSERT INTO users (fullname, position, department, email, role_key)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (email) DO UPDATE SET
         fullname = COALESCE(NULLIF(EXCLUDED.fullname, ''), users.fullname),
         position = COALESCE(NULLIF(EXCLUDED.position, ''), users.position),
         department = COALESCE(NULLIF(EXCLUDED.department, ''), users.department),
         role_key = COALESCE(EXCLUDED.role_key, users.role_key),
         updated_at = NOW()
       RETURNING id`,
      [
        cleanName || cleanEmail,
        cleanPos || "İstifadəçi",
        cleanDept,
        cleanEmail,
        roleKey || null,
      ],
    );
    return res.rows[0]?.id || null;
  }

  const existing = await client.query(
    `SELECT id FROM users WHERE LOWER(fullname) = LOWER($1) LIMIT 1`,
    [cleanName],
  );
  if (existing.rows.length > 0) {
    const id = existing.rows[0].id;
    await client.query(
      `UPDATE users SET
         position = COALESCE(NULLIF($1, ''), position),
         department = COALESCE(NULLIF($2, ''), department),
         updated_at = NOW()
       WHERE id = $3`,
      [cleanPos, cleanDept, id],
    );
    return id;
  }

  const inserted = await client.query(
    `INSERT INTO users (fullname, position, department, role_key)
     VALUES ($1, $2, $3, $4)
     RETURNING id`,
    [cleanName, cleanPos || "İstifadəçi", cleanDept, roleKey || null],
  );
  return inserted.rows[0]?.id || null;
}

async function hydrateRequests(client, requestRows) {
  if (!requestRows.length) return [];

  const ids = requestRows.map((r) => r.id);

  const [materialsRes, commentsRes, imagesRes, stepsRes, historyRes] =
    await Promise.all([
      client.query(
        `SELECT * FROM request_materials WHERE request_id = ANY($1) ORDER BY sort_order ASC, id ASC`,
        [ids],
      ),
      client.query(
        `SELECT * FROM request_comments WHERE request_id = ANY($1) ORDER BY created_at ASC`,
        [ids],
      ),
      client.query(
        `SELECT * FROM request_images WHERE request_id = ANY($1) ORDER BY created_at ASC`,
        [ids],
      ),
      client.query(
        `SELECT * FROM request_approval_steps WHERE request_id = ANY($1) ORDER BY step_number ASC`,
        [ids],
      ),
      client.query(
        `SELECT * FROM request_approval_history WHERE request_id = ANY($1) ORDER BY created_at ASC`,
        [ids],
      ),
    ]);

  const groupByReqId = (rows) => {
    const map = new Map();
    for (const row of rows) {
      if (!map.has(row.request_id)) map.set(row.request_id, []);
      map.get(row.request_id).push(row);
    }
    return map;
  };

  const matMap = groupByReqId(materialsRes.rows);
  const cmtMap = groupByReqId(commentsRes.rows);
  const imgMap = groupByReqId(imagesRes.rows);
  const stepMap = groupByReqId(stepsRes.rows);
  const histMap = groupByReqId(historyRes.rows);

  return requestRows.map((r) => ({
    id: r.id,
    code: r.code,
    title: r.title,
    category: r.category,
    priority: r.priority,
    isUrgent: Boolean(r.is_urgent),
    executionDays: r.execution_days,
    dueDate: r.due_date,
    budget: Number(r.budget || 0),
    quantity: r.quantity,
    description: r.description,
    status: r.status,
    workflowStarted: Boolean(r.workflow_started),
    currentStepIndex: Number(r.current_step_index || 0),
    createdByUserId: r.created_by_user_id,
    createdByName: r.created_by_name,
    createdByPosition: r.created_by_position,
    createdByDepartment: r.created_by_department,
    createdByEmail: r.created_by_email,
    createdAt: r.created_at,
    submittedAt: r.submitted_at,
    updatedAt: r.updated_at,
    materials: (matMap.get(r.id) || []).map((m) => ({
      ss: m.sort_order,
      name: m.name,
      unit: m.unit,
      qty: m.qty,
      stockText: m.stock_text,
      stockSummary: m.stock_text,
      stock: String(m.stock_numeric ?? 0),
      note: m.note,
    })),
    comments: (cmtMap.get(r.id) || []).map((c) => ({
      id: c.id,
      authorUserId: c.author_user_id,
      authorName: c.author_name,
      authorPosition: c.author_position,
      authorDepartment: c.author_department,
      text: c.comment_text,
      createdAtLabel: c.created_at_label,
      createdAt: c.created_at,
    })),
    images: (imgMap.get(r.id) || []).map((im) => ({
      id: im.id,
      name: im.file_name,
      dataUrl: im.data_url,
    })),
    approvalSteps: (stepMap.get(r.id) || []).map((s) => ({
      stepNumber: s.step_number,
      code: s.step_code,
      role: s.role_name,
      approverUserId: s.approver_user_id,
      approverName: s.approver_name,
      purpose: s.purpose,
      status: s.status,
      actedByUserId: s.acted_by_user_id,
      actedBy: s.acted_by,
      actedAt: s.acted_at,
      note: s.note,
    })),
    approvalHistory: (histMap.get(r.id) || []).map((h) => ({
      id: h.id,
      stepNumber: h.step_number,
      role: h.role_name,
      actorUserId: h.actor_user_id,
      actorName: h.actor_name,
      action: h.action,
      actionLabel: h.action_label,
      note: h.note,
      timestamp: h.created_at,
    })),
  }));
}

// Bütün tələbləri gətir
router.get("/", async (req, res, next) => {
  const client = await pool.connect();
  try {
    const { email, status } = req.query;
    const conditions = [];
    const params = [];

    if (email) {
      params.push(String(email).trim().toLowerCase());
      conditions.push(`LOWER(created_by_email) = $${params.length}`);
    }
    if (status && status !== "ALL") {
      params.push(String(status).trim());
      conditions.push(`status = $${params.length}`);
    }

    const whereSql = conditions.length
      ? `WHERE ${conditions.join(" AND ")}`
      : "";
    const result = await client.query(
      `SELECT * FROM requests ${whereSql} ORDER BY created_at DESC`,
      params,
    );

    const hydrated = await hydrateRequests(client, result.rows);
    res.json({ ok: true, items: hydrated });
  } catch (err) {
    next(err);
  } finally {
    client.release();
  }
});

// Yeni tələb yarat və ya göndər
router.post("/", async (req, res, next) => {
  const client = await pool.connect();
  try {
    const payload = req.body || {};
    const workflowStarted = Boolean(payload.workflowStarted);
    const id = payload.id || `req_${Date.now()}`;
    const code = String(payload.code || "1").trim();
    const title = String(payload.title || "").trim();

    if (!title) {
      return res
        .status(400)
        .json({ ok: false, error: "Tələb başlığı boş ola bilməz" });
    }

    await client.query("BEGIN");

    const creatorUserId = await upsertUser(client, {
      fullname: payload.createdByName,
      position: payload.createdByPosition,
      department: payload.createdByDepartment,
      email: payload.createdByEmail,
    });

    const status = workflowStarted
      ? "Gözləmədə"
      : payload.status || "Yaradılıb";
    const currentStepIndex = workflowStarted ? 1 : 0;

    await client.query(
      `INSERT INTO requests (
        id, code, title, category, priority, is_urgent, execution_days,
        due_date, budget, quantity, description, status, workflow_started,
        current_step_index, created_by_user_id, created_by_name,
        created_by_position, created_by_department, created_by_email,
        submitted_at
      ) VALUES (
        $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20
      )`,
      [
        id,
        code,
        title,
        payload.category || payload.createdByDepartment || "",
        payload.priority || (payload.isUrgent ? "Təcili" : "Normal"),
        Boolean(payload.isUrgent),
        payload.isUrgent ? null : Number(payload.executionDays) || 7,
        payload.dueDate || null,
        Number(payload.budget || 0),
        payload.quantity || "",
        payload.description || "",
        status,
        workflowStarted,
        currentStepIndex,
        creatorUserId,
        payload.createdByName || "",
        payload.createdByPosition || "",
        payload.createdByDepartment || "",
        payload.createdByEmail || "",
        workflowStarted ? new Date().toISOString() : null,
      ],
    );

    const materials = Array.isArray(payload.materials) ? payload.materials : [];
    for (let i = 0; i < materials.length; i += 1) {
      const m = materials[i];
      if (!m?.name) continue;
      await client.query(
        `INSERT INTO request_materials (
          request_id, sort_order, name, unit, qty, stock_text, stock_numeric, note
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [
          id,
          Number(m.ss) || i + 1,
          String(m.name).trim(),
          m.unit || "Ədəd",
          String(m.qty ?? ""),
          m.stockSummary || m.stockText || "",
          Number(m.stock) || 0,
          m.note || "",
        ],
      );
    }

    const comments = Array.isArray(payload.comments) ? payload.comments : [];
    for (const c of comments) {
      if (!c?.text) continue;
      const authorId = await upsertUser(client, {
        fullname: c.authorName,
        position: c.authorPosition,
        department: c.authorDepartment,
      });
      await client.query(
        `INSERT INTO request_comments (
          id, request_id, author_user_id, author_name, author_position,
          author_department, comment_text, created_at_label
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [
          c.id || `cmt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          id,
          authorId,
          c.authorName || "İstifadəçi",
          c.authorPosition || "",
          c.authorDepartment || "",
          String(c.text).trim(),
          c.createdAtLabel || "",
        ],
      );
    }

    const images = Array.isArray(payload.images) ? payload.images : [];
    for (const im of images) {
      if (!im?.dataUrl) continue;
      await client.query(
        `INSERT INTO request_images (id, request_id, file_name, data_url)
         VALUES ($1,$2,$3,$4)`,
        [
          im.id ||
            `img_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          id,
          im.name || "image",
          im.dataUrl,
        ],
      );
    }

    const steps = buildEightSteps(payload, workflowStarted);
    for (const st of steps) {
      const approverUserId = await upsertUser(client, {
        fullname: st.approverName,
        position: st.roleName,
      });
      await client.query(
        `INSERT INTO request_approval_steps (
          request_id, step_number, step_code, role_name, approver_user_id,
          approver_name, purpose, status, acted_by, acted_at, note
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
        [
          id,
          st.stepNumber,
          st.stepCode,
          st.roleName,
          approverUserId,
          st.approverName,
          st.purpose,
          st.status,
          st.actedBy,
          st.actedAt,
          st.note,
        ],
      );
    }

    const creatorRoleLabel = `Tələb yaradan (${payload.createdByPosition || "Tələb yaradan"})`;
    await client.query(
      `INSERT INTO request_approval_history (
        id, request_id, step_number, role_name, actor_user_id, actor_name,
        action, action_label, note
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [
        `hist_${Date.now()}_1`,
        id,
        1,
        creatorRoleLabel,
        creatorUserId,
        payload.createdByName || "Tələb yaradan",
        "YARADILDI",
        "Tələb yaradıldı",
        "",
      ],
    );

    if (workflowStarted) {
      await client.query(
        `INSERT INTO request_approval_history (
          id, request_id, step_number, role_name, actor_user_id, actor_name,
          action, action_label, note
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [
          `hist_${Date.now()}_2`,
          id,
          1,
          creatorRoleLabel,
          creatorUserId,
          payload.createdByName || "Tələb yaradan",
          "GÖNDƏRİLDİ",
          `Göndərildi → ${steps[1].roleName} (${steps[1].approverName})`,
          "",
        ],
      );
    }

    await client.query("COMMIT");

    const createdRes = await client.query(
      `SELECT * FROM requests WHERE id = $1`,
      [id],
    );
    const [item] = await hydrateRequests(client, createdRes.rows);
    res.status(201).json({ ok: true, item });
  } catch (err) {
    await client.query("ROLLBACK");
    next(err);
  } finally {
    client.release();
  }
});

// Təsdiq axınını başlat (yaradılmış tələbi göndər)
router.post("/:id/start", async (req, res, next) => {
  const client = await pool.connect();
  try {
    const { id } = req.params;
    const actor = req.body?.actor || {};

    await client.query("BEGIN");
    const reqRes = await client.query(`SELECT * FROM requests WHERE id = $1`, [
      id,
    ]);
    const item = reqRes.rows[0];
    if (!item) {
      await client.query("ROLLBACK");
      return res.status(404).json({ ok: false, error: "Tələb tapılmadı" });
    }

    const actorUserId = await upsertUser(client, {
      fullname: actor.fullname || item.created_by_name,
      position: actor.position || item.created_by_position,
      department: actor.department || item.created_by_department,
      email: actor.email || item.created_by_email,
    });

    const actorName = actor.fullname || item.created_by_name || "Tələb yaradan";
    const actorRole =
      actor.position || item.created_by_position || "Tələb yaradan";

    await client.query(
      `UPDATE request_approval_steps
       SET status = 'COMPLETED', acted_by_user_id = $1, acted_by = $2, acted_at = NOW(), note = 'Tələb göndərildi'
       WHERE request_id = $3 AND step_number = 1`,
      [actorUserId, actorName, id],
    );

    await client.query(
      `UPDATE request_approval_steps
       SET status = 'CURRENT'
       WHERE request_id = $1 AND step_number = 2`,
      [id],
    );

    const step2Res = await client.query(
      `SELECT role_name, approver_name FROM request_approval_steps WHERE request_id = $1 AND step_number = 2`,
      [id],
    );
    const step2 = step2Res.rows[0] || {
      role_name: "Anbar müdiri",
      approver_name: "Ədilov Nurəddin",
    };

    await client.query(
      `UPDATE requests
       SET status = 'Gözləmədə', workflow_started = TRUE, current_step_index = 1, submitted_at = NOW(), updated_at = NOW()
       WHERE id = $1`,
      [id],
    );

    await client.query(
      `INSERT INTO request_approval_history (
        id, request_id, step_number, role_name, actor_user_id, actor_name,
        action, action_label, note
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [
        `hist_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        id,
        1,
        actorRole,
        actorUserId,
        actorName,
        "GÖNDƏRİLDİ",
        `Göndərildi → ${step2.role_name} (${step2.approver_name})`,
        "",
      ],
    );

    await client.query("COMMIT");
    const updatedRes = await client.query(
      `SELECT * FROM requests WHERE id = $1`,
      [id],
    );
    const [hydrated] = await hydrateRequests(client, updatedRes.rows);
    res.json({ ok: true, item: hydrated });
  } catch (err) {
    await client.query("ROLLBACK");
    next(err);
  } finally {
    client.release();
  }
});

// Cari mərhələni təsdiqlə
router.post("/:id/approve", async (req, res, next) => {
  const client = await pool.connect();
  try {
    const { id } = req.params;
    const actor = req.body?.actor || {};
    const note = String(req.body?.note || "").trim();

    await client.query("BEGIN");
    const reqRes = await client.query(`SELECT * FROM requests WHERE id = $1`, [
      id,
    ]);
    const item = reqRes.rows[0];
    if (!item) {
      await client.query("ROLLBACK");
      return res.status(404).json({ ok: false, error: "Tələb tapılmadı" });
    }

    const currentIdx = Number(item.current_step_index || 0);
    const currentStepNum = currentIdx + 1;

    const actorUserId = await upsertUser(client, {
      fullname: actor.fullname,
      position: actor.position,
      department: actor.department,
      email: actor.email,
    });

    const actorName = actor.fullname || "Təsdiq edən";
    const actorRole = actor.position || "";

    await client.query(
      `UPDATE request_approval_steps
       SET status = 'COMPLETED', acted_by_user_id = $1, acted_by = $2, acted_at = NOW(), note = $3
       WHERE request_id = $4 AND step_number = $5`,
      [actorUserId, actorName, note, id, currentStepNum],
    );

    const nextStepNum = currentStepNum + 1;
    let nextStatus = "Tamamlanıb";
    let nextStepIdx = 7;
    let actionLabel = "Yekun təsdiqləndi";

    if (nextStepNum <= 8) {
      await client.query(
        `UPDATE request_approval_steps
         SET status = 'CURRENT'
         WHERE request_id = $1 AND step_number = $2`,
        [id, nextStepNum],
      );
      const nextRes = await client.query(
        `SELECT step_code, role_name, approver_name FROM request_approval_steps WHERE request_id = $1 AND step_number = $2`,
        [id, nextStepNum],
      );
      const nextStep = nextRes.rows[0];
      nextStepIdx = nextStepNum - 1;
      nextStatus =
        nextStep?.step_code === "PROCUREMENT_SPECIALIST"
          ? "Təsdiqlənmiş"
          : "Gözləmədə";
      actionLabel = `Təsdiqləndi → ${nextStep.role_name} (${nextStep.approver_name})`;
    }

    await client.query(
      `UPDATE requests
       SET status = $1, current_step_index = $2, updated_at = NOW()
       WHERE id = $3`,
      [nextStatus, nextStepIdx, id],
    );

    await client.query(
      `INSERT INTO request_approval_history (
        id, request_id, step_number, role_name, actor_user_id, actor_name,
        action, action_label, note
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [
        `hist_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        id,
        currentStepNum,
        actorRole,
        actorUserId,
        actorName,
        "TƏSDİQLƏNDİ",
        actionLabel,
        note,
      ],
    );

    await client.query("COMMIT");
    const updatedRes = await client.query(
      `SELECT * FROM requests WHERE id = $1`,
      [id],
    );
    const [hydrated] = await hydrateRequests(client, updatedRes.rows);
    res.json({ ok: true, item: hydrated });
  } catch (err) {
    await client.query("ROLLBACK");
    next(err);
  } finally {
    client.release();
  }
});

// Geri göndər
router.post("/:id/return", async (req, res, next) => {
  const client = await pool.connect();
  try {
    const { id } = req.params;
    const actor = req.body?.actor || {};
    const note = String(req.body?.note || "").trim();

    await client.query("BEGIN");
    const reqRes = await client.query(`SELECT * FROM requests WHERE id = $1`, [
      id,
    ]);
    const item = reqRes.rows[0];
    if (!item) {
      await client.query("ROLLBACK");
      return res.status(404).json({ ok: false, error: "Tələb tapılmadı" });
    }

    const currentIdx = Number(item.current_step_index || 0);
    const currentStepNum = currentIdx + 1;
    const targetIdx = Math.max(
      0,
      Math.min(Number(req.body?.targetStepIndex ?? 0), currentIdx),
    );
    const targetStepNum = targetIdx + 1;

    const actorUserId = await upsertUser(client, {
      fullname: actor.fullname,
      position: actor.position,
      department: actor.department,
      email: actor.email,
    });

    const actorName = actor.fullname || "İstifadəçi";
    const actorRole = actor.position || "";

    await client.query(
      `UPDATE request_approval_steps
       SET status = CASE WHEN step_number = $1 THEN 'CURRENT' ELSE 'PENDING' END,
           acted_by_user_id = CASE WHEN step_number > $1 THEN NULL ELSE acted_by_user_id END,
           acted_by = CASE WHEN step_number > $1 THEN NULL ELSE acted_by END,
           acted_at = CASE WHEN step_number > $1 THEN NULL ELSE acted_at END
       WHERE request_id = $2 AND step_number >= $1`,
      [targetStepNum, id],
    );

    const targetRes = await client.query(
      `SELECT role_name, approver_name FROM request_approval_steps WHERE request_id = $1 AND step_number = $2`,
      [id, targetStepNum],
    );
    const targetStep = targetRes.rows[0] || {
      role_name: "Tələb yaradan",
      approver_name: item.created_by_name,
    };

    const isBackToCreator = targetIdx === 0;
    await client.query(
      `UPDATE requests
       SET status = $1, workflow_started = $2, current_step_index = $3, updated_at = NOW()
       WHERE id = $4`,
      [
        isBackToCreator ? "Yaradılıb" : "Geri göndərilib",
        !isBackToCreator,
        targetIdx,
        id,
      ],
    );

    await client.query(
      `INSERT INTO request_approval_history (
        id, request_id, step_number, role_name, actor_user_id, actor_name,
        action, action_label, note
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [
        `hist_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        id,
        currentStepNum,
        actorRole,
        actorUserId,
        actorName,
        "GERİ GÖNDƏRİLDİ",
        `Geri göndərildi → ${targetStep.role_name} (${targetStep.approver_name})`,
        note,
      ],
    );

    await client.query("COMMIT");
    const updatedRes = await client.query(
      `SELECT * FROM requests WHERE id = $1`,
      [id],
    );
    const [hydrated] = await hydrateRequests(client, updatedRes.rows);
    res.json({ ok: true, item: hydrated });
  } catch (err) {
    await client.query("ROLLBACK");
    next(err);
  } finally {
    client.release();
  }
});

// İmtina et və ya ləğv et
router.post("/:id/:actionType", async (req, res, next) => {
  const { id, actionType } = req.params;
  if (!["reject", "cancel"].includes(actionType)) {
    return res
      .status(400)
      .json({ ok: false, error: "Düzgün olmayan əməliyyat" });
  }

  const client = await pool.connect();
  try {
    const actor = req.body?.actor || {};
    const note = String(req.body?.note || "").trim();
    const isReject = actionType === "reject";

    await client.query("BEGIN");
    const reqRes = await client.query(`SELECT * FROM requests WHERE id = $1`, [
      id,
    ]);
    const item = reqRes.rows[0];
    if (!item) {
      await client.query("ROLLBACK");
      return res.status(404).json({ ok: false, error: "Tələb tapılmadı" });
    }

    const currentStepNum = Number(item.current_step_index || 0) + 1;
    const actorUserId = await upsertUser(client, {
      fullname: actor.fullname,
      position: actor.position,
      department: actor.department,
      email: actor.email,
    });

    const actorName = actor.fullname || item.created_by_name || "İstifadəçi";
    const actorRole = actor.position || item.created_by_position || "";
    const stepStatus = isReject ? "REJECTED" : "CANCELLED";
    const reqStatus = isReject ? "İmtina edilmiş" : "Ləğv edilib";

    await client.query(
      `UPDATE request_approval_steps
       SET status = $1, acted_by_user_id = $2, acted_by = $3, acted_at = NOW(), note = $4
       WHERE request_id = $5 AND step_number = $6`,
      [stepStatus, actorUserId, actorName, note, id, currentStepNum],
    );

    await client.query(
      `UPDATE requests
       SET status = $1, updated_at = NOW()
       WHERE id = $2`,
      [reqStatus, id],
    );

    await client.query(
      `INSERT INTO request_approval_history (
        id, request_id, step_number, role_name, actor_user_id, actor_name,
        action, action_label, note
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [
        `hist_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        id,
        currentStepNum,
        actorRole,
        actorUserId,
        actorName,
        isReject ? "İMTİNA EDİLDİ" : "LƏĞV EDİLDİ",
        isReject ? "Tələb imtina edildi" : "Tələb ləğv edildi",
        note,
      ],
    );

    await client.query("COMMIT");
    const updatedRes = await client.query(
      `SELECT * FROM requests WHERE id = $1`,
      [id],
    );
    const [hydrated] = await hydrateRequests(client, updatedRes.rows);
    res.json({ ok: true, item: hydrated });
  } catch (err) {
    await client.query("ROLLBACK");
    next(err);
  } finally {
    client.release();
  }
});

module.exports = router;
