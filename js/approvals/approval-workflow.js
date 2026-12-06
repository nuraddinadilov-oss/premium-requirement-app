(() => {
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

  const resolveDeptManager = (req = {}) => {
    const pos = String(req.createdByPosition || req.requesterPosition || "")
      .trim()
      .toLowerCase();
    const dept = String(req.createdByDepartment || req.category || "").trim();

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
  };

  const isWorkflowActiveForReq = (req = {}) => {
    if (typeof req.workflowStarted === "boolean") {
      return req.workflowStarted;
    }
    return [
      "Göndərilib",
      "Gözləmədə",
      "Geri göndərilib",
      "Təsdiqlənmiş",
      "İcrada",
      "Tamamlanıb",
    ].includes(req.status);
  };

  const buildSteps = (req = {}) => {
    const creatorName =
      req.createdByName || req.requesterName || "Tələb yaradan";
    const creatorRole =
      req.createdByPosition || req.requesterPosition || "Tələb yaradan";
    const deptMgr = resolveDeptManager(req);
    const isStarted = isWorkflowActiveForReq(req);

    const rawSteps = [
      {
        stepNumber: 1,
        code: "REQUESTER_SUBMIT",
        role: `Tələb yaradan (${creatorRole})`,
        approverName: creatorName,
        purpose: "Tələbin yaradılması və göndərilməsi",
      },
      {
        stepNumber: 2,
        code: "WAREHOUSE_STOCK_ENTRY",
        role: DEFAULT_WAREHOUSE_MANAGER.role,
        approverName: DEFAULT_WAREHOUSE_MANAGER.approverName,
        purpose: DEFAULT_WAREHOUSE_MANAGER.purpose,
      },
      {
        stepNumber: 3,
        code: "DEPT_MANAGER_APPROVAL",
        role: deptMgr.role,
        approverName: deptMgr.approverName,
        purpose: deptMgr.purpose,
      },
      {
        stepNumber: 4,
        code: "WAREHOUSE_SECOND_APPROVAL",
        role: DEFAULT_WAREHOUSE_FINAL_APPROVER.role,
        approverName: DEFAULT_WAREHOUSE_FINAL_APPROVER.approverName,
        purpose: DEFAULT_WAREHOUSE_FINAL_APPROVER.purpose,
      },
      {
        stepNumber: 5,
        code: "DEPUTY_DIRECTOR_APPROVAL",
        role: "Direktor müavini",
        approverName: "Eyvazov Vəfa",
        purpose: "Direktor müavini tərəfindən razılaşdırma",
      },
      {
        stepNumber: 6,
        code: "GENERAL_AFFAIRS_DEPUTY_APPROVAL",
        role: "Ümumi İşlər üzrə Direktor müavini",
        approverName: "Cahid Quliyev",
        purpose: "Ümumi İşlər üzrə Direktor müavini tərəfindən razılaşdırma",
      },
      {
        stepNumber: 7,
        code: "DIRECTOR_FINAL_APPROVAL",
        role: "Direktor",
        approverName: "Xəyyam Osmanov",
        purpose: "Direktor tərəfindən yekun təsdiq",
      },
      {
        stepNumber: 8,
        code: "PROCUREMENT_SPECIALIST",
        role: "Satınalma mütəxəssisi",
        approverName: "Satınalma mütəxəssisi",
        purpose: "Təsdiqlənmiş tələbin satınalma üzrə icrası",
      },
    ];

    return rawSteps.map((st, idx) => {
      if (idx === 0) {
        return {
          ...st,
          status: isStarted ? "COMPLETED" : "CURRENT",
          actedBy: isStarted ? creatorName : null,
          actedAt: isStarted ? req.createdAt || new Date().toISOString() : null,
          note: isStarted ? "Tələb göndərildi" : "Yaradıldı",
        };
      }
      if (idx === 1 && isStarted) {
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
  };

  const buildInitialHistory = (req = {}, steps = []) => {
    const creatorName =
      req.createdByName || req.requesterName || "Tələb yaradan";
    const creatorRole =
      req.createdByPosition || req.requesterPosition || "Tələb yaradan";
    const ts = req.createdAt || new Date().toISOString();

    const entries = [
      {
        id: `hist_${Date.now()}_1`,
        stepNumber: 1,
        role: `Tələb yaradan (${creatorRole})`,
        actorName: creatorName,
        action: "YARADILDI",
        actionLabel: "Tələb yaradıldı",
        note: req.title ? `Tələb: ${req.title}` : "",
        timestamp: ts,
      },
    ];

    if (isWorkflowActiveForReq(req)) {
      entries.push({
        id: `hist_${Date.now()}_2`,
        stepNumber: 1,
        role: `Tələb yaradan (${creatorRole})`,
        actorName: creatorName,
        action: "GÖNDƏRİLDİ",
        actionLabel: `Göndərildi → ${steps[1]?.role || "Anbar müdiri"} (${steps[1]?.approverName || "Ədilov Nurəddin"})`,
        note: "",
        timestamp: ts,
      });
    }

    return entries;
  };

  const ensureWorkflow = (req = {}) => {
    const workflowStarted = isWorkflowActiveForReq(req);
    const steps =
      Array.isArray(req.approvalSteps) && req.approvalSteps.length === 8
        ? req.approvalSteps
        : buildSteps({ ...req, workflowStarted });

    let currentStepIndex = Number.isInteger(req.currentStepIndex)
      ? req.currentStepIndex
      : steps.findIndex((s) => s.status === "CURRENT");

    if (currentStepIndex < 0) {
      currentStepIndex = workflowStarted ? 1 : 0;
    }

    const history =
      Array.isArray(req.approvalHistory) && req.approvalHistory.length > 0
        ? req.approvalHistory
        : buildInitialHistory({ ...req, workflowStarted }, steps);

    return {
      ...req,
      workflowStarted,
      approvalSteps: steps,
      currentStepIndex,
      approvalHistory: history,
    };
  };

  const startWorkflow = (req = {}, actor = {}, note = "") => {
    const item = ensureWorkflow(req);
    if (item.workflowStarted) {
      return { request: item };
    }

    const nowIso = new Date().toISOString();
    const creatorName = actor.fullname || item.createdByName || "Tələb yaradan";
    const creatorRole =
      actor.position || item.createdByPosition || "Tələb yaradan";

    const steps = item.approvalSteps.map((s, idx) => {
      if (idx === 0) {
        return {
          ...s,
          status: "COMPLETED",
          actedBy: creatorName,
          actedAt: nowIso,
          note: note || "Tələb göndərildi",
        };
      }
      if (idx === 1) {
        return {
          ...s,
          status: "CURRENT",
          actedBy: null,
          actedAt: null,
          note: "",
        };
      }
      return { ...s };
    });

    const nextStep = steps[1];
    const history = appendHistory(item.approvalHistory, {
      stepNumber: 1,
      role: creatorRole,
      actorName: creatorName,
      action: "GÖNDƏRİLDİ",
      actionLabel: `Göndərildi → ${nextStep.role} (${nextStep.approverName})`,
      note: note || "",
      timestamp: nowIso,
    });

    return {
      request: {
        ...item,
        status: "Gözləmədə",
        workflowStarted: true,
        submittedAt: nowIso,
        approvalSteps: steps,
        currentStepIndex: 1,
        approvalHistory: history,
        updatedAt: nowIso,
      },
    };
  };

  const getWaitingForText = (req = {}) => {
    const normalized = ensureWorkflow(req);

    if (normalized.status === "Tamamlanıb") return "Tamamlanıb";
    if (["İmtina edilmiş", "Ləğv edilib"].includes(normalized.status)) {
      return "—";
    }

    if (!normalized.workflowStarted || normalized.status === "Yaradılıb") {
      return "Göndərilməyib (Tələb yaradanda)";
    }

    const step =
      normalized.approvalSteps[normalized.currentStepIndex] ||
      normalized.approvalSteps[1];
    if (!step) return "Anbar müdiri (Ədilov Nurəddin)";

    return step.approverName && step.approverName !== step.role
      ? `${step.role} (${step.approverName})`
      : step.role;
  };

  const appendHistory = (history, entry) => [
    ...(Array.isArray(history) ? history : []),
    {
      id: `hist_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
      ...entry,
    },
  ];

  const approveStep = (req = {}, actor = {}, note = "") => {
    const item = ensureWorkflow(req);
    if (!item.workflowStarted) {
      return {
        request: item,
        error: "Təsdiq axını hələ başlamayıb. Əvvəlcə tələbi göndərin.",
      };
    }
    if (["İmtina edilmiş", "Ləğv edilib", "Tamamlanıb"].includes(item.status)) {
      return {
        request: item,
        error: "Bu tələb üzrə təsdiq əməliyyatı bağlıdır.",
      };
    }

    const steps = item.approvalSteps.map((s) => ({ ...s }));
    const idx = item.currentStepIndex;
    const currentStep = steps[idx];
    if (!currentStep) {
      return { request: item, error: "Aktiv mərhələ tapılmadı." };
    }

    const nowIso = new Date().toISOString();
    const actorName =
      actor.fullname || currentStep.approverName || currentStep.role;
    const actorRole = actor.position || currentStep.role;

    currentStep.status = "COMPLETED";
    currentStep.actedBy = actorName;
    currentStep.actedAt = nowIso;
    currentStep.note = note || "";

    const nextIdx = idx + 1;
    let nextStatus = item.status;

    if (nextIdx < steps.length) {
      steps[nextIdx].status = "CURRENT";
      nextStatus =
        steps[nextIdx].code === "PROCUREMENT_SPECIALIST"
          ? "Təsdiqlənmiş"
          : "Gözləmədə";
    } else {
      nextStatus = "Tamamlanıb";
    }

    const nextStep = steps[nextIdx] || null;
    const history = appendHistory(item.approvalHistory, {
      stepNumber: currentStep.stepNumber,
      role: actorRole,
      actorName,
      action: "TƏSDİQLƏNDİ",
      actionLabel: nextStep
        ? `Təsdiqləndi → ${nextStep.role} (${nextStep.approverName})`
        : "Yekun təsdiqləndi",
      note: note || "",
      timestamp: nowIso,
    });

    return {
      request: {
        ...item,
        status: nextStatus,
        approvalSteps: steps,
        currentStepIndex: nextIdx < steps.length ? nextIdx : steps.length - 1,
        approvalHistory: history,
        updatedAt: nowIso,
      },
    };
  };

  const returnStep = (req = {}, actor = {}, note = "", targetStepIndex = 0) => {
    const item = ensureWorkflow(req);
    if (["İmtina edilmiş", "Ləğv edilib", "Tamamlanıb"].includes(item.status)) {
      return { request: item, error: "Bağlanmış tələbi geri göndərmək olmaz." };
    }

    const steps = item.approvalSteps.map((s) => ({ ...s }));
    const idx = item.currentStepIndex;
    const currentStep = steps[idx] || steps[0];
    const safeTargetIdx = Math.max(
      0,
      Math.min(Number(targetStepIndex) || 0, idx),
    );

    const nowIso = new Date().toISOString();
    const actorName =
      actor.fullname || currentStep.approverName || currentStep.role;
    const actorRole = actor.position || currentStep.role;

    for (let i = safeTargetIdx; i < steps.length; i += 1) {
      steps[i].status = i === safeTargetIdx ? "CURRENT" : "PENDING";
      if (i > safeTargetIdx) {
        steps[i].actedBy = null;
        steps[i].actedAt = null;
      }
    }
    currentStep.note = note || "";

    const targetStep = steps[safeTargetIdx];
    const isBackToCreator = safeTargetIdx === 0;
    const history = appendHistory(item.approvalHistory, {
      stepNumber: currentStep.stepNumber,
      role: actorRole,
      actorName,
      action: "GERİ GÖNDƏRİLDİ",
      actionLabel: `Geri göndərildi → ${targetStep.role} (${targetStep.approverName})`,
      note: note || "",
      timestamp: nowIso,
    });

    return {
      request: {
        ...item,
        status: isBackToCreator ? "Yaradılıb" : "Geri göndərilib",
        workflowStarted: !isBackToCreator,
        approvalSteps: steps,
        currentStepIndex: safeTargetIdx,
        approvalHistory: history,
        updatedAt: nowIso,
      },
    };
  };

  const rejectStep = (req = {}, actor = {}, note = "") => {
    const item = ensureWorkflow(req);
    if (["İmtina edilmiş", "Ləğv edilib", "Tamamlanıb"].includes(item.status)) {
      return { request: item, error: "Bu tələb artıq yekunlaşdırılıb." };
    }

    const steps = item.approvalSteps.map((s) => ({ ...s }));
    const idx = item.currentStepIndex;
    const currentStep = steps[idx] || steps[0];
    const nowIso = new Date().toISOString();
    const actorName =
      actor.fullname || currentStep.approverName || currentStep.role;
    const actorRole = actor.position || currentStep.role;

    currentStep.status = "REJECTED";
    currentStep.actedBy = actorName;
    currentStep.actedAt = nowIso;
    currentStep.note = note || "";

    const history = appendHistory(item.approvalHistory, {
      stepNumber: currentStep.stepNumber,
      role: actorRole,
      actorName,
      action: "İMTİNA EDİLDİ",
      actionLabel: `İmtina edildi (${currentStep.role})`,
      note: note || "",
      timestamp: nowIso,
    });

    return {
      request: {
        ...item,
        status: "İmtina edilmiş",
        approvalSteps: steps,
        approvalHistory: history,
        updatedAt: nowIso,
      },
    };
  };

  const cancelRequest = (req = {}, actor = {}, note = "") => {
    const item = ensureWorkflow(req);
    if (["İmtina edilmiş", "Ləğv edilib", "Tamamlanıb"].includes(item.status)) {
      return { request: item, error: "Bu tələb artıq bağlıdır." };
    }

    const steps = item.approvalSteps.map((s) => ({ ...s }));
    const idx = item.currentStepIndex;
    const currentStep = steps[idx] || steps[0];
    const nowIso = new Date().toISOString();
    const actorName = actor.fullname || item.createdByName || "İstifadəçi";
    const actorRole = actor.position || item.createdByPosition || "İstifadəçi";

    if (currentStep && currentStep.status === "CURRENT") {
      currentStep.status = "CANCELLED";
      currentStep.actedBy = actorName;
      currentStep.actedAt = nowIso;
      currentStep.note = note || "";
    }

    const history = appendHistory(item.approvalHistory, {
      stepNumber: currentStep?.stepNumber || 1,
      role: actorRole,
      actorName,
      action: "LƏĞV EDİLDİ",
      actionLabel: "Tələb ləğv edildi",
      note: note || "",
      timestamp: nowIso,
    });

    return {
      request: {
        ...item,
        status: "Ləğv edilib",
        approvalSteps: steps,
        approvalHistory: history,
        updatedAt: nowIso,
      },
    };
  };

  window.ApprovalWorkflow = {
    ensureWorkflow,
    startWorkflow,
    buildSteps,
    buildInitialHistory,
    getWaitingForText,
    approveStep,
    returnStep,
    rejectStep,
    cancelRequest,
  };
})();
