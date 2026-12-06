(() => {
  const user = AuthService.getCurrentUser();
  if (!user) return;

  const MAX_IMAGES = 3;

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

  const formatTimestamp = (date = new Date()) =>
    new Intl.DateTimeFormat("az-AZ", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(date);

  const getNextReqNumber = (items) => String(items.length + 1);

  const formatStockValue = (rawVal) => {
    const cleaned = String(rawVal ?? "").trim();
    if (!cleaned) return "";

    const match = cleaned.match(
      /^(\d+(?:[.,]\d+)?)\s*\/\s*\(?\s*(\d+(?:[.,]\d+)?)\s*(?:gün)?\s*\)?$/i,
    );
    if (match) {
      return `${match[1]} / ( ${match[2]} gün )`;
    }

    return cleaned;
  };

  const normalizeStockValue = (rawVal) => {
    const cleaned = String(rawVal ?? "").trim();
    if (!cleaned) return "0 / ( 0 gün )";
    return formatStockValue(cleaned);
  };

  const parseStockNumeric = (val) => {
    const m = String(val ?? "").match(/(\d+(?:[.,]\d+)?)/);
    return m ? parseFloat(m[1].replace(",", ".")) : 0;
  };

  const form = document.getElementById("requisitionForm");
  const tbody = document.getElementById("materialRowsTbody");
  const tableSearchInput = document.getElementById("tableSearchInput");
  const addRowBtn = document.getElementById("addMaterialRowBtn");
  const clearDocBtn = document.getElementById("clearDocBtn");
  const createRequestBtn = document.getElementById("createRequestBtn");
  const cancelRequestBtn = document.getElementById("cancelRequestBtn");
  const exportDocBtn = document.getElementById("exportDocBtn");
  const printDocBtn = document.getElementById("printDocBtn");
  const alertBox = document.getElementById("reqFormAlert");
  const dateInput = document.getElementById("docReqDate");
  const reqNumEl = document.getElementById("docReqNumber");

  const urgentCheckbox = document.getElementById("urgentSwitchCheckbox");
  const executionDaysInput = document.getElementById("executionDays");
  const executionUnitText = document.getElementById("executionUnitText");

  const savedCommentsList = document.getElementById("savedCommentsList");
  const newCommentInput = document.getElementById("newCommentInput");
  const addCommentBtn = document.getElementById("addCommentBtn");
  const commentsCountText = document.getElementById("commentsCountText");

  const imagesInput = document.getElementById("requestImagesInput");
  const imageUploadLabel = document.getElementById("imageUploadLabel");
  const imagePreviewsGrid = document.getElementById("imagePreviewsGrid");
  const imagesCountText = document.getElementById("imagesCountText");

  let materialRows = [
    {
      uid: `row_${Date.now()}_1`,
      name: "",
      unit: "Ədəd",
      qty: "",
      stockText: "",
      note: "",
    },
  ];
  let sortState = { field: null, direction: "asc" };
  let searchQuery = "";
  let comments = [];
  let attachedImages = [];
  let isSubmitting = false;

  const initialItems = AppStore.getRequests();
  reqNumEl.textContent = getNextReqNumber(initialItems);

  const todayIso = new Date().toISOString().split("T")[0];
  dateInput.value = todayIso;

  document.getElementById("requesterRoleText").textContent = user.position;
  document.getElementById("requesterNameText").textContent = user.fullname;
  document.getElementById("requesterDeptText").textContent = user.department;

  const showAlert = (type, message) => {
    alertBox.className = `doc-alert ${type}`;
    alertBox.textContent = message;
    alertBox.hidden = false;
  };

  const syncUrgentState = () => {
    const isUrgent = urgentCheckbox.checked;
    executionDaysInput.disabled = isUrgent;
    if (isUrgent) {
      executionUnitText.textContent = "gün (Təcili)";
      executionUnitText.classList.add("is-urgent");
    } else {
      executionUnitText.textContent = "gün";
      executionUnitText.classList.remove("is-urgent");
    }
  };

  urgentCheckbox.addEventListener("change", syncUrgentState);
  syncUrgentState();

  const getSortedAndFilteredRows = () => {
    const indexed = materialRows.map((row, idx) => ({
      ...row,
      ss: idx + 1,
    }));

    const q = searchQuery.trim().toLowerCase();
    const filtered = q
      ? indexed.filter((r) =>
          [r.ss, r.name, r.unit, r.qty, r.stockText, r.note].some((val) =>
            String(val ?? "")
              .toLowerCase()
              .includes(q),
          ),
        )
      : indexed;

    if (!sortState.field) return filtered;

    const dir = sortState.direction === "asc" ? 1 : -1;
    return [...filtered].sort((a, b) => {
      const field = sortState.field;
      if (field === "ss" || field === "qty") {
        return (
          ((parseFloat(a[field]) || 0) - (parseFloat(b[field]) || 0)) * dir
        );
      }
      if (field === "stock") {
        return (
          (parseStockNumeric(a.stockText) - parseStockNumeric(b.stockText)) *
          dir
        );
      }
      return (
        String(a[field] ?? "").localeCompare(String(b[field] ?? ""), "az", {
          numeric: true,
          sensitivity: "base",
        }) * dir
      );
    });
  };

  const renderMaterialTable = () => {
    const rowsToShow = getSortedAndFilteredRows();

    document.querySelectorAll(".sort-th-btn").forEach((btn) => {
      const field = btn.dataset.sort;
      const indicator = btn.querySelector(".sort-indicator");
      const isActive = sortState.field === field;
      btn.classList.toggle("active", isActive);
      if (indicator) {
        indicator.textContent = isActive
          ? sortState.direction === "asc"
            ? "↑"
            : "↓"
          : "↕";
      }
    });

    tbody.innerHTML = rowsToShow
      .map(
        (row) => `
                <tr data-uid="${escapeHtml(row.uid)}">
                    <td class="row-index">${row.ss}</td>
                    <td>
                        <input
                            type="text"
                            class="doc-cell-input mat-name"
                            placeholder="Materialın adı"
                            value="${escapeHtml(row.name)}"
                        >
                    </td>
                    <td>
                        <select class="doc-cell-input mat-unit">
                            <option value="Ədəd" ${row.unit === "Ədəd" ? "selected" : ""}>Ədəd</option>
                            <option value="paket" ${row.unit === "paket" ? "selected" : ""}>paket</option>
                            <option value="Cüt" ${row.unit === "Cüt" ? "selected" : ""}>Cüt</option>
                            <option value="kq" ${row.unit === "kq" ? "selected" : ""}>kq</option>
                            <option value="litr" ${row.unit === "litr" ? "selected" : ""}>litr</option>
                            <option value="metr" ${row.unit === "metr" ? "selected" : ""}>metr</option>
                        </select>
                    </td>
                    <td>
                        <input
                            type="number"
                            min="0.01"
                            step="any"
                            class="doc-cell-input mat-qty"
                            placeholder="0"
                            value="${escapeHtml(row.qty)}"
                        >
                    </td>
                    <td>
                        <div class="stock-single-wrap">
                            <input
                                type="text"
                                class="stock-single-input mat-stock-single"
                                placeholder="0 / ( 0 gün )"
                                value="${escapeHtml(row.stockText)}"
                                aria-label="Anbar qalığı və stok günü"
                            >
                        </div>
                    </td>
                    <td>
                        <input
                            type="text"
                            class="doc-cell-input mat-note"
                            placeholder="Qeyd"
                            value="${escapeHtml(row.note)}"
                        >
                    </td>
                    <td>
                        <button type="button" class="btn-remove-row" title="Sətiri sil">✕</button>
                    </td>
                </tr>
            `,
      )
      .join("");
  };

  const syncRowDataFromDom = (tr) => {
    const uid = tr?.dataset.uid;
    if (!uid) return;
    const target = materialRows.find((r) => r.uid === uid);
    if (!target) return;

    target.name = tr.querySelector(".mat-name")?.value ?? target.name;
    target.unit = tr.querySelector(".mat-unit")?.value ?? target.unit;
    target.qty = tr.querySelector(".mat-qty")?.value ?? target.qty;
    target.stockText =
      tr.querySelector(".mat-stock-single")?.value ?? target.stockText;
    target.note = tr.querySelector(".mat-note")?.value ?? target.note;
  };

  tbody.addEventListener("input", (e) => {
    syncRowDataFromDom(e.target.closest("tr[data-uid]"));
  });

  tbody.addEventListener("change", (e) => {
    syncRowDataFromDom(e.target.closest("tr[data-uid]"));
  });

  tbody.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    const stockInput = e.target.closest(".mat-stock-single");
    if (!stockInput) return;

    e.preventDefault();

    const tr = stockInput.closest("tr[data-uid]");
    const formatted = formatStockValue(stockInput.value);
    if (formatted) {
      stockInput.value = formatted;
    }

    const rowObj = materialRows.find((r) => r.uid === tr?.dataset.uid);
    if (rowObj) {
      rowObj.stockText = stockInput.value;
    }

    const newRow = {
      uid: `row_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: "",
      unit: "Ədəd",
      qty: "",
      stockText: "",
      note: "",
    };
    materialRows.push(newRow);
    renderMaterialTable();

    const nextInput = tbody.querySelector(
      `tr[data-uid="${newRow.uid}"] .mat-stock-single`,
    );
    nextInput?.focus();
  });

  tbody.addEventListener("click", (e) => {
    const btn = e.target.closest(".btn-remove-row");
    if (!btn) return;
    if (materialRows.length <= 1) return;
    const uid = btn.closest("tr[data-uid]")?.dataset.uid;
    materialRows = materialRows.filter((r) => r.uid !== uid);
    renderMaterialTable();
  });

  addRowBtn.addEventListener("click", () => {
    materialRows.push({
      uid: `row_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: "",
      unit: "Ədəd",
      qty: "",
      stockText: "",
      note: "",
    });
    renderMaterialTable();
  });

  tableSearchInput.addEventListener("input", (e) => {
    searchQuery = e.target.value;
    renderMaterialTable();
  });

  document.querySelectorAll(".sort-th-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const field = btn.dataset.sort;
      if (sortState.field === field) {
        sortState.direction = sortState.direction === "asc" ? "desc" : "asc";
      } else {
        sortState.field = field;
        sortState.direction = "asc";
      }
      renderMaterialTable();
    });
  });

  const renderComments = () => {
    commentsCountText.textContent = `${comments.length} şərh`;
    savedCommentsList.innerHTML = comments
      .map(
        (c) => `
                <div class="comment-item">
                    <div class="comment-meta">
                        <div>
                            <span class="comment-author">${escapeHtml(c.authorName)}</span>
                            <span class="comment-role">(${escapeHtml(c.authorPosition)})</span>
                        </div>
                        <span class="comment-time">${escapeHtml(c.createdAtLabel)}</span>
                    </div>
                    <p class="comment-text">${escapeHtml(c.text)}</p>
                </div>
            `,
      )
      .join("");
  };

  addCommentBtn.addEventListener("click", () => {
    const text = newCommentInput.value.trim();
    if (!text) return;

    comments.push({
      id: `cmt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      authorName: user.fullname,
      authorPosition: user.position,
      authorDepartment: user.department,
      createdAtLabel: formatTimestamp(new Date()),
      createdAt: new Date().toISOString(),
      text,
    });

    newCommentInput.value = "";
    renderComments();
    newCommentInput.focus();
  });

  const renderImages = () => {
    imagesCountText.textContent = `${attachedImages.length} / ${MAX_IMAGES} şəkil`;
    imageUploadLabel.classList.toggle(
      "disabled",
      attachedImages.length >= MAX_IMAGES,
    );

    imagePreviewsGrid.innerHTML = attachedImages
      .map(
        (img) => `
                <div class="image-preview-card" data-img-id="${escapeHtml(img.id)}">
                    <img src="${img.dataUrl}" alt="${escapeHtml(img.name)}">
                    <button type="button" class="remove-img-btn" title="Şəkli sil">✕</button>
                </div>
            `,
      )
      .join("");
  };

  const readFileAsDataUrl = (file) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });

  imagesInput.addEventListener("change", async (e) => {
    const files = [...(e.target.files || [])];
    imagesInput.value = "";
    if (!files.length) return;

    const remainingSlots = MAX_IMAGES - attachedImages.length;
    if (remainingSlots <= 0) {
      showAlert(
        "error",
        `Maksimum ${MAX_IMAGES} ədəd şəkil əlavə edilə bilər.`,
      );
      return;
    }

    const accepted = files.slice(0, remainingSlots);
    for (const file of accepted) {
      if (!file.type.startsWith("image/")) continue;
      const dataUrl = await readFileAsDataUrl(file);
      attachedImages.push({
        id: `img_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: file.name,
        dataUrl,
      });
    }

    if (files.length > remainingSlots) {
      showAlert(
        "error",
        `Maksimum ${MAX_IMAGES} şəkil seçilə bilər; artıq seçilənlər əlavə edilmədi.`,
      );
    } else {
      alertBox.hidden = true;
    }

    renderImages();
  });

  imagePreviewsGrid.addEventListener("click", (e) => {
    const removeBtn = e.target.closest(".remove-img-btn");
    if (!removeBtn) return;
    const card = removeBtn.closest(".image-preview-card");
    if (!card) return;
    attachedImages = attachedImages.filter(
      (item) => item.id !== card.dataset.imgId,
    );
    renderImages();
  });

  const collectCurrentDocPayload = () => {
    const preparedMaterials = materialRows
      .map((row, idx) => {
        const stockSummary = normalizeStockValue(row.stockText);
        return {
          ss: idx + 1,
          name: row.name.trim(),
          unit: row.unit,
          qty: row.qty.trim(),
          stock: String(parseStockNumeric(stockSummary)),
          stockSummary,
          note: row.note.trim(),
        };
      })
      .filter((item) => item.name || item.qty || item.note);

    return {
      code: reqNumEl.textContent.trim(),
      date: dateInput.value || todayIso,
      requesterName: user.fullname,
      requesterPosition: user.position,
      requesterDepartment: user.department,
      isUrgent: urgentCheckbox.checked,
      executionDays: urgentCheckbox.checked
        ? null
        : Number(executionDaysInput.value) || 7,
      materials: preparedMaterials.length ? preparedMaterials : materialRows,
      comments,
      images: attachedImages,
    };
  };

  exportDocBtn?.addEventListener("click", () => {
    if (typeof DocExporter === "undefined") {
      showAlert(
        "error",
        "js/utils/export-doc.js faylı yüklənməyib. index.html yolunu yoxlayın.",
      );
      return;
    }
    DocExporter.exportToCsv(collectCurrentDocPayload());
  });

  printDocBtn?.addEventListener("click", () => {
    if (typeof DocPrinter === "undefined") {
      showAlert(
        "error",
        "js/utils/print-doc.js faylı yüklənməyib. index.html yolunu yoxlayın.",
      );
      return;
    }
    DocPrinter.printRequisition(collectCurrentDocPayload());
  });

  const resetForm = () => {
    materialRows = [
      {
        uid: `row_${Date.now()}_1`,
        name: "",
        unit: "Ədəd",
        qty: "",
        stockText: "",
        note: "",
      },
    ];
    sortState = { field: null, direction: "asc" };
    searchQuery = "";
    tableSearchInput.value = "";
    renderMaterialTable();
    urgentCheckbox.checked = false;
    syncUrgentState();
    executionDaysInput.value = 7;
    dateInput.value = todayIso;
    comments = [];
    newCommentInput.value = "";
    renderComments();
    attachedImages = [];
    renderImages();
  };

  clearDocBtn.addEventListener("click", () => {
    resetForm();
    alertBox.hidden = true;
  });

  cancelRequestBtn.addEventListener("click", () => {
    resetForm();
    showAlert("error", "Tələbnamə ləğv edildi və forma sıfırlandı.");
  });

  const saveRequest = async (mode) => {
    if (isSubmitting) return;
    alertBox.hidden = true;

    const pendingCommentText = newCommentInput.value.trim();
    const requestComments = [...comments];
    if (pendingCommentText) {
      requestComments.push({
        id: `cmt_${Date.now()}`,
        authorName: user.fullname,
        authorPosition: user.position,
        authorDepartment: user.department,
        createdAtLabel: formatTimestamp(new Date()),
        createdAt: new Date().toISOString(),
        text: pendingCommentText,
      });
    }

    const materials = materialRows
      .map((row, idx) => {
        const stockSummary = normalizeStockValue(row.stockText);
        return {
          ss: idx + 1,
          name: row.name.trim(),
          unit: row.unit,
          qty: row.qty.trim(),
          stock: String(parseStockNumeric(stockSummary)),
          stockSummary,
          note: row.note.trim(),
        };
      })
      .filter((item) => item.name && Number(item.qty) > 0);

    if (materials.length === 0) {
      showAlert(
        "error",
        "Ən azı bir materialın adını və 0-dan böyük miqdarını daxil edin.",
      );
      return;
    }

    if (
      !window.RequestsApi ||
      typeof window.RequestsApi.createRequest !== "function"
    ) {
      showAlert(
        "error",
        "RequestsApi yüklənməyib. js/storage/requests-api.js faylının HTML-də əlavə edildiyini yoxlayın.",
      );
      return;
    }

    const currentItems = AppStore.getRequests();
    const reqNumber = getNextReqNumber(currentItems);
    const isUrgent = urgentCheckbox.checked;
    const executionDays = isUrgent
      ? null
      : Number(executionDaysInput.value) || 7;
    const reqDate = dateInput.value || todayIso;
    const workflowStarted = mode === "send";

    const summaryTitle =
      materials.length === 1
        ? `${materials[0].name} (${materials[0].qty} ${materials[0].unit})`
        : `${materials[0].name} və digər ${materials.length - 1} material`;

    const payload = {
      id: `req_${Date.now()}`,
      code: reqNumber,
      title: summaryTitle,
      category: user.department,
      priority: isUrgent ? "Təcili" : "Normal",
      isUrgent,
      quantity: materials.map((m) => `${m.qty} ${m.unit}`).join(", "),
      budget: 0,
      dueDate: reqDate,
      executionDays,
      description: materials
        .map(
          (m) =>
            `${m.ss}. ${m.name} — ${m.qty} ${m.unit} (Anbar qalığı: ${m.stockSummary})${m.note ? ` · Qeyd: ${m.note}` : ""}`,
        )
        .join("\n"),
      materials,
      comments: requestComments,
      images: [...attachedImages],
      status: workflowStarted ? "Gözləmədə" : "Yaradılıb",
      workflowStarted,
      currentStepIndex: workflowStarted ? 1 : 0,
      createdByName: user.fullname,
      createdByPosition: user.position,
      createdByDepartment: user.department,
      createdByEmail: user.email,
      createdAt: new Date().toISOString(),
    };

    try {
      isSubmitting = true;
      createRequestBtn.disabled = true;

      const createdItem = await window.RequestsApi.createRequest(payload);
      const savedItem = createdItem || payload;

      const updatedItems = [
        savedItem,
        ...currentItems.filter((item) => item.id !== savedItem.id),
      ];
      AppStore.saveRequests(updatedItems);
      reqNumEl.textContent = getNextReqNumber(updatedItems);

      resetForm();
      const actionLabel = workflowStarted ? "göndərildi" : "yaradıldı";
      showAlert(
        "success",
        `№ ${savedItem.code || reqNumber} tələb uğurla bazaya yazıldı və ${actionLabel}.`,
      );
    } catch (err) {
      console.error("Tələb bazaya yazılarkən xəta:", err);
      showAlert(
        "error",
        err?.message || "Tələb SQL bazasına yazılarkən xəta baş verdi.",
      );
    } finally {
      isSubmitting = false;
      createRequestBtn.disabled = false;
    }
  };

  createRequestBtn.addEventListener("click", () => saveRequest("create"));
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    saveRequest("send");
  });

  renderMaterialTable();
  renderComments();
  renderImages();
})();
