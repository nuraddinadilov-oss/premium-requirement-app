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

  const listEl = document.getElementById("myRequestsList");
  const emptyEl = document.getElementById("myRequestsEmpty");
  const searchInput = document.getElementById("myReqSearch");
  const filterButtons = document.querySelectorAll(
    "#myStatusFilters .filter-chip",
  );

  const modalEl = document.getElementById("reqDetailModal");
  const modalCodeEl = document.getElementById("modalReqCode");
  const modalTitleEl = document.getElementById("modalReqTitle");
  const modalBodyEl = document.getElementById("modalReqBody");
  const closeModalBtn = document.getElementById("closeModalBtn");
  const closeModalFooterBtn = document.getElementById("closeModalFooterBtn");

  let selectedStatus = "ALL";
  let tableSearchQuery = "";

  const statusClassMap = {
    Gözləmədə: "pending",
    Yaradılıb: "pending",
    Göndərilib: "pending",
    "Geri göndərilib": "pending",
    Təsdiqlənmiş: "approved",
    Tamamlanıb: "approved",
    "İmtina edilmiş": "rejected",
    "Ləğv edilib": "rejected",
  };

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

  const formatDate = (isoOrDate) => {
    if (!isoOrDate) return "—";
    const d = new Date(isoOrDate);
    if (Number.isNaN(d.getTime())) return String(isoOrDate);
    const day = String(d.getDate()).padStart(2, "0");
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const year = d.getFullYear();
    return `${day}.${month}.${year}`;
  };

  const formatDateTime = (isoOrDate) => {
    if (!isoOrDate) return "—";
    const d = new Date(isoOrDate);
    if (Number.isNaN(d.getTime())) return String(isoOrDate);
    const hours = String(d.getHours()).padStart(2, "0");
    const minutes = String(d.getMinutes()).padStart(2, "0");
    return `${formatDate(d)} ${hours}:${minutes}`;
  };

  const getMyRequests = () =>
    AppStore.getRequests()
      .filter((item) => item.createdByEmail === user.email)
      .map((item) => workflow.ensureWorkflow(item));

  const updateStats = (mine) => {
    document.getElementById("myStatTotal").textContent = mine.length;
    document.getElementById("myStatPending").textContent = mine.filter((r) =>
      ["Gözləmədə", "Yaradılıb", "Göndərilib", "Geri göndərilib"].includes(
        r.status,
      ),
    ).length;
    document.getElementById("myStatApproved").textContent = mine.filter((r) =>
      ["Təsdiqlənmiş", "Tamamlanıb"].includes(r.status),
    ).length;
    document.getElementById("myStatRejected").textContent = mine.filter((r) =>
      ["İmtina edilmiş", "Ləğv edilib"].includes(r.status),
    ).length;
  };

  const renderHistorySection = (req) => {
    const stepsHtml = (req.approvalSteps || [])
      .map((st) => {
        const badgeText =
          st.status === "COMPLETED"
            ? "Tamamlanıb"
            : st.status === "CURRENT"
              ? "Gözləyir"
              : st.status === "REJECTED"
                ? "İmtina"
                : st.status === "CANCELLED"
                  ? "Ləğv"
                  : "Gözləmədə";
        const badgeClass =
          st.status === "COMPLETED"
            ? "approved"
            : st.status === "CURRENT"
              ? "pending"
              : st.status === "REJECTED" || st.status === "CANCELLED"
                ? "rejected"
                : "";
        return `
          <div class="wf-step-row ${String(st.status || "").toLowerCase()}">
            <div>
              <strong>${st.stepNumber}. ${escapeHtml(st.role)}</strong>
              <div style="font-size:12px; color:var(--text-secondary);">
                ${escapeHtml(st.approverName || "")}${st.purpose ? ` · ${escapeHtml(st.purpose)}` : ""}
              </div>
            </div>
            <span class="req-status-badge ${badgeClass}">${badgeText}</span>
          </div>
        `;
      })
      .join("");

    const historyItems = [...(req.approvalHistory || [])].reverse();
    const historyHtml = historyItems.length
      ? historyItems
          .map(
            (h) => `
          <div class="wf-history-item">
            <div style="display:flex; justify-content:space-between; gap:8px;">
              <strong>${escapeHtml(h.actionLabel || h.action)}</strong>
              <span style="font-size:11.5px; color:var(--text-muted);">${escapeHtml(formatDateTime(h.timestamp))}</span>
            </div>
            <div style="font-size:12px; color:var(--text-secondary);">
              ${escapeHtml(h.actorName || "")} (${escapeHtml(h.role || "")})${h.note ? ` — ${escapeHtml(h.note)}` : ""}
            </div>
          </div>
        `,
          )
          .join("")
      : `<div style="font-size:12.5px; color:var(--text-muted);">Hələ tarixçə qeydi yoxdur.</div>`;

    return `
      <div class="detail-desc-box">
        <div style="font-weight:700; margin-bottom:8px; color:var(--text-primary);">8 Mərhələlik Təsdiq Axını</div>
        <div class="wf-steps-list">${stepsHtml}</div>
      </div>
      <div class="detail-desc-box">
        <div style="font-weight:700; margin-bottom:8px; color:var(--text-primary);">Təsdiq Tarixçəsi</div>
        <div class="wf-history-list">${historyHtml}</div>
      </div>
    `;
  };

  const openDetailModal = (req) => {
    const normalized = workflow.ensureWorkflow(req);
    const waitingFor = workflow.getWaitingForText(normalized);
    modalCodeEl.textContent = normalized.code;
    modalTitleEl.textContent = normalized.title;
    modalBodyEl.innerHTML = `
      <div class="detail-grid">
        <div class="detail-item">
          <span>Status</span>
          <strong>${escapeHtml(normalized.status)}</strong>
        </div>
        <div class="detail-item">
          <span>Kimdə gözləyir</span>
          <strong>${escapeHtml(waitingFor)}</strong>
        </div>
        <div class="detail-item">
          <span>Prioritet</span>
          <strong>${escapeHtml(normalized.priority)}</strong>
        </div>
        <div class="detail-item">
          <span>Kateqoriya</span>
          <strong>${escapeHtml(normalized.category)}</strong>
        </div>
        <div class="detail-item">
          <span>Miqdar</span>
          <strong>${escapeHtml(normalized.quantity)}</strong>
        </div>
        <div class="detail-item">
          <span>Arzu olunan icra tarixi</span>
          <strong>${escapeHtml(formatDate(normalized.dueDate))}</strong>
        </div>
      </div>
      <div class="detail-desc-box">${escapeHtml(normalized.description || "")}</div>
      ${renderHistorySection(normalized)}
    `;
    modalEl.hidden = false;
  };

  const closeDetailModal = () => {
    modalEl.hidden = true;
  };

  const getSearchableFields = (item) => [
    item.code,
    item.title,
    item.category,
    item.priority,
    item.quantity,
    formatDate(item.createdAt),
    item.status,
    workflow.getWaitingForText(item),
  ];

  const renderRowsHtml = (rows) => {
    if (!rows.length) {
      return `
        <tr>
          <td colspan="9" style="text-align:center; padding:20px; color:var(--text-secondary);">
            Axtarışa uyğun tələb tapılmadı.
          </td>
        </tr>
      `;
    }

    return rows
      .map((req) => {
        const stClass = statusClassMap[req.status] || "pending";
        const waitingFor = workflow.getWaitingForText(req);
        const createdLabel = formatDate(req.createdAt);

        return `
          <tr data-id="${escapeHtml(req.id)}">
            <td><strong>${escapeHtml(req.code)}</strong></td>
            <td>${escapeHtml(req.title)}</td>
            <td>${escapeHtml(req.category)}</td>
            <td>${escapeHtml(req.priority)}</td>
            <td>${escapeHtml(req.quantity)}</td>
            <td>${escapeHtml(createdLabel)}</td>
            <td><span class="req-status-badge ${stClass}">${escapeHtml(req.status)}</span></td>
            <td><strong>${escapeHtml(waitingFor)}</strong></td>
            <td>
              <div class="req-card-actions">
                <button type="button" class="btn-detail" data-action="detail" data-id="${escapeHtml(req.id)}">Ətraflı</button>
                <button type="button" class="btn-delete-req" data-action="delete" data-id="${escapeHtml(req.id)}">Sil</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join("");
  };

  const updateTableBodyOnly = (statusFiltered) => {
    const tbodyEl = document.getElementById("myReqTableTbody");
    if (!tbodyEl) return;

    const q = tableSearchQuery.trim().toLowerCase();
    const tableFiltered = !q
      ? statusFiltered
      : statusFiltered.filter((item) =>
          getSearchableFields(item).some((val) =>
            String(val ?? "")
              .toLowerCase()
              .includes(q),
          ),
        );

    tbodyEl.innerHTML = renderRowsHtml(tableFiltered);
  };

  const render = (onlyTableRows = false) => {
    const mine = getMyRequests();
    updateStats(mine);

    const topQuery = (searchInput?.value || "").trim().toLowerCase();
    const statusFiltered = mine.filter((item) => {
      const matchesStatus =
        selectedStatus === "ALL" || item.status === selectedStatus;
      const matchesTopQuery =
        !topQuery ||
        String(item.code ?? "")
          .toLowerCase()
          .includes(topQuery) ||
        String(item.title ?? "")
          .toLowerCase()
          .includes(topQuery) ||
        String(item.category ?? "")
          .toLowerCase()
          .includes(topQuery);
      return matchesStatus && matchesTopQuery;
    });

    if (statusFiltered.length === 0) {
      listEl.innerHTML = "";
      emptyEl.hidden = false;
      return;
    }

    emptyEl.hidden = true;

    if (onlyTableRows && document.getElementById("myReqTableTbody")) {
      updateTableBodyOnly(statusFiltered);
      return;
    }

    listEl.innerHTML = `
      <div class="my-req-table-panel">
        <div class="my-req-table-toolbar">
          <input
            type="search"
            id="myTableSearchInput"
            class="my-req-table-search"
            placeholder="Bütün sütunlar üzrə axtar..."
            value="${escapeHtml(tableSearchQuery)}"
            aria-label="Bütün sütunlar üzrə axtarış"
          >
        </div>
        <div class="table-responsive">
          <table class="data-table my-req-table">
            <thead>
              <tr>
                <th>№</th>
                <th>Material / Tələb</th>
                <th>Kateqoriya</th>
                <th>Prioritet</th>
                <th>Miqdar</th>
                <th>Tarix</th>
                <th>Status</th>
                <th>Kimdə gözləyir</th>
                <th>Əməliyyat</th>
              </tr>
            </thead>
            <tbody id="myReqTableTbody"></tbody>
          </table>
        </div>
      </div>
    `;

    updateTableBodyOnly(statusFiltered);

    const dynamicSearchInput = document.getElementById("myTableSearchInput");
    dynamicSearchInput?.addEventListener("input", (e) => {
      tableSearchQuery = e.target.value;
      render(true);
    });
  };

  searchInput?.addEventListener("input", () => render(false));

  filterButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      filterButtons.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      selectedStatus = btn.dataset.status;
      render(false);
    });
  });

  listEl?.addEventListener("click", (e) => {
    const actionBtn = e.target.closest("button[data-action]");
    if (!actionBtn) return;

    const { action, id } = actionBtn.dataset;
    const all = AppStore.getRequests();
    const target = all.find((r) => r.id === id);
    if (!target) return;

    if (action === "detail") {
      openDetailModal(target);
    } else if (action === "delete") {
      const updated = all.filter((r) => r.id !== id);
      AppStore.saveRequests(updated);
      render(false);
    }
  });

  closeModalBtn?.addEventListener("click", closeDetailModal);
  closeModalFooterBtn?.addEventListener("click", closeDetailModal);
  modalEl?.addEventListener("click", (e) => {
    if (e.target === modalEl) closeDetailModal();
  });

  render(false);
})();
