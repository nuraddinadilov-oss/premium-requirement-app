(() => {
  const API_BASE = (
    window.RequestsApi && typeof window.RequestsApi.getApiBaseUrl === "function"
      ? window.RequestsApi.getApiBaseUrl()
      : "https://premium-requirement-app.onrender.com/api"
  ).replace(/\/api$/, "");

  const USERS_ENDPOINT = `${API_BASE}/api/users`;

  const form = document.getElementById("userForm");
  const editUserId = document.getElementById("editUserId");
  const fullnameInput = document.getElementById("fullnameInput");
  const positionInput = document.getElementById("positionInput");
  const departmentInput = document.getElementById("departmentInput");
  const emailInput = document.getElementById("emailInput");
  const roleKeyInput = document.getElementById("roleKeyInput");
  const statusSelect = document.getElementById("statusSelect");
  const saveUserBtn = document.getElementById("saveUserBtn");
  const cancelEditBtn = document.getElementById("cancelEditBtn");
  const tbody = document.getElementById("usersTbody");
  const alertBox = document.getElementById("userAlert");

  let usersList = [];

  const showAlert = (type, msg) => {
    alertBox.className = `alert ${type === "ok" ? "ok" : "err"}`;
    alertBox.textContent = msg;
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

  const apiCall = async (url = USERS_ENDPOINT, options = {}) => {
    const res = await fetch(url, {
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {}),
      },
      ...options,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.ok === false) {
      throw new Error(data.error || `Xəta: ${res.status}`);
    }
    return data;
  };

  const resetForm = () => {
    editUserId.value = "";
    form.reset();
    statusSelect.value = "true";
    saveUserBtn.textContent = "İstifadəçi Yarat";
    cancelEditBtn.style.display = "none";
  };

  const renderUsers = () => {
    tbody.innerHTML = usersList
      .map(
        (u) => `
        <tr data-id="${escapeHtml(u.id)}">
          <td>${escapeHtml(u.id)}</td>
          <td>${escapeHtml(u.fullname)}</td>
          <td>${escapeHtml(u.position || "-")}</td>
          <td>${escapeHtml(u.department || "-")}</td>
          <td>${escapeHtml(u.email || "-")}</td>
          <td>
            <span class="${u.isActive ? "badge-active" : "badge-passive"}">
              ${u.isActive ? "Aktiv" : "Passiv"}
            </span>
          </td>
          <td>
            <button type="button" class="edit-btn">Edit</button>
            <button type="button" class="toggle-btn ${u.isActive ? "warn" : "success"}">
              ${u.isActive ? "Passiv et" : "Aktiv et"}
            </button>
            <button type="button" class="delete-btn danger">Sil</button>
          </td>
        </tr>
      `,
      )
      .join("");
  };

  const loadUsers = async () => {
    try {
      const data = await apiCall();
      usersList = Array.isArray(data.items) ? data.items : [];
      renderUsers();
    } catch (err) {
      showAlert("err", err.message);
    }
  };

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const payload = {
      fullname: fullnameInput.value.trim(),
      position: positionInput.value.trim(),
      department: departmentInput.value.trim(),
      email: emailInput.value.trim(),
      roleKey: roleKeyInput.value.trim(),
      isActive: statusSelect.value === "true",
    };

    try {
      if (editUserId.value) {
        const res = await apiCall(`${USERS_ENDPOINT}/${editUserId.value}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        usersList = usersList.map((u) => (u.id === res.item.id ? res.item : u));
        showAlert("ok", "İstifadəçi məlumatları bazada yeniləndi.");
      } else {
        const res = await apiCall(USERS_ENDPOINT, {
          method: "POST",
          body: JSON.stringify(payload),
        });
        usersList = [res.item, ...usersList];
        showAlert("ok", "Yeni istifadəçi bazaya əlavə olundu.");
      }
      renderUsers();
      resetForm();
    } catch (err) {
      showAlert("err", err.message);
    }
  });

  cancelEditBtn.addEventListener("click", resetForm);

  tbody.addEventListener("click", async (e) => {
    const tr = e.target.closest("tr[data-id]");
    if (!tr) return;
    const id = Number(tr.dataset.id);
    const userObj = usersList.find((u) => u.id === id);
    if (!userObj) return;

    if (e.target.classList.contains("edit-btn")) {
      editUserId.value = String(userObj.id);
      fullnameInput.value = userObj.fullname || "";
      positionInput.value = userObj.position || "";
      departmentInput.value = userObj.department || "";
      emailInput.value = userObj.email || "";
      roleKeyInput.value = userObj.roleKey || "";
      statusSelect.value = String(Boolean(userObj.isActive));
      saveUserBtn.textContent = "Yadda Saxla";
      cancelEditBtn.style.display = "inline-block";
      return;
    }

    if (e.target.classList.contains("toggle-btn")) {
      try {
        const nextStatus = !userObj.isActive;
        const res = await apiCall(`${USERS_ENDPOINT}/${id}/status`, {
          method: "PATCH",
          body: JSON.stringify({ isActive: nextStatus }),
        });
        usersList = usersList.map((u) => (u.id === id ? res.item : u));
        renderUsers();
        showAlert(
          "ok",
          `Status "${nextStatus ? "Aktiv" : "Passiv"}" olaraq bazada yeniləndi.`,
        );
      } catch (err) {
        showAlert("err", err.message);
      }
      return;
    }

    if (e.target.classList.contains("delete-btn")) {
      if (
        !confirm(
          `"${userObj.fullname}" istifadəçisini bazadan silmək istəyirsiniz?`,
        )
      )
        return;
      try {
        await apiCall(`${USERS_ENDPOINT}/${id}`, { method: "DELETE" });
        usersList = usersList.filter((u) => u.id !== id);
        renderUsers();
        if (Number(editUserId.value) === id) resetForm();
        showAlert("ok", "İstifadəçi bazadan silindi.");
      } catch (err) {
        showAlert("err", err.message);
      }
    }
  });

  loadUsers();
})();
