// Fayl: js/app.js
(() => {
  const currentUser =
    window.AuthService &&
    typeof window.AuthService.getCurrentUser === "function"
      ? window.AuthService.getCurrentUser()
      : null;

  if (!currentUser && !window.location.pathname.endsWith("login.html")) {
    window.location.href = "login.html";
    return;
  }

  const mainContent = document.getElementById("mainContent");
  const topbarTitle = document.getElementById("topbarTitle");
  const topbarSubtitle = document.getElementById("topbarSubtitle");
  const currentDateBadge = document.getElementById("currentDateBadge");
  const navItems = [...document.querySelectorAll(".nav-item[data-page]")];

  const sidebar = document.getElementById("sidebar");
  const sidebarBackdrop = document.getElementById("sidebarBackdrop");
  const mobileMenuBtn = document.getElementById("mobileMenuBtn");
  const logoutBtn = document.getElementById("logoutBtn");

  const PAGE_META = {
    "create-request": {
      title: "Tələb yarat",
      subtitle: "Yeni daxili tələb formunu doldurun və göndərin",
      htmlPath: "pages/create-request.html",
    },
    "my-requests": {
      title: "Tələblərim",
      subtitle: "Yaratdığınız tələblərin statusu və təsdiq mərhələləri",
      htmlPath: "pages/my-requests.html",
    },
    "all-requests": {
      title: "Bütün tələblər",
      subtitle: "Sistemdəki bütün tələblər və təsdiq axını",
      htmlPath: "pages/all-requests.html",
    },
    users: {
      title: "İstifadəçilər",
      subtitle: "İstifadəçi yaratma, redaktə, aktiv/passiv status və silmə",
      htmlPath: "pages/users.html",
    },
  };

  if (currentUser) {
    const fullnameEl = document.getElementById("sidebarFullname");
    const positionEl = document.getElementById("sidebarPosition");
    const deptEl = document.getElementById("sidebarDepartment");
    const avatarEl = document.getElementById("sidebarAvatar");

    if (fullnameEl)
      fullnameEl.textContent = currentUser.fullname || "İstifadəçi";
    if (positionEl) positionEl.textContent = currentUser.position || "";
    if (deptEl) deptEl.textContent = currentUser.department || "";
    if (avatarEl && currentUser.fullname) {
      const parts = String(currentUser.fullname).trim().split(/\s+/);
      avatarEl.textContent = parts
        .slice(0, 2)
        .map((p) => p[0] || "")
        .join("")
        .toUpperCase();
    }
  }

  if (currentDateBadge) {
    currentDateBadge.textContent = new Intl.DateTimeFormat("az-AZ", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }).format(new Date());
  }

  const updateBadges = (items = []) => {
    const allCountEl = document.getElementById("allRequestsCount");
    const myCountEl = document.getElementById("myRequestsCount");

    if (allCountEl) {
      allCountEl.textContent = String(items.length);
    }

    if (myCountEl && currentUser) {
      const myEmail = String(currentUser.email || "")
        .trim()
        .toLowerCase();
      const myName = String(currentUser.fullname || "")
        .trim()
        .toLowerCase();
      const mine = items.filter((item) => {
        const itemEmail = String(item.createdByEmail || "")
          .trim()
          .toLowerCase();
        const itemName = String(item.createdByName || "")
          .trim()
          .toLowerCase();
        return (
          (myEmail && itemEmail === myEmail) || (myName && itemName === myName)
        );
      });
      myCountEl.textContent = String(mine.length);
    }
  };

  const refreshCounts = async () => {
    let items =
      window.AppStore && typeof window.AppStore.getRequests === "function"
        ? window.AppStore.getRequests()
        : [];
    updateBadges(items);

    if (
      window.RequestsApi &&
      typeof window.RequestsApi.fetchRequests === "function"
    ) {
      try {
        const apiItems = await window.RequestsApi.fetchRequests();
        items = apiItems;
        if (window.RequestsApi.syncLocalCache) {
          window.RequestsApi.syncLocalCache(items);
        }
        updateBadges(items);
      } catch (_err) {
        // Lokal keş saxlanılır
      }
    }
  };

  const setActiveNav = (pageKey) => {
    navItems.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.page === pageKey);
    });
  };

  const closeSidebar = () => {
    sidebar?.classList.remove("open");
    sidebarBackdrop?.classList.remove("show");
  };

  const runPageInitializer = (pageKey) => {
    if (pageKey === "users" && typeof window.initUsersPage === "function") {
      window.initUsersPage();
    } else if (
      pageKey === "my-requests" &&
      typeof window.initMyRequestsPage === "function"
    ) {
      window.initMyRequestsPage();
    } else if (
      pageKey === "all-requests" &&
      typeof window.initAllRequestsPage === "function"
    ) {
      window.initAllRequestsPage();
    } else if (
      pageKey === "create-request" &&
      typeof window.initCreateRequestPage === "function"
    ) {
      window.initCreateRequestPage();
    }
  };

  const loadPage = async (pageKey) => {
    const meta = PAGE_META[pageKey] || PAGE_META["create-request"];
    if (!mainContent) return;

    setActiveNav(pageKey);
    if (topbarTitle) topbarTitle.textContent = meta.title;
    if (topbarSubtitle) topbarSubtitle.textContent = meta.subtitle;
    closeSidebar();

    try {
      const res = await fetch(meta.htmlPath, { cache: "no-store" });
      if (!res.ok) {
        throw new Error(`Səhifə yüklənmədi (${res.status}): ${meta.htmlPath}`);
      }
      const html = await res.text();
      mainContent.innerHTML = html;
      runPageInitializer(pageKey);
    } catch (err) {
      mainContent.innerHTML = `<div class="doc-alert error">${err.message}</div>`;
    }
  };

  navItems.forEach((btn) => {
    btn.addEventListener("click", () => {
      loadPage(btn.dataset.page);
    });
  });

  mobileMenuBtn?.addEventListener("click", () => {
    sidebar?.classList.toggle("open");
    sidebarBackdrop?.classList.toggle("show");
  });

  sidebarBackdrop?.addEventListener("click", closeSidebar);

  logoutBtn?.addEventListener("click", () => {
    if (window.AuthService && typeof window.AuthService.logout === "function") {
      window.AuthService.logout();
    }
    window.location.href = "login.html";
  });

  refreshCounts();
  loadPage("create-request");
})();
