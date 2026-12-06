(() => {
  const tbody = document.getElementById("allRequestsTbody");
  const emptyBox = document.getElementById("allRequestsEmpty");
  const searchInput = document.getElementById("allReqSearch");
  const deptFilter = document.getElementById("allDeptFilter");
  const statusFilter = document.getElementById("allStatusFilter");

  const statusClassMap = {
    Gözləmədə: "pending",
    Təsdiqlənmiş: "approved",
    "İmtina edilmiş": "rejected",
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

  const formatDate = (isoStr) => {
    if (!isoStr) return "—";
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return isoStr;
    return new Intl.DateTimeFormat("az-AZ", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(d);
  };

  const renderTable = () => {
    const allItems = AppStore.getRequests();
    const query = (searchInput?.value || "").trim().toLowerCase();
    const selectedDept = deptFilter?.value || "ALL";
    const selectedStatus = statusFilter?.value || "ALL";

    const filtered = allItems.filter((item) => {
      const matchesDept =
        selectedDept === "ALL" || item.createdByDepartment === selectedDept;
      const matchesStatus =
        selectedStatus === "ALL" || item.status === selectedStatus;
      const matchesQuery =
        !query ||
        item.code.toLowerCase().includes(query) ||
        item.title.toLowerCase().includes(query) ||
        item.createdByName.toLowerCase().includes(query) ||
        item.createdByDepartment.toLowerCase().includes(query) ||
        item.category.toLowerCase().includes(query);

      return matchesDept && matchesStatus && matchesQuery;
    });

    if (filtered.length === 0) {
      tbody.innerHTML = "";
      emptyBox.hidden = false;
      return;
    }

    emptyBox.hidden = true;
    tbody.innerHTML = filtered
      .map((req) => {
        const stClass = statusClassMap[req.status] || "pending";
        return `
                    <tr>
                        <td class="cell-code">${escapeHtml(req.code)}</td>
                        <td>
                            <span class="cell-title-main">${escapeHtml(req.title)}</span>
                            <span class="cell-title-sub">${escapeHtml(req.description)}</span>
                        </td>
                        <td>
                            <span class="cell-author-name">${escapeHtml(req.createdByName)}</span>
                            <span class="cell-author-role">${escapeHtml(req.createdByPosition)}</span>
                        </td>
                        <td><span class="dept-tag">${escapeHtml(req.createdByDepartment)}</span></td>
                        <td>${escapeHtml(req.category)}</td>
                        <td><span class="priority-text">${escapeHtml(req.priority)}</span></td>
                        <td>
                            <select
                                class="status-select ${stClass}"
                                data-status-id="${escapeHtml(req.id)}"
                                aria-label="${escapeHtml(req.code)} statusunu dəyiş"
                            >
                                <option value="Gözləmədə" ${req.status === "Gözləmədə" ? "selected" : ""}>Gözləmədə</option>
                                <option value="Təsdiqlənmiş" ${req.status === "Təsdiqlənmiş" ? "selected" : ""}>Təsdiqlənmiş</option>
                                <option value="İmtina edilmiş" ${req.status === "İmtina edilmiş" ? "selected" : ""}>İmtina edilmiş</option>
                            </select>
                        </td>
                        <td class="cell-date">${formatDate(req.createdAt)}</td>
                    </tr>
                `;
      })
      .join("");
  };

  tbody?.addEventListener("change", (e) => {
    const select = e.target.closest("select[data-status-id]");
    if (!select) return;

    const id = select.dataset.statusId;
    const newStatus = select.value;
    const updated = AppStore.getRequests().map((item) =>
      item.id === id ? { ...item, status: newStatus } : item,
    );
    AppStore.saveRequests(updated);
    renderTable();
  });

  searchInput?.addEventListener("input", renderTable);
  deptFilter?.addEventListener("change", renderTable);
  statusFilter?.addEventListener("change", renderTable);

  renderTable();
})();
