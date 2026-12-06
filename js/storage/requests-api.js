(() => {
  const getApiBaseUrl = () => {
    if (window.APP_API_BASE_URL) {
      return String(window.APP_API_BASE_URL).replace(/\/+$/, "");
    }
    const saved = localStorage.getItem("PREMIUM_API_URL");
    if (saved) {
      return String(saved).replace(/\/+$/, "");
    }
    const isLocalFile = window.location.protocol === "file:";
    const isLocalHost =
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1";
    if (isLocalFile || (isLocalHost && window.location.port !== "3000")) {
      return "http://localhost:3000/api";
    }
    return "/api";
  };

  async function requestJson(path, options = {}) {
    const baseUrl = getApiBaseUrl();
    const url = `${baseUrl}${path.startsWith("/") ? path : `/${path}`}`;

    const res = await fetch(url, {
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {}),
      },
      ...options,
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.ok === false) {
      throw new Error(data.error || `API xətası: ${res.status}`);
    }
    return data;
  }

  function syncLocalCache(items = []) {
    if (window.AppStore && typeof window.AppStore.saveRequests === "function") {
      window.AppStore.saveRequests(items);
    }
  }

  async function fetchRequests(params = {}) {
    const searchParams = new URLSearchParams();
    if (params.email) searchParams.set("email", params.email);
    if (params.status && params.status !== "ALL") {
      searchParams.set("status", params.status);
    }
    const query = searchParams.toString();
    const data = await requestJson(`/requests${query ? `?${query}` : ""}`);
    const items = Array.isArray(data.items) ? data.items : [];
    return items;
  }

  async function createRequest(payload) {
    const data = await requestJson("/requests", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return data.item;
  }

  async function startRequest(id, actor = {}) {
    const data = await requestJson(
      `/requests/${encodeURIComponent(id)}/start`,
      {
        method: "POST",
        body: JSON.stringify({ actor }),
      },
    );
    return data.item;
  }

  async function approveRequest(id, actor = {}, note = "") {
    const data = await requestJson(
      `/requests/${encodeURIComponent(id)}/approve`,
      {
        method: "POST",
        body: JSON.stringify({ actor, note }),
      },
    );
    return data.item;
  }

  async function returnRequest(id, actor = {}, note = "", targetStepIndex = 0) {
    const data = await requestJson(
      `/requests/${encodeURIComponent(id)}/return`,
      {
        method: "POST",
        body: JSON.stringify({ actor, note, targetStepIndex }),
      },
    );
    return data.item;
  }

  async function rejectRequest(id, actor = {}, note = "") {
    const data = await requestJson(
      `/requests/${encodeURIComponent(id)}/reject`,
      {
        method: "POST",
        body: JSON.stringify({ actor, note }),
      },
    );
    return data.item;
  }

  async function cancelRequest(id, actor = {}, note = "") {
    const data = await requestJson(
      `/requests/${encodeURIComponent(id)}/cancel`,
      {
        method: "POST",
        body: JSON.stringify({ actor, note }),
      },
    );
    return data.item;
  }

  window.RequestsApi = {
    getApiBaseUrl,
    syncLocalCache,
    fetchRequests,
    createRequest,
    startRequest,
    approveRequest,
    returnRequest,
    rejectRequest,
    cancelRequest,
  };
})();
