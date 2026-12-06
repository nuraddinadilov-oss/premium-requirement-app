// Fayl: js/auth.js
const AUTH_STORAGE_KEY = "premium_req_current_user";

const getAuthApiBase = () => {
  if (
    window.RequestsApi &&
    typeof window.RequestsApi.getApiBaseUrl === "function"
  ) {
    return String(window.RequestsApi.getApiBaseUrl()).replace(/\/+$/, "");
  }
  return "https://premium-requirement-app.onrender.com/api";
};

const AuthService = {
  getCurrentUser() {
    try {
      const raw =
        sessionStorage.getItem(AUTH_STORAGE_KEY) ||
        localStorage.getItem(AUTH_STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },

  setCurrentUser(userData, persist = true) {
    const serialized = JSON.stringify(userData);
    sessionStorage.setItem(AUTH_STORAGE_KEY, serialized);
    if (persist) {
      localStorage.setItem(AUTH_STORAGE_KEY, serialized);
    }
  },

  logout() {
    sessionStorage.removeItem(AUTH_STORAGE_KEY);
    localStorage.removeItem(AUTH_STORAGE_KEY);
    window.location.href = "login.html";
  },

  requireAuth() {
    const user = this.getCurrentUser();
    if (!user) {
      window.location.href = "login.html";
      return null;
    }
    return user;
  },

  getInitials(fullname = "") {
    return (
      fullname
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() || "")
        .join("") || "İA"
    );
  },
};

document.addEventListener("DOMContentLoaded", () => {
  const loginForm = document.getElementById("loginForm");
  if (!loginForm) return;

  const fullnameInput = document.getElementById("fullname");
  const positionInput = document.getElementById("position");
  const departmentSelect = document.getElementById("department");
  const emailInput = document.getElementById("email");
  const passwordInput = document.getElementById("password");
  const togglePasswordBtn = document.getElementById("togglePassword");
  const fillDemoBtn = document.getElementById("fillDemoBtn");
  const errorBanner = document.getElementById("loginError");

  let isSubmitting = false;

  const showError = (message) => {
    if (!errorBanner) return;
    errorBanner.textContent = message;
    errorBanner.hidden = false;
  };

  const clearError = () => {
    if (!errorBanner) return;
    errorBanner.textContent = "";
    errorBanner.hidden = true;
  };

  const fetchDbUsers = async () => {
    const baseUrl = getAuthApiBase();
    const res = await fetch(`${baseUrl}/users`, {
      headers: { "Content-Type": "application/json" },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.ok === false) {
      throw new Error(
        data.error || "İstifadəçi bazasına qoşulmaq mümkün olmadı.",
      );
    }
    return Array.isArray(data.items) ? data.items : [];
  };

  const createDbUser = async (payload) => {
    const baseUrl = getAuthApiBase();
    const res = await fetch(`${baseUrl}/users`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.ok === false) {
      throw new Error(data.error || "İstifadəçi bazada yaradıla bilmədi.");
    }
    return data.item;
  };

  if (togglePasswordBtn && passwordInput) {
    togglePasswordBtn.addEventListener("click", () => {
      const isHidden = passwordInput.type === "password";
      passwordInput.type = isHidden ? "text" : "password";
      togglePasswordBtn.textContent = isHidden ? "Gizlət" : "Göstər";
    });
  }

  if (fillDemoBtn) {
    fillDemoBtn.addEventListener("click", () => {
      if (fullnameInput) fullnameInput.value = "Nurəddin Ədilov";
      if (positionInput) positionInput.value = "Anbar müdiri";
      if (departmentSelect) departmentSelect.value = "Anbar və Logistika";
      if (emailInput) emailInput.value = "nuraddin.adilov@premiummining.az";
      if (passwordInput) passwordInput.value = "123456";
      clearError();
    });
  }

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (isSubmitting) return;
    clearError();

    const fullname = fullnameInput ? fullnameInput.value.trim() : "";
    const position = positionInput ? positionInput.value.trim() : "";
    const department = departmentSelect ? departmentSelect.value.trim() : "";
    const email = emailInput ? emailInput.value.trim().toLowerCase() : "";
    const password = passwordInput ? passwordInput.value.trim() : "";

    if (!fullname && !email) {
      showError("Zəhmət olmasa Ad Soyad və ya E-poçt daxil edin.");
      return;
    }

    if (password && password.length < 4) {
      showError("Şifrə ən azı 4 simvoldan ibarət olmalıdır.");
      return;
    }

    const submitBtn = loginForm.querySelector('button[type="submit"]');

    try {
      isSubmitting = true;
      if (submitBtn) submitBtn.disabled = true;

      const dbUsers = await fetchDbUsers();
      const matchedUser = dbUsers.find((u) => {
        const uEmail = String(u.email || "")
          .trim()
          .toLowerCase();
        const uName = String(u.fullname || "")
          .trim()
          .toLowerCase();
        const emailMatch = email && uEmail && uEmail === email;
        const nameMatch = fullname && uName && uName === fullname.toLowerCase();
        return emailMatch || nameMatch;
      });

      if (matchedUser) {
        if (matchedUser.isActive === false) {
          showError(
            "Bu istifadəçi Passiv vəziyyətdədir. Sistemə daxil ola bilməz.",
          );
          return;
        }

        const resolvedFullname = matchedUser.fullname || fullname;
        const resolvedPosition =
          position || matchedUser.position || "İstifadəçi";
        const resolvedDepartment = department || matchedUser.department || "";
        const resolvedEmail = matchedUser.email || email || "";

        AuthService.setCurrentUser({
          id: matchedUser.id,
          fullname: resolvedFullname,
          position: resolvedPosition,
          department: resolvedDepartment,
          email: resolvedEmail,
          roleKey: matchedUser.roleKey || "",
          isActive: matchedUser.isActive !== false,
          initials: AuthService.getInitials(resolvedFullname),
          loginAt: new Date().toISOString(),
        });

        window.location.href = "index.html";
        return;
      }

      if (!fullname) {
        showError(
          "Bu e-poçt bazada tapılmadı. Yeni istifadəçi kimi daxil olmaq üçün Ad Soyad daxil edin.",
        );
        return;
      }

      const createdUser = await createDbUser({
        fullname,
        position: position || "İstifadəçi",
        department,
        email,
        isActive: true,
      });

      AuthService.setCurrentUser({
        id: createdUser?.id,
        fullname: createdUser?.fullname || fullname,
        position: createdUser?.position || position || "İstifadəçi",
        department: createdUser?.department || department,
        email: createdUser?.email || email,
        roleKey: createdUser?.roleKey || "",
        isActive: true,
        initials: AuthService.getInitials(createdUser?.fullname || fullname),
        loginAt: new Date().toISOString(),
      });

      window.location.href = "index.html";
    } catch (err) {
      console.error("Login xətası:", err);
      showError(err?.message || "Giriş zamanı xəta baş verdi.");
    } finally {
      isSubmitting = false;
      if (submitBtn) submitBtn.disabled = false;
    }
  });
});
