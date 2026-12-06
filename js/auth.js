const AUTH_STORAGE_KEY = "premium_req_current_user";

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

  const showError = (message) => {
    errorBanner.textContent = message;
    errorBanner.hidden = false;
  };

  const clearError = () => {
    errorBanner.textContent = "";
    errorBanner.hidden = true;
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
      fullnameInput.value = "Nurəddin Ədilov";
      positionInput.value = "Anbar müdiri";
      departmentSelect.value = "Anbar və Logistika";
      emailInput.value = "nureddin.edilov@premiummining.az";
      passwordInput.value = "123456";
      clearError();
    });
  }

  loginForm.addEventListener("submit", (event) => {
    event.preventDefault();
    clearError();

    const fullname = fullnameInput.value.trim();
    const position = positionInput.value.trim();
    const department = departmentSelect.value;
    const email = emailInput.value.trim();
    const password = passwordInput.value.trim();

    if (!fullname || !position || !department || !email || !password) {
      showError("Zəhmət olmasa bütün xanaları doldurun.");
      return;
    }

    if (password.length < 4) {
      showError("Şifrə ən azı 4 simvoldan ibarət olmalıdır.");
      return;
    }

    AuthService.setCurrentUser({
      fullname,
      position,
      department,
      email,
      initials: AuthService.getInitials(fullname),
      loginAt: new Date().toISOString(),
    });

    window.location.href = "index.html";
  });
});
