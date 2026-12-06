const REQUESTS_STORAGE_KEY = "premium_req_items";

const PAGE_CONFIG = {
  "create-request": {
    title: "Tələb yarat",
    subtitle: "Yeni daxili tələb formunu doldurun və sistemə göndərin",
    html: "pages/create-request.html",
    script: "js/pages/create-request.js",
  },
  "my-requests": {
    title: "Tələblərim",
    subtitle: "Sizin tərəfinizdən yaradılmış tələblər və onların cari statusu",
    html: "pages/my-requests.html",
    script: "js/pages/my-requests.js",
  },
  "all-requests": {
    title: "Bütün tələblər",
    subtitle: "Bütün departamentlər üzrə qeydə alınmış ümumi tələb reyestri",
    html: "pages/all-requests.html",
    script: "js/pages/all-requests.js",
  },
};

const AppStore = {
  getRequests() {
    try {
      const raw = localStorage.getItem(REQUESTS_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  },

  saveRequests(items) {
    localStorage.setItem(REQUESTS_STORAGE_KEY, JSON.stringify(items));
    window.dispatchEvent(new CustomEvent("requests:updated"));
  },
};

document.addEventListener("DOMContentLoaded", () => {
  const currentUser = AuthService.requireAuth();
  if (!currentUser) return;

  // 1. Sidebar yuxarı hissəyə istifadəçi məlumatlarını yazırıq
  document.getElementById("sidebarAvatar").textContent =
    currentUser.initials || AuthService.getInitials(currentUser.fullname);
  document.getElementById("sidebarFullname").textContent = currentUser.fullname;
  document.getElementById("sidebarPosition").textContent = currentUser.position;
  document.getElementById("sidebarDepartment").textContent =
    currentUser.department;

  // 2. Tarix nişanını yeniləyirik
  const dateBadge = document.getElementById("currentDateBadge");
  if (dateBadge) {
    dateBadge.textContent = new Intl.DateTimeFormat("az-AZ", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    }).format(new Date());
  }

  // 3. Menyulardakı sayğacları yeniləyirik
  const updateBadges = () => {
    const all = AppStore.getRequests();
    const mine = all.filter((req) => req.createdByEmail === currentUser.email);
    document.getElementById("myRequestsCount").textContent = mine.length;
    document.getElementById("allRequestsCount").textContent = all.length;
  };
  updateBadges();
  window.addEventListener("requests:updated", updateBadges);

  // 4. Dinamik səhifə yükləyici
  const mainContent = document.getElementById("mainContent");
  const topbarTitle = document.getElementById("topbarTitle");
  const topbarSubtitle = document.getElementById("topbarSubtitle");
  const navItems = document.querySelectorAll(".nav-item[data-page]");
  let activePageScript = null;

  const loadPage = async (pageKey) => {
    const config = PAGE_CONFIG[pageKey] || PAGE_CONFIG["create-request"];

    navItems.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.page === pageKey);
    });

    topbarTitle.textContent = config.title;
    topbarSubtitle.textContent = config.subtitle;

    try {
      const response = await fetch(config.html);
      if (!response.ok) throw new Error("Səhifə tapılmadı");
      const markup = await response.text();
      mainContent.innerHTML = markup;

      // Köhnə səhifə skriptini təmizləyib yenisini yükləyirik
      if (activePageScript) {
        activePageScript.remove();
      }
      const script = document.createElement("script");
      script.src = `${config.script}?v=${Date.now()}`;
      document.body.appendChild(script);
      activePageScript = script;
    } catch (err) {
      mainContent.innerHTML = `
                <div style="padding: 28px; background: #fff; border-radius: 16px; border: 1px solid #e2e8f0;">
                    <h3 style="margin-bottom: 6px;">Bölmə hələ hazırlanır</h3>
                    <p style="color: #64748b;"><code>${config.html}</code> faylı yaradıldıqdan sonra burada görünəcək.</p>
                </div>
            `;
    }
  };

  navItems.forEach((btn) => {
    btn.addEventListener("click", () => {
      loadPage(btn.dataset.page);
      closeMobileSidebar();
    });
  });

  // 5. Mobil sidebar aç/bağla və Çıxış
  const sidebar = document.getElementById("sidebar");
  const backdrop = document.getElementById("sidebarBackdrop");
  const mobileMenuBtn = document.getElementById("mobileMenuBtn");
  const logoutBtn = document.getElementById("logoutBtn");

  const closeMobileSidebar = () => {
    sidebar.classList.remove("open");
    backdrop.classList.remove("visible");
  };

  mobileMenuBtn?.addEventListener("click", () => {
    sidebar.classList.add("open");
    backdrop.classList.add("visible");
  });

  backdrop?.addEventListener("click", closeMobileSidebar);
  logoutBtn?.addEventListener("click", () => AuthService.logout());

  // İlkin açılışda "Tələb yarat" səhifəsini yükləyirik
  loadPage("create-request");
});
