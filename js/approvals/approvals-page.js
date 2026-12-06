(() => {
  const user = AuthService.getCurrentUser();
  if (!user) return;

  const workflow = window.ApprovalWorkflow;
  if (!workflow) {
    console.error(
      "ApprovalWorkflow yüklənməyib: js/approvals/approval-workflow.js",
    );
    return;
  }

  const modalEl = document.getElementById("reqDetailModal");
  const modalBodyEl = document.getElementById("modalReqBody");
  if (!modalEl || !modalBodyEl) return;

  const escapeHtml = (str = "") =>
    String(str).replace(
      /[&<>"']/g,
      (m) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[m],
    );

  const isClosedStatus = (status = "") =>
    ["İmtina edilmiş", "Ləğv edilib", "Tamamlanıb"].includes(status);

  const canActOnStep = (req, currentUser) => {
    const item = workflow.ensureWorkflow(req);
    if (isClosedStatus(item.status)) return false;

    const step = item.approvalSteps[item.currentStepIndex];
    if (!step) return false;

    const userName = String(currentUser.fullname || "")
      .trim()
      .toLowerCase();
    const userPos = String(currentUser.position || "")
      .trim()
      .toLowerCase();
    const stepApprover = String(step.approverName || "")
      .trim()
      .toLowerCase();
    const stepRole = String(step.role || "")
      .trim()
      .toLowerCase();

    if (userName && stepApprover && stepApprover.includes(userName)) {
      return true;
    }
    if (userPos && stepRole && stepRole.includes(userPos)) {
      return true;
    }
    if (
      userPos.includes("anbar") &&
      (step.code === "WAREHOUSE_STOCK_ENTRY" ||
        step.code === "WAREHOUSE_SECOND_APPROVAL")
    ) {
      return true;
    }
    if (
      (userPos.includes("direktor müavini") &&
        !userPos.includes("ümumi") &&
        step.code === "DEPUTY_DIRECTOR_APPROVAL") ||
      (userPos.includes("ümumi işlər") &&
        step.code === "GENERAL_AFFAIRS_DEPUTY_APPROVAL") ||
      (userPos === "direktor" && step.code === "DIRECTOR_FINAL_APPROVAL") ||
      (userPos.includes("satınalma") && step.code === "PROCUREMENT_SPECIALIST")
    ) {
      return true;
    }

    return false;
  };

  const canCancelRequest = (req, currentUser) => {
    const item = workflow.ensureWorkflow(req);
    if (isClosedStatus(item.status)) return false;
    return (
      item.createdByEmail === currentUser.email ||
      String(currentUser.position || "")
        .toLowerCase()
        .includes("direktor")
    );
  };

  const renderActionPanel = (reqId) => {
    const all = AppStore.getRequests();
    const rawReq = all.find((r) => r.id === reqId);
    if (!rawReq) return;

    const item = workflow.ensureWorkflow(rawReq);
    const oldPanel = modalBodyEl.querySelector("#wfActionPanel");
    if (oldPanel) oldPanel.remove();

    const showApproveOrReject = canActOnStep(item, user);
    const showCancel = canCancelRequest(item, user);

    if (!showApproveOrReject && !showCancel) return;

    const returnOptionsHtml = item.approvalSteps
      .slice(0, Math.max(1, item.currentStepIndex + 1))
      .map(
        (st, i) =>
          `<option value="${i}">${st.stepNumber}. ${escapeHtml(st.role)} (${escapeHtml(st.approverName || "")})</option>`,
      )
      .join("");

    const panel = document.createElement("div");
    panel.id = "wfActionPanel";
    panel.className = "detail-desc-box wf-action-panel";
    panel.innerHTML = `
      <div style="font-weight:700; margin-bottom:8px; color:var(--text-primary);">
        Təsdiq və İdarəetmə Əməliyyatları
      </div>
      <div style="margin-bottom:10px;">
        <label for="wfReturnTargetSelect" style="display:block; font-size:12px; color:var(--text-secondary); margin-bottom:4px;">
          Geri göndəriləcək mərhələ (yalnız "Geri göndər" üçün)
        </label>
        <select id="wfReturnTargetSelect" class="doc-cell-input" style="width:100%; height:36px; margin-bottom:8px;">
          ${returnOptionsHtml}
        </select>
        <textarea
          id="wfActionNoteInput"
          rows="2"
          placeholder="Qeyd və ya səbəb yazın (geri göndərmə, imtina və ya ləğv zamanı tövsiyə olunur)..."
          style="width:100%; padding:8px 10px; border-radius:8px; border:1px solid var(--border-subtle); background:var(--bg-surface); color:var(--text-primary); font-size:12.5px;"
        ></textarea>
      </div>
      <div id="wfActionError" style="display:none; color:#dc2626; font-size:12px; margin-bottom:8px; font-weight:600;"></div>
      <div style="display:flex; flex-wrap:wrap; gap:8px; justify-content:flex-end;">
        ${
          showApproveOrReject
            ? `
          <button type="button" id="wfBtnApprove" class="btn-detail">Təsdiqlə</button>
          <button type="button" id="wfBtnReturn" class="btn-ghost">Geri göndər</button>
          <button type="button" id="wfBtnReject" class="btn-delete-req">İmtina et</button>
        `
            : ""
        }
        ${
          showCancel
            ? `<button type="button" id="wfBtnCancel" class="btn-delete-req">Ləğv et</button>`
            : ""
        }
      </div>
    `;

    modalBodyEl.appendChild(panel);

    const setErr = (msg) => {
      const errEl = panel.querySelector("#wfActionError");
      if (!errEl) return;
      errEl.textContent = msg;
      errEl.style.display = msg ? "block" : "none";
    };

    const commitMutation = (result) => {
      if (result.error) {
        setErr(result.error);
        return;
      }
      const nextAll = all.map((r) => (r.id === reqId ? result.request : r));
      AppStore.saveRequests(nextAll);
      modalEl.hidden = true;

      // Səhifədəki siyahı/cədvəli yeniləmək üçün input/click trigger və ya reload
      const searchEl =
        document.getElementById("myReqSearch") ||
        document.getElementById("myTableSearchInput");
      if (searchEl) {
        searchEl.dispatchEvent(new Event("input", { bubbles: true }));
      } else {
        window.location.reload();
      }
    };

    panel.querySelector("#wfBtnApprove")?.addEventListener("click", () => {
      const note =
        panel.querySelector("#wfActionNoteInput")?.value.trim() || "";
      commitMutation(workflow.approveStep(item, user, note));
    });

    panel.querySelector("#wfBtnReturn")?.addEventListener("click", () => {
      const note =
        panel.querySelector("#wfActionNoteInput")?.value.trim() || "";
      const targetIdx = Number(
        panel.querySelector("#wfReturnTargetSelect")?.value ?? 0,
      );
      commitMutation(workflow.returnStep(item, user, note, targetIdx));
    });

    panel.querySelector("#wfBtnReject")?.addEventListener("click", () => {
      const note =
        panel.querySelector("#wfActionNoteInput")?.value.trim() || "";
      commitMutation(workflow.rejectStep(item, user, note));
    });

    panel.querySelector("#wfBtnCancel")?.addEventListener("click", () => {
      const note =
        panel.querySelector("#wfActionNoteInput")?.value.trim() || "";
      commitMutation(workflow.cancelRequest(item, user, note));
    });
  };

  // Ətraflı düyməsinə basıldıqda modal açıldıqdan sonra əməliyyat panelini əlavə et
  document.addEventListener("click", (e) => {
    const detailBtn = e.target.closest('button[data-action="detail"]');
    if (!detailBtn) return;
    const reqId = detailBtn.dataset.id;
    if (!reqId) return;

    setTimeout(() => {
      if (!modalEl.hidden) {
        renderActionPanel(reqId);
      }
    }, 0);
  });

  window.ApprovalsPage = {
    canActOnStep,
    canCancelRequest,
    renderActionPanel,
  };
})();
