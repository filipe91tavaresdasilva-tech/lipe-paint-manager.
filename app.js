(function () {
  "use strict";

  const PAINT_MANUFACTURERS = [
    "PPG",
    "Lazzuril",
    "Wanda",
    "Axalta",
    "Sherwin-Williams",
    "Sikkens",
    "MaxiCar / MaxMeyer"
  ];

  const STORAGE_KEYS = {
    formulas: "lipePaintManager.formulas.v1",
    history: "lipePaintManager.history.v1"
  };

  const state = {
    formulas: loadJson(STORAGE_KEYS.formulas, []),
    history: loadJson(STORAGE_KEYS.history, [])
  };

  const elements = {
    offlineStatus: document.getElementById("offlineStatus"),
    menuButton: document.getElementById("menuButton"),
    sidebar: document.querySelector(".sidebar"),
    pageTitle: document.getElementById("pageTitle"),
    searchForm: document.getElementById("searchForm"),
    searchEmpty: document.getElementById("searchEmpty"),
    searchResults: document.getElementById("searchResults"),
    resultCount: document.getElementById("resultCount"),
    formulaRegistry: document.getElementById("formulaRegistry"),
    formulaForm: document.getElementById("formulaForm"),
    historyList: document.getElementById("historyList"),
    toast: document.getElementById("toast"),
    installButton: document.getElementById("installButton")
  };

  let deferredInstallPrompt = null;
  let toastTimer = null;

  function loadJson(key, fallback) {
    try {
      const value = localStorage.getItem(key);
      return value ? JSON.parse(value) : fallback;
    } catch (error) {
      console.warn("Não foi possível ler dados locais:", error);
      return fallback;
    }
  }

  function saveJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      showToast("Não foi possível salvar no armazenamento local.");
      console.error(error);
      return false;
    }
  }

  function normalize(value) {
    return String(value || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function showToast(message) {
    elements.toast.textContent = message;
    elements.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => elements.toast.classList.remove("show"), 2800);
  }

  function populatePaintManufacturers() {
    const searchSelect = document.getElementById("paintManufacturer");
    const registrationSelect = document.getElementById("registrationPaintManufacturer");
    PAINT_MANUFACTURERS.forEach((manufacturer) => {
      searchSelect.add(new Option(manufacturer, manufacturer));
      registrationSelect.add(new Option(manufacturer, manufacturer));
    });
  }

  function switchView(viewName) {
    document.querySelectorAll(".view").forEach((view) => view.classList.remove("active"));
    document.querySelectorAll(".nav-item").forEach((item) => item.classList.remove("active"));

    const view = document.getElementById(viewName + "View");
    const nav = document.querySelector(`[data-view="${viewName}"]`);
    if (view) view.classList.add("active");
    if (nav) nav.classList.add("active");

    const titles = {
      search: "Pesquisa de cor",
      formulas: "Fórmulas cadastradas",
      history: "Histórico de pesquisas",
      register: "Cadastro de fórmula"
    };
    elements.pageTitle.textContent = titles[viewName] || "LIPE Paint Manager";
    elements.sidebar.classList.remove("open");
    elements.menuButton.setAttribute("aria-expanded", "false");
    window.scrollTo({ top: 0, behavior: "smooth" });

    if (viewName === "formulas") renderRegistry();
    if (viewName === "history") renderHistory();
  }

  function getSearchValues(form) {
    const data = new FormData(form);
    return Object.fromEntries(data.entries());
  }

  function formulaMatches(formula, filters) {
    const checks = [
      ["vehicleManufacturer", "vehicleManufacturer"],
      ["vehicleModel", "vehicleModel"],
      ["vehicleYear", "vehicleYear"],
      ["originalCode", "originalCode"],
      ["colorName", "colorName"],
      ["paintManufacturer", "paintManufacturer"]
    ];

    return checks.every(([field, filterField]) => {
      const filter = normalize(filters[filterField]);
      if (!filter) return true;
      if (field === "vehicleYear" || field === "originalCode") {
        return normalize(formula[field]).includes(filter);
      }
      return normalize(formula[field]).includes(filter);
    });
  }

  function hasSearchCriteria(filters) {
    return Object.values(filters).some((value) => String(value || "").trim());
  }

  function expandedSearch(formulas, filters) {
    const terms = [
      filters.vehicleManufacturer,
      filters.vehicleModel,
      filters.vehicleYear,
      filters.originalCode,
      filters.colorName
    ].map(normalize).filter(Boolean);

    if (!terms.length) return [];
    return formulas.filter((formula) => {
      const haystack = normalize([
        formula.vehicleManufacturer,
        formula.vehicleModel,
        formula.vehicleYear,
        formula.originalCode,
        formula.colorName,
        formula.variant,
        formula.paintManufacturer
      ].join(" "));
      return terms.every((term) => haystack.includes(term));
    });
  }

  function recordSearch(filters) {
    const entry = {
      id: Date.now(),
      date: new Date().toISOString(),
      filters
    };
    state.history.unshift(entry);
    state.history = state.history.slice(0, 100);
    saveJson(STORAGE_KEYS.history, state.history);
  }

  function formatDate(iso) {
    if (!iso) return "";
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "";
    return new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    }).format(date);
  }

  function formulaCard(formula, allowDelete) {
    const statusClass = formula.status === "confirmed" ? "status-confirmed" : "status-experimental";
    const statusLabel = formula.status === "confirmed" ? "Confirmada oficialmente" : "Experimental — não validada";
    return `
      <article class="formula-card">
        <div class="formula-card-header">
          <div>
            <h3>${escapeHtml(formula.colorName)} <span class="formula-meta">— ${escapeHtml(formula.originalCode)}</span></h3>
            <div class="formula-meta">${escapeHtml(formula.vehicleManufacturer)} · ${escapeHtml(formula.vehicleModel)} · ${escapeHtml(formula.vehicleYear)}</div>
          </div>
          <span class="status-badge ${statusClass}">${statusLabel}</span>
        </div>
        <dl class="technical-block">
          <dt>Sistema de tinta</dt>
          <dd>${escapeHtml(formula.paintManufacturer)}</dd>
          <dt>Variante</dt>
          <dd>${escapeHtml(formula.variant || "Não informada")}</dd>
          <dt>Fórmula / pigmentos</dt>
          <dd>${escapeHtml(formula.formula)}</dd>
          <dt>Fonte e validação</dt>
          <dd>${escapeHtml(formula.source)}${formula.sourceDate ? " — " + escapeHtml(formula.sourceDate) : ""}</dd>
          ${formula.notes ? `<dt>Observações</dt><dd>${escapeHtml(formula.notes)}</dd>` : ""}
        </dl>
        ${allowDelete ? `<div class="formula-actions"><button class="text-button" type="button" data-delete="${escapeHtml(formula.id)}">Remover registro local</button></div>` : ""}
      </article>
    `;
  }

  function performSearch(filters) {
    if (!hasSearchCriteria(filters)) {
      showToast("Informe pelo menos um dado para pesquisar.");
      elements.searchEmpty.classList.remove("hidden");
      elements.searchResults.innerHTML = "";
      elements.resultCount.textContent = "0 registros";
      return;
    }

    recordSearch(filters);
    const direct = state.formulas.filter((formula) => formulaMatches(formula, filters));
    const results = direct.length ? direct : expandedSearch(state.formulas, filters);

    elements.searchEmpty.classList.toggle("hidden", results.length > 0);
    if (!results.length) {
      elements.searchEmpty.innerHTML = `
        <span class="empty-icon" aria-hidden="true">⌕</span>
        <h3>Nenhum registro confirmado encontrado</h3>
        <p>A busca ampliada não encontrou dados locais. Não foram gerados códigos, fórmulas ou proporções. Cadastre apenas uma formulação com fonte autorizada.</p>
      `;
    }
    elements.searchResults.innerHTML = results.map((formula) => formulaCard(formula, false)).join("");
    elements.resultCount.textContent = `${results.length} ${results.length === 1 ? "registro" : "registros"}`;
  }

  function renderRegistry() {
    if (!state.formulas.length) {
      elements.formulaRegistry.innerHTML = `
        <div class="empty-state">
          <span class="empty-icon" aria-hidden="true">◇</span>
          <h3>Banco técnico vazio</h3>
          <p>Cadastre fórmulas apenas quando houver origem oficial e validação registrada.</p>
        </div>
      `;
      return;
    }
    elements.formulaRegistry.innerHTML = state.formulas
      .map((formula) => formulaCard(formula, true))
      .join("");
  }

  function renderHistory() {
    if (!state.history.length) {
      elements.historyList.innerHTML = `
        <div class="empty-state">
          <span class="empty-icon" aria-hidden="true">◷</span>
          <h3>Nenhuma pesquisa recente</h3>
          <p>As consultas realizadas neste dispositivo aparecerão aqui.</p>
        </div>
      `;
      return;
    }
    elements.historyList.innerHTML = state.history.map((entry) => {
      const labels = [
        ["Fabricante", entry.filters.vehicleManufacturer],
        ["Modelo", entry.filters.vehicleModel],
        ["Ano", entry.filters.vehicleYear],
        ["Código", entry.filters.originalCode],
        ["Cor", entry.filters.colorName],
        ["Sistema", entry.filters.paintManufacturer]
      ].filter(([, value]) => value);
      const summary = labels.map(([, value]) => value).join(" · ") || "Pesquisa geral";
      return `
        <article class="history-card" tabindex="0" role="button" data-history="${entry.id}">
          <div><strong>${escapeHtml(summary)}</strong><span>${escapeHtml(labels.map(([label, value]) => label + ": " + value).join(" · "))}</span></div>
          <div class="history-date"><span>${escapeHtml(formatDate(entry.date))}</span></div>
        </article>
      `;
    }).join("");
  }

  function applyHistory(entry) {
    const form = elements.searchForm;
    Object.entries(entry.filters).forEach(([key, value]) => {
      if (form.elements[key]) form.elements[key].value = value;
    });
    switchView("search");
    performSearch(entry.filters);
  }

  function registerFormula(form) {
    const data = getSearchValues(form);
    const formula = {
      id: String(Date.now()),
      vehicleManufacturer: data.vehicleManufacturer.trim(),
      vehicleModel: data.vehicleModel.trim(),
      vehicleYear: data.vehicleYear.trim(),
      originalCode: data.originalCode.trim(),
      colorName: data.colorName.trim(),
      paintManufacturer: data.paintManufacturer,
      variant: data.variant.trim(),
      status: data.status,
      source: data.source.trim(),
      sourceDate: data.sourceDate,
      formula: data.formula.trim(),
      notes: data.notes.trim(),
      createdAt: new Date().toISOString()
    };

    state.formulas.unshift(formula);
    if (!saveJson(STORAGE_KEYS.formulas, state.formulas)) {
      state.formulas.shift();
      return;
    }
    form.reset();
    showToast("Fórmula salva somente neste dispositivo.");
    switchView("formulas");
  }

  function deleteFormula(id) {
    const formula = state.formulas.find((item) => item.id === id);
    if (!formula) return;
    if (!window.confirm("Remover este registro local do dispositivo?")) return;
    state.formulas = state.formulas.filter((item) => item.id !== id);
    saveJson(STORAGE_KEYS.formulas, state.formulas);
    renderRegistry();
    showToast("Registro removido.");
  }

  document.querySelectorAll(".nav-item").forEach((item) => {
    item.addEventListener("click", () => switchView(item.dataset.view));
  });
  document.querySelectorAll("[data-go]").forEach((button) => {
    button.addEventListener("click", () => switchView(button.dataset.go));
  });

  elements.menuButton.addEventListener("click", () => {
    const open = elements.sidebar.classList.toggle("open");
    elements.menuButton.setAttribute("aria-expanded", String(open));
  });

  elements.searchForm.addEventListener("submit", (event) => {
    event.preventDefault();
    performSearch(getSearchValues(elements.searchForm));
  });

  elements.formulaForm.addEventListener("submit", (event) => {
    event.preventDefault();
    registerFormula(elements.formulaForm);
  });

  elements.historyList.addEventListener("click", (event) => {
    const card = event.target.closest("[data-history]");
    if (!card) return;
    const entry = state.history.find((item) => String(item.id) === card.dataset.history);
    if (entry) applyHistory(entry);
  });

  elements.historyList.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    const card = event.target.closest("[data-history]");
    if (!card) return;
    event.preventDefault();
    card.click();
  });

  elements.formulaRegistry.addEventListener("click", (event) => {
    const button = event.target.closest("[data-delete]");
    if (button) deleteFormula(button.dataset.delete);
  });

  document.getElementById("clearHistory").addEventListener("click", () => {
    if (!state.history.length) return;
    if (!window.confirm("Limpar todo o histórico deste dispositivo?")) return;
    state.history = [];
    saveJson(STORAGE_KEYS.history, state.history);
    renderHistory();
    showToast("Histórico limpo.");
  });

  function updateNetworkStatus() {
    const online = navigator.onLine;
    elements.offlineStatus.classList.toggle("offline", !online);
    elements.offlineStatus.lastElementChild.textContent = online ? "Conectado" : "Modo offline";
  }

  window.addEventListener("online", updateNetworkStatus);
  window.addEventListener("offline", updateNetworkStatus);

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredInstallPrompt = event;
    elements.installButton.hidden = false;
  });

  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    elements.installButton.hidden = true;
    showToast("LIPE Paint Manager instalado.");
  });

  elements.installButton.addEventListener("click", async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    elements.installButton.hidden = true;
  });

  populatePaintManufacturers();
  updateNetworkStatus();
  renderRegistry();
  renderHistory();

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch((error) => {
        console.warn("Service worker não pôde ser registrado:", error);
      });
    });
  }
})();
