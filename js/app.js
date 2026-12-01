/**
 * OJ SCHOOLS — Main App Controller v2
 * Full-featured bursary management system for 4 school sections:
 * Primary (Creche, KG 1-2, Nur 1-2, Basic 1-6), Junior Secondary, Senior Secondary, Tutorial
 *
 * New in v2:
 * - Multi-item payment receipt recording with live line-item totals
 * - Per-class fee schedule auto-population (SS3, SS1-2, JSS1-3, Basic 1-5, Nur, KG 1 & 2, Creche)
 * - Arrears-first priority allocation preview
 * - Debtors tracking list with filter and export
 * - Audit Trail viewer
 * - School Settings & Config manager with fee reference matrix
 */

const OJSchoolsApp = (() => {
  let currentTab = "dashboard";

  // State for payment modal line items
  let activePaymentItems = [];

  // ── Currency Helpers ────────────────────────────────────────────────────────
  function parseAmount(val) {
    if (typeof val === "number") return val;
    if (!val) return 0;
    const cleaned = String(val).replace(/,/g, "").trim();
    const num = parseFloat(cleaned);
    return isNaN(num) ? 0 : num;
  }

  function formatAmount(val, includeKobo = false) {
    const num = parseAmount(val);
    if (includeKobo || num % 1 !== 0) {
      return num.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    return num.toLocaleString();
  }

  function currency(val) {
    const cfg = typeof OJSchoolsDB !== "undefined" ? OJSchoolsDB.getConfig() : null;
    const sym = cfg ? (cfg.currency || "\u20a6") : "\u20a6";
    return sym + formatAmount(val, true);
  }

  function bindCurrencyInput(inputEl) {
    if (!inputEl) return;
    inputEl.addEventListener("input", () => {
      let val = inputEl.value.replace(/[^0-9.]/g, "");
      const parts = val.split(".");
      if (parts.length > 2) val = parts[0] + "." + parts.slice(1).join("");
      const intPart = parts[0] || "";
      const decPart = parts.length > 1 ? "." + parts[1].slice(0, 2) : "";
      if (intPart) {
        inputEl.value = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",") + decPart;
      } else if (decPart) {
        inputEl.value = "0" + decPart;
      }
    });
  }

  // ── Toast Notifications & DOM Helpers ────────────────────────────────────────
  function _setText(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  }

  function _setVal(id, val) {
    const el = document.getElementById(id);
    if (el) el.value = val;
  }

  function showToast(message, type = "default", duration = 3500) {
    const toast = document.getElementById("toast-notification");
    const text  = document.getElementById("toast-text");
    if (!toast || !text) return;
    text.textContent = message;
    toast.className = "toast show";
    if (type === "success") toast.classList.add("toast-success");
    else if (type === "error") toast.classList.add("toast-error");
    else if (type === "warning") toast.classList.add("toast-warning");
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => toast.classList.remove("show"), duration);
  }

  function showAlert(message, type = "warning", duration = 3500) {
    showToast(message, type, duration);
  }

  function showConfirm(message, onYes, onNo) {
    return showConfirmModal(message, onYes, onNo);
  }

  // ── Mobile Drawer Navigation ─────────────────────────────────────────────────
  function openMobileSidebar() {
    const sidebar = document.getElementById("sidebar");
    const backdrop = document.getElementById("sidebar-backdrop");
    if (sidebar) sidebar.classList.add("open");
    if (backdrop) backdrop.classList.add("active");
    if (document.body) document.body.style.overflow = "hidden";
  }

  function closeMobileSidebar() {
    const sidebar = document.getElementById("sidebar");
    const backdrop = document.getElementById("sidebar-backdrop");
    if (sidebar) sidebar.classList.remove("open");
    if (backdrop) backdrop.classList.remove("active");
    if (document.body) document.body.style.overflow = "";
  }

  function toggleMobileSidebar() {
    const sidebar = document.getElementById("sidebar");
    if (sidebar && sidebar.classList.contains("open")) {
      closeMobileSidebar();
    } else {
      openMobileSidebar();
    }
  }

  // ── Tab Navigation & Scroll Memory Engine ─────────────────────────────────────
  const tabScrollPositions = {};

  function reloadTabContent(tab) {
    if (tab === "dashboard")    loadDashboard();
    else if (tab === "overview")     loadOverview();
    else if (tab === "learners")     loadLearners();
    else if (tab === "class-hub")    loadClassHub();
    else if (tab === "clearance")    loadClearance();
    else if (tab === "payments")     loadPayments();
    else if (tab === "expenses")     loadExpenses();
    else if (tab === "reports")      loadReports();
    else if (tab === "debtors")      loadDebtors();
    else if (tab === "audit-logs")   loadAuditLogs();
    else if (tab === "settings")     loadSettings();
    else if (tab === "salary")       loadSalaryTab();
    else if (tab === "stocks")       loadStocksTab();
    else if (tab === "tutorial")     loadTutorialTab();
  }

  function switchTab(tab, options = {}) {
    const isTabChange = tab !== currentTab;

    // Save previous tab scroll position before switching out
    if (isTabChange && currentTab) {
      tabScrollPositions[currentTab] = window.scrollY || document.documentElement.scrollTop || 0;
    }

    currentTab = tab;
    document.querySelectorAll(".tab-section").forEach(s => s.classList.add("hidden"));
    const section = document.getElementById("view-" + tab);
    if (section) section.classList.remove("hidden");

    document.querySelectorAll("[data-tab]").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.tab === tab);
    });

    const pageTitleMap = {
      dashboard:    "System Dashboard",
      overview:     "P&L Financial Overview",
      learners:     "Learners Register",
      "class-hub":  "Class Hub",
      clearance:    "Examination Clearance",
      payments:     "Payments Ledger",
      expenses:     "Expenses Ledger",
      reports:      "Reports & Exports",
      debtors:      "Debtors Schedule",
      salary:       "Staff Salary & Payroll",
      stocks:       "Stock & Inventory Ledger",
      tutorial:     "Tutorial & Stakeholders Division",
      "audit-logs": "Audit Trail",
      settings:     "School Settings & Fee Tariffs"
    };
    const headerTitle = document.getElementById("page-title");
    if (headerTitle) headerTitle.textContent = pageTitleMap[tab] || "OJ Schools Admin";

    // Bottom dock indicator & More button active state
    const bottomTabs = ["dashboard", "learners", "class-hub", "payments"];
    const moreBtn = document.getElementById("mob-more-btn");
    if (moreBtn) {
      moreBtn.classList.toggle("active", !bottomTabs.includes(tab));
    }

    // Only close mobile sidebar if it's currently open
    const sidebar = document.getElementById("sidebar");
    if (sidebar && sidebar.classList.contains("open")) {
      closeMobileSidebar();
    }

    // Restore or reset scroll position ONLY when switching between different tabs
    if (isTabChange && !options.preserveScroll) {
      const targetY = tabScrollPositions[tab] !== undefined ? tabScrollPositions[tab] : 0;
      window.scrollTo({ top: targetY, behavior: "instant" });
    }

    if (options && options.skipLoad) return;

    // Load content for the active tab
    reloadTabContent(tab);
  }

  function refreshCurrentTab() {
    // Reload data in-place without resetting scroll or altering navigation
    reloadTabContent(currentTab);
  }

  // ── Live Clock ──────────────────────────────────────────────────────────────
  function _startLiveClock() {
    function tick() {
      const el = document.getElementById("live-clock-time");
      if (el) el.textContent = new Date().toLocaleTimeString("en-US", { hour12: true, hour: "2-digit", minute: "2-digit", second: "2-digit" });
    }
    tick();
    setInterval(tick, 1000);
  }

  // ── Class Filter Dropdown Population ─────────────────────────────────────────
  function updateFilterClassOptions(selectId, selectedSection = "") {
    const sel = document.getElementById(selectId);
    if (!sel) return;
    const currentVal = sel.value;
    sel.innerHTML = '<option value="">All Classes</option>';

    if (selectedSection && SCHOOL_SECTIONS[selectedSection]) {
      const sec = SCHOOL_SECTIONS[selectedSection];
      if (sec.classes && sec.classes.length > 0) {
        sec.classes.forEach(cls => {
          const opt = document.createElement("option");
          opt.value = cls;
          opt.textContent = cls;
          sel.appendChild(opt);
        });
      }
    } else {
      for (const [, sec] of Object.entries(SCHOOL_SECTIONS)) {
        if (!sec.classes || sec.classes.length === 0) continue;
        const grp = document.createElement("optgroup");
        grp.label = sec.name;
        sec.classes.forEach(cls => {
          const opt = document.createElement("option");
          opt.value = cls;
          opt.textContent = cls;
          grp.appendChild(opt);
        });
        sel.appendChild(grp);
      }
    }

    if (currentVal && Array.from(sel.options).some(o => o.value === currentVal)) {
      sel.value = currentVal;
    } else {
      sel.value = "";
    }
  }

  // ── Populate Class Dropdowns ─────────────────────────────────────────────────
  function populateClassDropdowns() {
    const dropdowns = document.querySelectorAll("[data-class-select]");
    dropdowns.forEach(sel => {
      const currentVal = sel.value;
      sel.innerHTML = '<option value="">-- Select Class --</option>';
      for (const [, sec] of Object.entries(SCHOOL_SECTIONS)) {
        if (!sec.classes || sec.classes.length === 0) continue;
        const grp = document.createElement("optgroup");
        grp.label = sec.name;
        sec.classes.forEach(cls => {
          const opt = document.createElement("option");
          opt.value = cls;
          opt.textContent = cls;
          grp.appendChild(opt);
        });
        sel.appendChild(grp);
      }
      if (currentVal) sel.value = currentVal;
    });
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // DASHBOARD
  // ─────────────────────────────────────────────────────────────────────────────
  function loadDashboard() {
    const summary = OJSchoolsDB.getFinancialSummary();
    const config  = OJSchoolsDB.getConfig();

    const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };

    set("dash-total-students",      summary.totalStudents.toLocaleString());
    set("dash-total-revenue",       currency(summary.totalRevenue));
    set("dash-total-expenses",      currency(summary.totalExpenses));
    set("dash-net-profit",          currency(summary.netProfit));
    set("dash-total-term-fees",     currency(summary.totalTermFeesPaid));
    set("dash-arrears-recovered",   currency(summary.totalArrearsRecovered));
    set("dash-other-fees",          currency(summary.totalOtherFeesPaid));
    set("dash-outstanding-arrears", currency(summary.totalOutstandingArrears));
    set("dash-unpaid-term-fees",    currency(summary.totalUnpaidTermFees));
    set("dash-total-debtors",       summary.totalDebtorsCount);
    set("dash-session",             `${config.currentSession} — ${config.currentTerm}`);

    const npEl = document.getElementById("dash-net-profit");
    if (npEl) npEl.style.color = summary.netProfit >= 0 ? "var(--oj-emerald-600, #059669)" : "var(--color-danger, #dc2626)";

    renderRecentPayments();
    renderSectionEnrollmentCards();
  }

  function renderRecentPayments() {
    const container = document.getElementById("recent-payments-list");
    if (!container) return;
    const payments = OJSchoolsDB.getPayments().slice(0, 8);

    if (payments.length === 0) {
      container.innerHTML = `<div class="empty-state"><i class="fas fa-receipt"></i><p>No payments recorded yet.</p></div>`;
      return;
    }

    container.innerHTML = payments.map(p => {
      const sec = getSectionByClass(p.studentClass);
      const sectionBadge = sec ? `<span class="badge-pill ${sec.badgeClass}">${sec.name}</span>` : "";
      const amt = currency(p.amount);
      const itemsCount = Array.isArray(p.items) && p.items.length ? `<small style="color:var(--gray-400)">(${p.items.length} item${p.items.length > 1 ? "s" : ""})</small>` : "";
      return `
        <div class="recent-pay-item">
          <div class="rp-icon"><i class="fas fa-money-bill-trend-up"></i></div>
          <div class="rp-info">
            <div class="rp-name">${p.studentName || "—"} <small class="rp-class">${p.studentClass || ""}</small> ${itemsCount}</div>
            <div class="rp-meta">${p.receiptNumber || p.id} &bull; ${p.date || ""} ${sectionBadge}</div>
          </div>
          <div class="rp-amount">${amt}</div>
        </div>
      `;
    }).join("");
  }

  function renderSectionEnrollmentCards() {
    const container = document.getElementById("section-enrollment-cards");
    if (!container) return;
    const sectionColors = {
      primary:  { icon: "fas fa-child",             light: "#d1fae5", dark: "#047857" },
      junior:   { icon: "fas fa-school",            light: "#dbeafe", dark: "#1d4ed8" },
      senior:   { icon: "fas fa-graduation-cap",    light: "#ede9fe", dark: "#6d28d9" },
      tutorial: { icon: "fas fa-book-open-reader",  light: "#ffedd5", dark: "#c2410c" }
    };

    // Only show sections that have enrolled learners or active classes
    const allStudents = OJSchoolsDB.getStudents();
    const activeSectionIds = ["primary", "junior", "senior", "tutorial"].filter(secId => {
      const sec = SCHOOL_SECTIONS[secId];
      if (!sec) return false;
      const count = allStudents.filter(s =>
        (s.section || (getSectionByClass(s.currentClass) ? getSectionByClass(s.currentClass).id : "primary")) === secId
      ).length;
      return count > 0 || (sec.classes && sec.classes.length > 0);
    });

    container.innerHTML = activeSectionIds.map(secId => {
      const sec     = SCHOOL_SECTIONS[secId];
      const style   = sectionColors[secId] || { icon: "fas fa-chalkboard", light: "#e2e8f0", dark: "#334155" };
      const students = allStudents.filter(s =>
        (s.section || (getSectionByClass(s.currentClass) ? getSectionByClass(s.currentClass).id : "primary")) === secId
      );
      const summary = OJSchoolsDB.getFinancialSummary(secId);

      return `
        <div class="section-enroll-card" style="border-top: 4px solid ${sec.color}">
          <div class="sec-card-icon" style="background:${style.light};color:${style.dark}">
            <i class="${style.icon}"></i>
          </div>
          <div class="sec-card-info">
            <div class="sec-card-name">${sec.name}</div>
            <div class="sec-card-students">${students.length} <span>Learner${students.length !== 1 ? "s" : ""}</span></div>
            <div class="sec-card-revenue">Rev: ${currency(summary.totalRevenue)}</div>
          </div>
        </div>
      `;
    }).join("");
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // P&L OVERVIEW
  // ─────────────────────────────────────────────────────────────────────────────
  function loadOverview() {
    const summary = OJSchoolsDB.getFinancialSummary();
    const breakdown = OJSchoolsDB.getSectionBreakdown();

    const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    set("ov-total-revenue",   currency(summary.totalRevenue));
    set("ov-total-expenses",  currency(summary.totalExpenses));
    set("ov-net-profit",      currency(summary.netProfit));
    set("ov-total-debtors",   summary.totalDebtorsCount);
    set("ov-outstanding",     currency(summary.totalOutstandingDebt));

    const npEl = document.getElementById("ov-net-profit");
    if (npEl) npEl.style.color = summary.netProfit >= 0 ? "var(--oj-emerald-600, #059669)" : "var(--color-danger, #dc2626)";

    const container = document.getElementById("ov-sections-container");
    if (!container) return;

    const sectionIcons = {
      primary:  { icon: "fas fa-child",            color: "#059669", light: "#d1fae5" },
      junior:   { icon: "fas fa-school",           color: "#2563eb", light: "#dbeafe" },
      senior:   { icon: "fas fa-graduation-cap",   color: "#7c3aed", light: "#ede9fe" },
      tutorial: { icon: "fas fa-book-open-reader", color: "#ea580c", light: "#ffedd5" }
    };

    container.innerHTML = Object.entries(breakdown.sections).map(([secId, data]) => {
      const style = sectionIcons[secId];
      const net   = data.totalRevenue - data.totalExpenses;
      const netColor = net >= 0 ? "#059669" : "#dc2626";

      return `
        <div class="ov-section-card" style="border-left: 4px solid ${style.color}">
          <div class="ov-section-name">
            <div class="ov-sec-icon" style="background:${style.light};color:${style.color}">
              <i class="${style.icon}"></i>
            </div>
            ${data.name}
            <span class="ov-sec-student-count">${data.totalStudents} Students</span>
          </div>
          <div class="ov-section-stats">
            <div class="ov-stat green">
              <div class="ov-stat-label">Revenue</div>
              <div class="ov-amount">${currency(data.totalRevenue)}</div>
            </div>
            <div class="ov-stat red">
              <div class="ov-stat-label">Expenses</div>
              <div class="ov-amount">${currency(data.totalExpenses)}</div>
            </div>
            <div class="ov-stat blue">
              <div class="ov-stat-label">Net</div>
              <div class="ov-amount" style="color:${netColor}">${currency(net)}</div>
            </div>
            <div class="ov-stat amber">
              <div class="ov-stat-label">Debtors</div>
              <div class="ov-amount" style="color:#b45309">${data.totalDebtorsCount} (${currency(data.totalOutstandingDebt)})</div>
            </div>
          </div>
        </div>
      `;
    }).join("");

    // ── Double-Entry Income & Expenditure Statement ───────────────
    const incExpContainer = document.getElementById("ov-income-expenditure-container");
    if (incExpContainer) {
      const fs = OJSchoolsDB.getFinancialSummary();
      const tuitionRev = fs.totalRevenue || 0;
      const stockRev   = fs.totalStockSalesRevenue || 0;
      const totalIncome = tuitionRev + stockRev;
      const totalExp    = fs.totalExpenses || 0;
      const netSurplus  = totalIncome - totalExp;
      const margin      = totalIncome > 0 ? ((netSurplus / totalIncome) * 100).toFixed(1) : "0.0";
      const surplusColor = netSurplus >= 0 ? "#059669" : "#dc2626";
      const surplusLabel = netSurplus >= 0 ? "Net Operating Surplus" : "Net Operating Deficit";

      incExpContainer.innerHTML = `
        <div style="background:#fff;border:1.5px solid #e2e8f0;border-radius:12px;overflow:hidden;margin-bottom:24px">
          <div style="background:#0a192f;color:#fff;padding:12px 20px;font-weight:800;font-size:13px;letter-spacing:0.5px">
            <i class="fas fa-file-invoice-dollar" style="color:#f59e0b;margin-right:8px"></i>
            OJ Schools College — Statement of Income &amp; Expenditure (All-Time)
          </div>
          <table style="width:100%;border-collapse:collapse;font-size:13px">
            <thead>
              <tr style="background:#f8fafc">
                <th style="padding:10px 20px;text-align:left;color:#334155;font-weight:700;border-bottom:1px solid #e2e8f0">Account</th>
                <th style="padding:10px 20px;text-align:right;color:#334155;font-weight:700;border-bottom:1px solid #e2e8f0">Amount (₦)</th>
              </tr>
            </thead>
            <tbody>
              <tr style="background:#ecfdf5">
                <td style="padding:8px 20px;font-weight:700;color:#065f46" colspan="2">I. OPERATING REVENUE</td>
              </tr>
              <tr>
                <td style="padding:6px 20px 6px 36px;color:#334155">School Fees &amp; Tuition Income</td>
                <td style="padding:6px 20px;text-align:right;color:#059669;font-weight:700">${currency(tuitionRev)}</td>
              </tr>
              <tr>
                <td style="padding:6px 20px 6px 36px;color:#334155">Stock / POS Sales Revenue</td>
                <td style="padding:6px 20px;text-align:right;color:#059669;font-weight:700">${currency(stockRev)}</td>
              </tr>
              <tr style="background:#f1faf5;font-weight:800">
                <td style="padding:10px 20px;color:#065f46;border-top:2px solid #059669">Total Operating Revenue</td>
                <td style="padding:10px 20px;text-align:right;color:#059669;border-top:2px solid #059669">${currency(totalIncome)}</td>
              </tr>
              <tr style="background:#fef2f2">
                <td style="padding:8px 20px;font-weight:700;color:#991b1b" colspan="2">II. OPERATING EXPENDITURE</td>
              </tr>
              <tr>
                <td style="padding:6px 20px 6px 36px;color:#334155">Total Recorded Expenses</td>
                <td style="padding:6px 20px;text-align:right;color:#dc2626;font-weight:700">${currency(totalExp)}</td>
              </tr>
              <tr style="background:#fef2f2;font-weight:800">
                <td style="padding:10px 20px;color:#991b1b;border-top:2px solid #dc2626">Total Operating Expenditure</td>
                <td style="padding:10px 20px;text-align:right;color:#dc2626;border-top:2px solid #dc2626">${currency(totalExp)}</td>
              </tr>
              <tr style="background:#f8fafc">
                <td style="padding:14px 20px;font-weight:900;font-size:14px;color:${surplusColor};border-top:3px solid ${surplusColor}">${surplusLabel}</td>
                <td style="padding:14px 20px;text-align:right;font-weight:900;font-size:16px;color:${surplusColor};border-top:3px solid ${surplusColor}">${currency(netSurplus)}</td>
              </tr>
              <tr>
                <td style="padding:8px 20px;color:#64748b;font-size:12px">Surplus Margin</td>
                <td style="padding:8px 20px;text-align:right;font-weight:700;color:${surplusColor};font-size:12px">${margin}%</td>
              </tr>
            </tbody>
          </table>
        </div>
      `;
    }
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // LEARNERS
  // ─────────────────────────────────────────────────────────────────────────────
  function loadLearners(filterSection, filterClass, searchQuery) {
    const secEl = document.getElementById("filter-section");
    const clsEl = document.getElementById("filter-class");
    const qEl   = document.getElementById("search-student");

    if (filterSection === undefined || filterSection === null) filterSection = secEl ? secEl.value : "";
    if (filterClass === undefined || filterClass === null)     filterClass   = clsEl ? clsEl.value : "";
    if (searchQuery === undefined || searchQuery === null)     searchQuery   = qEl ? qEl.value : "";

    filterSection = (filterSection || "").trim();
    filterClass   = (filterClass || "").trim();
    searchQuery   = (searchQuery || "").trim();

    if (secEl && secEl.value !== filterSection) secEl.value = filterSection;
    if (clsEl && clsEl.value !== filterClass)   clsEl.value = filterClass;
    if (qEl && qEl.value !== searchQuery)       qEl.value = searchQuery;

    let students = OJSchoolsDB.getStudents() || [];

    if (filterSection) {
      students = students.filter(s => {
        const sSec = s.section || (getSectionByClass(s.currentClass) ? getSectionByClass(s.currentClass).id : "primary");
        return sSec === filterSection;
      });
    }
    if (filterClass) {
      const targetCls = filterClass.toLowerCase();
      students = students.filter(s => (s.currentClass || "").trim().toLowerCase() === targetCls);
    }
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      students = students.filter(s =>
        `${s.firstName || ""} ${s.lastName || ""}`.toLowerCase().includes(q) ||
        (s.regNo || "").toLowerCase().includes(q) ||
        (s.currentClass || "").toLowerCase().includes(q)
      );
    }

    const countBadge = document.getElementById("learners-count-badge");
    if (countBadge) {
      const clsText = filterClass ? " (" + filterClass + ")" : (filterSection ? " (" + filterSection.toUpperCase() + ")" : "");
      countBadge.textContent = students.length + " Learner" + (students.length !== 1 ? "s" : "") + clsText;
    }

    const tbody = document.getElementById("learners-tbody");
    if (!tbody) return;

    if (students.length === 0) {
      tbody.innerHTML = `<tr><td colspan="8" class="empty-cell"><i class="fas fa-users-slash" style="margin-right:8px;opacity:.4"></i>No learners found.</td></tr>`;
      return;
    }

// Pre-index student payments for blazing fast O(1) row generation
    const dbData = OJSchoolsDB.get();
    const paysByStu = new Map();
    (dbData.payments || []).forEach(p => {
      if (!p.studentId) return;
      if (!paysByStu.has(p.studentId)) paysByStu.set(p.studentId, []);
      paysByStu.get(p.studentId).push(p);
    });

    tbody.innerHTML = students.map(s => {
      const sec  = getSectionByClass(s.currentClass) || SCHOOL_SECTIONS.primary;
      const pays = paysByStu.get(s.id) || [];
      let totalPaid = 0, arrearsPaid = 0, termFeePaid = 0, otherFeesPaid = 0;
      for (let pi = 0; pi < pays.length; pi++) {
        const p = pays[pi];
        totalPaid     += Number(p.amount)          || 0;
        arrearsPaid   += Number(p.arrearsDeducted) || 0;
        termFeePaid   += Number(p.termFeePaid)     || 0;
        otherFeesPaid += Number(p.otherFeesPaid)   || 0;
      }
      const openingArrears = Number(s.arrears) || 0;
      const termFee        = Number(s.termFee) || 0;
      const arrearsRemaining = Math.max(0, openingArrears - arrearsPaid);
      const termFeeRemaining = Math.max(0, termFee - (termFeePaid + otherFeesPaid));
      const outstanding      = arrearsRemaining + termFeeRemaining;
      const bal = {
        student: s, termFee, openingArrears,
        arrearsPaid, arrearsRemaining,
        termFeePaid, termFeeRemaining,
        otherFeesPaid, totalPaid, totalOutstanding: outstanding,
        isCleared: outstanding <= 0 || s.clearanceStatus === "Cleared"
      };
      const statusBadge = s.status === "Active"
        ? `<span class="badge badge-active">Active</span>`
        : `<span class="badge badge-inactive">${s.status || "Unknown"}</span>`;

      const sectionBadge = `<span class="badge-pill ${sec.badgeClass}">${sec.name}</span>`;

      return `
        <tr>
          <td>
            <div class="student-name-cell">
              <div class="student-avatar">${(s.firstName || "?")[0]}${(s.lastName || "?")[0]}</div>
              <div>
                <div class="student-fullname">${s.firstName || ""} ${s.lastName || ""}</div>
                <div class="student-regno">${s.regNo || ""}</div>
              </div>
            </div>
          </td>
          <td><span class="badge badge-pill" style="cursor:pointer;background:var(--gray-100);color:var(--gray-800);border:1px solid var(--gray-200);transition:all .15s" onclick="OJSchoolsApp.viewClassStudents('${s.currentClass}')" title="Filter learners by ${s.currentClass}">${s.currentClass || "—"}</span></td>
          <td>${sectionBadge}</td>
          <td>${statusBadge}</td>
          <td class="amount-cell">${currency(bal ? bal.termFee : 0)}</td>
          <td class="amount-cell">${currency(bal ? bal.totalPaid : 0)}</td>
          <td class="amount-cell" style="color:${outstanding > 0 ? "#dc2626" : "#059669"};font-weight:700">
            ${outstanding > 0 ? currency(outstanding) : '✓ Cleared'}
          </td>
          <td>
            <button class="btn-icon" title="View Profile" onclick="OJSchoolsApp.openStudentProfile('${s.id}')"><i class="fas fa-eye"></i></button>
            <button class="btn-icon" title="Record Payment" onclick="OJSchoolsApp.openAddPaymentModal('${s.id}')"><i class="fas fa-receipt"></i></button>
            <button class="btn-icon" title="Edit Student" onclick="OJSchoolsApp.openEditStudentModal('${s.id}')"><i class="fas fa-pen"></i></button>
            <button class="btn-icon btn-danger" title="Delete Student" onclick="OJSchoolsApp.deleteStudent('${s.id}')"><i class="fas fa-trash"></i></button>
          </td>
        </tr>
      `;
    }).join("");
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // CLASS HUB
  // ─────────────────────────────────────────────────────────────────────────────
  function loadClassHub() {
    const container = document.getElementById("class-hub-container");
    if (!container) return;

    const students = OJSchoolsDB.getStudents();
    const sections = ["primary", "junior", "senior", "tutorial"];
    const sectionColors = {
      primary:  { color: "#059669", light: "#d1fae5" },
      junior:   { color: "#2563eb", light: "#dbeafe" },
      senior:   { color: "#7c3aed", light: "#ede9fe" },
      tutorial: { color: "#ea580c", light: "#ffedd5" }
    };

    // Only show sections that have classes configured
    const activeSections = sections.filter(secId => {
      const sec = SCHOOL_SECTIONS[secId];
      return sec && sec.classes && sec.classes.length > 0;
    });

    container.innerHTML = activeSections.map(secId => {
      const sec   = SCHOOL_SECTIONS[secId];
      const style = sectionColors[secId];

      const classCards = sec.classes.map(cls => {
        const clsStudents = students.filter(s => s.currentClass === cls);
        const totalPaid   = clsStudents.reduce((acc, s) => {
          const bal = OJSchoolsDB.getStudentBalance(s.id);
          return acc + (bal ? bal.totalPaid : 0);
        }, 0);
        const debtors = clsStudents.filter(s => {
          const bal = OJSchoolsDB.getStudentBalance(s.id);
          return bal && bal.totalOutstanding > 0;
        }).length;

        const defaultTuition = getClassDefaultTuition(cls);

        return `
          <div class="class-card">
            <div class="class-card-header">
              <div class="class-name">${cls}</div>
              <div class="class-badge" style="background:${style.light};color:${style.color}">${clsStudents.length}</div>
            </div>
            <div class="class-card-stats">
              <div class="stat-item"><i class="fas fa-users" style="color:${style.color}"></i> ${clsStudents.length} learner${clsStudents.length !== 1 ? "s" : ""}</div>
              <div class="stat-item"><i class="fas fa-exclamation-circle" style="color:#dc2626"></i> ${debtors} debtor${debtors !== 1 ? "s" : ""}</div>
            </div>
            ${defaultTuition > 0 ? `<div style="font-size:11px;color:var(--gray-400);margin-bottom:6px">Tariff: <strong>${currency(defaultTuition)}</strong>/term</div>` : ""}
            <div class="class-card-revenue">Revenue: <strong>${currency(totalPaid)}</strong></div>
            <div style="display:flex;gap:6px;margin-top:10px">
              <button class="btn-primary btn-sm" style="flex:1;background:${style.color}" onclick="OJSchoolsApp.openClassDetail('${cls}')">
                <i class="fas fa-table"></i> Details
              </button>
              <button class="btn-secondary btn-sm" onclick="OJSchoolsApp.viewClassStudents('${cls}')" title="Open in Learners tab">
                <i class="fas fa-list"></i>
              </button>
            </div>
          </div>
        `;
      }).join("");

      return `
        <div class="section-group">
          <div class="section-header" style="border-left:4px solid ${style.color};padding-left:12px">
            <h3><i class="${sec.icon}" style="color:${style.color}"></i> ${sec.name}</h3>
          </div>
          <div class="class-cards-grid">${classCards}</div>
        </div>
      `;
    }).join("");
  }

  function viewClassStudents(className) {
    if (!className) return;
    const sec = (typeof getSectionByClass === "function") ? getSectionByClass(className) : null;
    const secId = sec ? sec.id : "";

    const filterSection = document.getElementById("filter-section");
    if (filterSection) filterSection.value = secId;

    updateFilterClassOptions("filter-class", secId);

    const filterClassSel = document.getElementById("filter-class");
    if (filterClassSel) filterClassSel.value = className;

    const searchInput = document.getElementById("search-student");
    if (searchInput) searchInput.value = "";

    switchTab("learners", { skipLoad: true });
    loadLearners(secId, className, "");
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // CLEARANCE
  // ─────────────────────────────────────────────────────────────────────────────
  function onClearanceSectionChange() {
    const secVal = document.getElementById("clear-filter-section")?.value || "";
    updateFilterClassOptions("clear-filter-class", secVal);
    loadClearance(secVal);
  }

  function updateClearanceSelectionCount() {
    const count = document.querySelectorAll(".clearance-chk:checked").length;
    _setText("clearance-selected-badge", `${count} selected`);
  }

  function loadClearance(filterSection) {
    const clearEl = document.getElementById("clear-filter-section");
    const clsEl = document.getElementById("clear-filter-class");
    const statusEl = document.getElementById("clear-filter-status");
    const searchEl = document.getElementById("clear-search");

    if (filterSection === undefined || filterSection === null) filterSection = clearEl ? clearEl.value : "";
    filterSection = (filterSection || "").trim();
    if (clearEl && clearEl.value !== filterSection) clearEl.value = filterSection;
    if (clsEl && clsEl.options.length <= 1) updateFilterClassOptions("clear-filter-class", filterSection);

    const filterClass = clsEl ? clsEl.value : "";
    const statusFilter = statusEl ? statusEl.value : "all";
    const searchQ = (searchEl ? searchEl.value : "").trim().toLowerCase();

    let students = OJSchoolsDB.getStudents();

    if (filterSection) {
      students = students.filter(s =>
        (s.section || (getSectionByClass(s.currentClass) ? getSectionByClass(s.currentClass).id : "primary")) === filterSection
      );
    }
    if (filterClass) {
      students = students.filter(s => s.currentClass === filterClass);
    }
    if (searchQ) {
      students = students.filter(s =>
        `${s.firstName} ${s.lastName}`.toLowerCase().includes(searchQ) ||
        (s.regNo || "").toLowerCase().includes(searchQ) ||
        (s.currentClass || "").toLowerCase().includes(searchQ)
      );
    }

    const tbody = document.getElementById("clearance-tbody");
    if (!tbody) return;

    const enriched = students.map(s => {
      const bal = OJSchoolsDB.getStudentBalance(s.id);
      const outstanding = bal ? bal.totalOutstanding : 0;
      const isCleared = s.clearanceStatus === "Cleared" || outstanding <= 0;
      return { s, bal, outstanding, isCleared };
    }).filter(x => {
      if (statusFilter === "cleared") return x.isCleared;
      if (statusFilter === "pending") return !x.isCleared;
      return true;
    });

    if (enriched.length === 0) {
      tbody.innerHTML = `<tr><td colspan="8" class="empty-cell">No learners found.</td></tr>`;
      updateClearanceSelectionCount();
      return;
    }

    tbody.innerHTML = enriched.map(({ s, outstanding, isCleared }) => {
      const sec  = getSectionByClass(s.currentClass) || SCHOOL_SECTIONS.primary;
      return `
        <tr>
          <td style="text-align:center">
            <input type="checkbox" class="clearance-chk" value="${s.id}" data-cleared="${isCleared ? "1" : "0"}" onchange="OJSchoolsApp.updateClearanceSelectionCount()">
          </td>
          <td>
            <div class="student-name-cell">
              <div class="student-avatar">${(s.firstName || "?")[0]}${(s.lastName || "?")[0]}</div>
              <div>
                <div class="student-fullname">${s.firstName || ""} ${s.lastName || ""}</div>
                <div class="student-regno">${s.regNo || ""}</div>
              </div>
            </div>
          </td>
          <td>${s.currentClass || "—"}</td>
          <td><span class="badge-pill ${sec.badgeClass}">${sec.name}</span></td>
          <td class="amount-cell" style="color:${outstanding > 0 ? "#dc2626" : "#059669"};font-weight:700">
            ${outstanding > 0 ? currency(outstanding) : "₦0.00 — Settled"}
          </td>
          <td>
            ${isCleared
              ? `<span class="badge badge-active"><i class="fas fa-check-circle"></i> Cleared</span>`
              : `<span class="badge badge-inactive"><i class="fas fa-clock"></i> Pending</span>`}
          </td>
          <td>
            <button class="btn-primary btn-sm" style="${isCleared ? "background:#dc2626" : "background:#059669"}"
              onclick="OJSchoolsApp.toggleClearance('${s.id}')">
              ${isCleared ? "Revoke" : "Grant Clearance"}
            </button>
          </td>
          <td>
            <button class="btn-secondary btn-sm" onclick="OJSchoolsApp.printClearancePass('${s.id}')" ${!isCleared ? "disabled title='Grant clearance first'" : ""}>
              <i class="fas fa-print"></i> Print Pass
            </button>
          </td>
        </tr>
      `;
    }).join("");
    const masterChk = document.getElementById("clearance-master-chk");
    if (masterChk) masterChk.checked = false;
    updateClearanceSelectionCount();
  }

  function toggleClearance(studentId) {
    const updated = OJSchoolsDB.toggleClearanceStatus(studentId);
    if (updated) {
      showToast(`${updated.firstName} ${updated.lastName} clearance: ${updated.clearanceStatus}`,
        updated.clearanceStatus === "Cleared" ? "success" : "warning");
      loadClearance();
    }
  }

  function printClearancePass(studentId) {
    if (window.OJSchoolsReports && typeof OJSchoolsReports.printClearancePass === "function") {
      OJSchoolsReports.printClearancePass(studentId);
    } else {
      showToast("Reports module not loaded.", "error");
    }
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // PAYMENTS
  // ─────────────────────────────────────────────────────────────────────────────
  function loadPayments(filterSection, filterClass, searchQuery) {
    const secEl = document.getElementById("pay-filter-section");
    const clsEl = document.getElementById("pay-filter-class");
    const qEl   = document.getElementById("pay-search");

    if (filterSection === undefined || filterSection === null) filterSection = secEl ? secEl.value : "";
    if (filterClass === undefined || filterClass === null)     filterClass   = clsEl ? clsEl.value : "";
    if (searchQuery === undefined || searchQuery === null)     searchQuery   = qEl ? qEl.value : "";

    filterSection = (filterSection || "").trim();
    filterClass   = (filterClass || "").trim();
    searchQuery   = (searchQuery || "").trim();

    if (secEl && secEl.value !== filterSection) secEl.value = filterSection;
    if (clsEl && clsEl.value !== filterClass)   clsEl.value = filterClass;
    if (qEl && qEl.value !== searchQuery)       qEl.value = searchQuery;

    let payments = OJSchoolsDB.getPayments() || [];

    if (filterSection) {
      payments = payments.filter(p => {
        const sec = p.section || (getSectionByClass(p.studentClass) ? getSectionByClass(p.studentClass).id : "");
        return sec === filterSection;
      });
    }
    if (filterClass) {
      const targetCls = filterClass.toLowerCase();
      payments = payments.filter(p => (p.studentClass || "").trim().toLowerCase() === targetCls);
    }
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      payments = payments.filter(p =>
        (p.studentName || "").toLowerCase().includes(q) ||
        (p.receiptNumber || "").toLowerCase().includes(q) ||
        (p.studentRegNo || "").toLowerCase().includes(q) ||
        (p.studentClass || "").toLowerCase().includes(q)
      );
    }

    const tbody = document.getElementById("payments-tbody");
    if (!tbody) return;

    if (payments.length === 0) {
      tbody.innerHTML = `<tr><td colspan="8" class="empty-cell"><i class="fas fa-receipt" style="margin-right:8px;opacity:.4"></i>No payment records found.</td></tr>`;
      return;
    }

    tbody.innerHTML = payments.map(p => {
      const sec = p.section ? SCHOOL_SECTIONS[p.section] : getSectionByClass(p.studentClass);
      const sectionBadge = sec ? `<span class="badge-pill ${sec.badgeClass}">${sec.name}</span>` : "";
      const arrearsDeducted = Number(p.arrearsDeducted) || 0;
      const itemsCount = Array.isArray(p.items) && p.items.length ? `<span style="font-size:10px;background:#e2e8f0;padding:2px 6px;border-radius:10px;margin-left:4px">${p.items.length} items</span>` : "";

      return `
        <tr>
          <td><span class="receipt-no">${p.receiptNumber || p.id}</span></td>
          <td>${p.studentName || "—"}<br><small style="color:var(--gray-400)">${p.studentRegNo || ""}</small></td>
          <td>${p.studentClass || "—"}</td>
          <td>${sectionBadge}</td>
          <td>${p.date || "—"}</td>
          <td class="amount-cell"><strong>${currency(p.amount)}</strong> ${itemsCount}
            ${arrearsDeducted > 0 ? `<br><small style="color:#b45309">Arrears: ${currency(arrearsDeducted)}</small>` : ""}
          </td>
          <td>${p.method || "Cash"}</td>
          <td>
            <button class="btn-icon" title="Print Receipt" onclick="OJSchoolsApp.printReceipt('${p.id}')"><i class="fas fa-print"></i></button>
            <button class="btn-icon" title="Edit Payment" onclick="OJSchoolsApp.openEditPaymentModal('${p.id}')"><i class="fas fa-pen"></i></button>
            <button class="btn-icon btn-danger" title="Void Payment" onclick="OJSchoolsApp.deletePayment('${p.id}')"><i class="fas fa-trash"></i></button>
          </td>
        </tr>
      `;
    }).join("");
  }

  function deletePayment(paymentId) {
    if (!confirm("Void this payment record? This action cannot be undone.")) return;
    const ok = OJSchoolsDB.deletePayment(paymentId);
    if (ok) {
      showToast("Payment record voided successfully.", "success");
      loadPayments();
      loadDashboard();
    } else {
      showToast("Payment not found.", "error");
    }
  }

  function printReceipt(paymentId) {
    if (window.OJSchoolsReports && typeof OJSchoolsReports.printReceipt === "function") {
      OJSchoolsReports.printReceipt(paymentId);
    }
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // DEBTORS
  // ─────────────────────────────────────────────────────────────────────────────
  function loadDebtors(filterSection, searchQuery, filterClass) {
    const secEl = document.getElementById("debtors-filter-section");
    const clsEl = document.getElementById("debtors-filter-class");
    const qEl   = document.getElementById("debtors-search");

    if (filterSection === undefined || filterSection === null) filterSection = secEl ? secEl.value : "";
    if (searchQuery === undefined || searchQuery === null)     searchQuery   = qEl ? qEl.value : "";
    if (filterClass === undefined || filterClass === null)     filterClass   = clsEl ? clsEl.value : "";

    filterSection = (filterSection || "").trim();
    filterClass   = (filterClass || "").trim();
    searchQuery   = (searchQuery || "").trim();

    if (secEl && secEl.value !== filterSection) secEl.value = filterSection;
    if (clsEl && clsEl.value !== filterClass)   clsEl.value = filterClass;
    if (qEl && qEl.value !== searchQuery)       qEl.value = searchQuery;

    let debtors = OJSchoolsDB.getDebtors(filterSection || "all");

    if (filterClass) {
      const targetCls = filterClass.toLowerCase();
      debtors = debtors.filter(d => (d.student.currentClass || "").trim().toLowerCase() === targetCls);
    }
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      debtors = debtors.filter(d =>
        `${d.student.firstName} ${d.student.lastName}`.toLowerCase().includes(q) ||
        (d.student.regNo || "").toLowerCase().includes(q) ||
        (d.student.currentClass || "").toLowerCase().includes(q)
      );
    }

    const tbody = document.getElementById("debtors-tbody");
    if (!tbody) return;

    const summary = OJSchoolsDB.getFinancialSummary(filterSection || "all");
    const countEl = document.getElementById("debtors-total-count");
    const totalEl = document.getElementById("debtors-total-sum");
    if (countEl) countEl.textContent = debtors.length;
    if (totalEl) totalEl.textContent = currency(summary.totalOutstandingDebt);

    if (debtors.length === 0) {
      tbody.innerHTML = `<tr><td colspan="9" class="empty-cell" style="color:#059669"><i class="fas fa-circle-check" style="margin-right:8px"></i>No debtors found in this category. Excellent!</td></tr>`;
      return;
    }

    tbody.innerHTML = debtors.map(d => {
      const s = d.student;
      const b = d.balance;
      const sec = getSectionByClass(s.currentClass) || SCHOOL_SECTIONS.primary;

      return `
        <tr>
          <td>
            <div class="student-name-cell">
              <div class="student-avatar" style="background:#fee2e2;color:#dc2626">${(s.firstName || "?")[0]}${(s.lastName || "?")[0]}</div>
              <div>
                <div class="student-fullname">${s.firstName || ""} ${s.lastName || ""}</div>
                <div class="student-regno">${s.regNo || ""} &bull; ${s.parentPhone || "No phone"}</div>
              </div>
            </div>
          </td>
          <td>${s.currentClass || "—"}</td>
          <td><span class="badge-pill ${sec.badgeClass}">${sec.name}</span></td>
          <td class="amount-cell">${currency(b.termFee)}</td>
          <td class="amount-cell" style="color:#b45309">${currency(b.arrearsRemaining)}</td>
          <td class="amount-cell" style="color:#059669">${currency(b.totalPaid)}</td>
          <td class="amount-cell" style="color:#dc2626;font-weight:800">${currency(b.totalOutstanding)}</td>
          <td>
            <button class="btn-primary btn-emerald btn-sm" onclick="OJSchoolsApp.openAddPaymentModal('${s.id}')">
              <i class="fas fa-receipt"></i> Pay
            </button>
            <button class="btn-icon" title="View Profile" onclick="OJSchoolsApp.openStudentProfile('${s.id}')">
              <i class="fas fa-eye"></i>
            </button>
          </td>
          <td>
            <button class="btn-icon" style="background:#fef3c7;color:#92400e" title="Print Demand Notice" onclick="OJSchoolsReports.printReminderNotice('${s.id}')">
              <i class="fas fa-envelope-open-text"></i>
            </button>
          </td>
        </tr>
      `;
    }).join("");
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // AUDIT LOGS
  // ─────────────────────────────────────────────────────────────────────────────
  function loadAuditLogs(searchQuery = "") {
    let logs = OJSchoolsDB.getAuditLogs();

    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      logs = logs.filter(l =>
        (l.action || "").toLowerCase().includes(q) ||
        (l.user || "").toLowerCase().includes(q) ||
        (l.details || "").toLowerCase().includes(q)
      );
    }

    const tbody = document.getElementById("audit-logs-tbody");
    if (!tbody) return;

    if (logs.length === 0) {
      tbody.innerHTML = `<tr><td colspan="4" class="empty-cell">No audit log records found.</td></tr>`;
      return;
    }

    const actionColors = {
      RECORD_PAYMENT: "#059669",
      DELETE_PAYMENT: "#dc2626",
      ENROLL_STUDENT: "#2563eb",
      UPDATE_STUDENT: "#7c3aed",
      DELETE_STUDENT: "#dc2626",
      LOG_EXPENSE:    "#d97706",
      DELETE_EXPENSE: "#dc2626",
      TOGGLE_CLEARANCE: "#059669",
      CONFIG_UPDATE:  "#0a192f"
    };

    tbody.innerHTML = logs.map(l => {
      const color = actionColors[l.action] || "#475569";
      return `
        <tr>
          <td style="font-size:11px;color:var(--gray-500);white-space:nowrap">${l.date || new Date(l.timestamp).toLocaleString("en-GB")}</td>
          <td><strong>${l.user || "System"}</strong></td>
          <td><span style="display:inline-block;padding:2px 8px;border-radius:6px;font-size:10px;font-weight:700;background:#f1f5f9;color:${color}">${l.action}</span></td>
          <td style="font-size:12px;color:var(--gray-700)">${l.details || "—"}</td>
        </tr>
      `;
    }).join("");
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // SETTINGS
  // ─────────────────────────────────────────────────────────────────────────────
  function loadSettings() {
    const config = OJSchoolsDB.getConfig();

    const set = (id, val) => { const el = document.getElementById(id); if (el) el.value = val || ""; };
    set("cfg-school-name",  config.schoolName);
    set("cfg-motto",        config.motto);
    set("cfg-address",      config.address);
    set("cfg-email",        config.contactEmail);
    set("cfg-phone",        config.phone);
    set("cfg-session",      config.currentSession);
    set("cfg-term",         config.currentTerm);
    set("cfg-currency",     config.currency);

    renderFeeScheduleMatrix();
  }

  function saveSettings() {
    const get = id => document.getElementById(id)?.value?.trim() || "";

    const partial = {
      schoolName:     get("cfg-school-name") || "OJ SCHOOLS",
      motto:          get("cfg-motto"),
      address:        get("cfg-address"),
      contactEmail:   get("cfg-email"),
      phone:          get("cfg-phone"),
      currentSession: get("cfg-session") || "2026/2027",
      currentTerm:    get("cfg-term") || "1st Term",
      currency:       get("cfg-currency") || "\u20a6"
    };

    OJSchoolsDB.updateConfig(partial);
    showToast("School settings updated successfully.", "success");
    loadDashboard();
  }

  function renderFeeScheduleMatrix() {
    const container = document.getElementById("settings-fee-matrix");
    if (!container) return;

    const sections = ["primary", "junior", "senior", "tutorial"].filter(secId => {
      const sec = SCHOOL_SECTIONS[secId];
      return sec && sec.classes && sec.classes.length > 0;
    });
    const sectionNames = {
      primary:  "Primary Section (Creche, KG 1 & 2, Nursery 1–5)",
      junior:   "Junior Secondary (JSS 1–3)",
      senior:   "Senior Secondary (SSS 1–3)"
    };

    let html = "";
    sections.forEach(secId => {
      const sec = SCHOOL_SECTIONS[secId];
      html += `
        <div style="margin-bottom:20px">
          <h4 style="font-size:14px;font-weight:800;color:${sec.color};margin-bottom:8px">
            <i class="${sec.icon}"></i> ${sectionNames[secId] || sec.name}
          </h4>
          <div class="table-wrap">
            <table style="font-size:12px">
              <thead>
                <tr>
                  <th>Class</th>
                  <th style="text-align:right">Tuition</th>
                  <th style="text-align:right">Uniform</th>
                  <th style="text-align:right">Sportwear</th>
                  <th style="text-align:right">Report Card</th>
                  <th style="text-align:right">CA</th>
                  <th style="text-align:right">CBT / Exams</th>
                  <th style="text-align:right">Exam Registration</th>
                </tr>
              </thead>
              <tbody>
      `;

      sec.classes.forEach(cls => {
        const sch = CLASS_FEE_SCHEDULES[cls] || {};
        const examReg = sch.waec_registration
          ? `WAEC: ₦${formatAmount(sch.waec_registration)}<br>JAMB: ₦${formatAmount(sch.jamb_registration || 0)}`
          : sch.bece_registration
          ? `BECE: ₦${formatAmount(sch.bece_registration)}`
          : "—";

        html += `
          <tr>
            <td><strong>${cls}</strong></td>
            <td style="text-align:right;font-weight:700;color:#059669">${sch.tuition ? currency(sch.tuition) : "—"}</td>
            <td style="text-align:right">${sch.uniform ? currency(sch.uniform) : "—"}</td>
            <td style="text-align:right">${sch.sport_wear ? currency(sch.sport_wear) : "—"}</td>
            <td style="text-align:right">${sch.report_card ? currency(sch.report_card) : "—"}</td>
            <td style="text-align:right">${sch.continuous_assessment ? currency(sch.continuous_assessment) : "—"}</td>
            <td style="text-align:right">${sch.cbt_exams ? currency(sch.cbt_exams) : "—"}</td>
            <td style="text-align:right;font-size:11px">${examReg}</td>
          </tr>
        `;
      });

      html += `
              </tbody>
            </table>
          </div>
        </div>
      `;
    });

    container.innerHTML = html;
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // EXPENSES
  // ─────────────────────────────────────────────────────────────────────────────
  function loadExpenses(filterAccount = "", filterPeriod = "") {
    let expenses = OJSchoolsDB.getExpenses();

    if (filterAccount) expenses = expenses.filter(e => e.account === filterAccount);
    if (filterPeriod)  expenses = expenses.filter(e => e.period  === filterPeriod);

    const tbody = document.getElementById("expenses-tbody");
    if (!tbody) return;

    if (expenses.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" class="empty-cell"><i class="fas fa-file-invoice-dollar" style="margin-right:8px;opacity:.4"></i>No expenses recorded.</td></tr>`;
      return;
    }

    const periodColors = {
      daily:    "#dbeafe", monthly: "#fef3c7", weekly: "#dcfce7",
      termly:   "#ede9fe", session: "#fee2e2", one_time: "#f1f5f9"
    };

    tbody.innerHTML = expenses.map(e => {
      const acc  = EXPENSE_ACCOUNTS.find(a => a.id === e.account);
      const pCol = periodColors[e.period] || "#f1f5f9";

      return `
        <tr>
          <td>${e.date || "—"}</td>
          <td><strong>${e.title || "—"}</strong>${e.notes ? `<br><small style="color:var(--gray-400)">${e.notes}</small>` : ""}</td>
          <td>${acc ? `<span style="color:${acc.color}"><i class="${acc.icon}"></i> ${acc.name}</span>` : e.account}</td>
          <td><span style="background:${pCol};padding:3px 10px;border-radius:20px;font-size:11px;font-weight:700">${(e.period || "").replace("_", " ").toUpperCase()}</span></td>
          <td class="amount-cell"><strong>${currency(e.amount)}</strong></td>
          <td>${e.method || "Cash"}</td>
          <td>
            <button class="btn-icon" title="Edit Expense" onclick="OJSchoolsApp.openEditExpenseModal('${e.id}')"><i class="fas fa-pen"></i></button>
            <button class="btn-icon btn-danger" title="Delete Expense" onclick="OJSchoolsApp.deleteExpense('${e.id}')"><i class="fas fa-trash"></i></button>
          </td>
        </tr>
      `;
    }).join("");
  }

  function deleteExpense(expenseId) {
    if (!confirm("Delete this expense record? This cannot be undone.")) return;
    const ok = OJSchoolsDB.deleteExpense(expenseId);
    if (ok) {
      showToast("Expense deleted.", "success");
      loadExpenses();
      loadDashboard();
    } else {
      showToast("Expense not found.", "error");
    }
  }

  function loadReports() {
    const sections = Object.values(SCHOOL_SECTIONS || {});
    const feeCats = OJSchoolsDB.getFeeCategories ? OJSchoolsDB.getFeeCategories() : [];
    const fillSec = (id) => {
      const el = document.getElementById(id);
      if (!el) return;
      const cur = el.value || "All";
      el.innerHTML = `<option value="All">All Sections</option>` + sections.map(s => `<option value="${s.id}" ${s.id === cur ? "selected" : ""}>${s.name}</option>`).join("");
    };
    const fillCls = (id, secId = "All") => {
      const el = document.getElementById(id);
      if (!el) return;
      const classes = OJSchoolsDB.getClasses ? OJSchoolsDB.getClasses(secId === "All" ? null : secId) : [];
      const cur = el.value || "All";
      el.innerHTML = `<option value="All">All Classes</option>` + classes.map(c => `<option value="${c.name}" ${c.name === cur ? "selected" : ""}>${c.name}</option>`).join("");
    };
    const fillCat = (id) => {
      const el = document.getElementById(id);
      if (!el) return;
      const cur = el.value || "All";
      el.innerHTML = `<option value="All">All Categories</option>` + feeCats.map(c => `<option value="${c.id}" ${c.id === cur ? "selected" : ""}>${c.name}</option>`).join("");
    };
    ["report-section-filter", "cat-report-section", "cls-report-section", "fn-section-filter"].forEach(fillSec);
    fillCls("report-class-filter", document.getElementById("report-section-filter")?.value || "All");
    fillCls("cat-report-class", document.getElementById("cat-report-section")?.value || "All");
    fillCls("cls-report-class", document.getElementById("cls-report-section")?.value || "All");
    fillCls("fn-class-filter", document.getElementById("fn-section-filter")?.value || "All");
    fillCat("report-category-filter");
    fillCat("cat-report-category");

    const cfg = OJSchoolsDB.getConfig ? OJSchoolsDB.getConfig() : {};
    if (document.getElementById("fn-bank-name") && !document.getElementById("fn-bank-name").value) {
      document.getElementById("fn-bank-name").value = cfg.bankName || "Zenith Bank Plc";
    }
    if (document.getElementById("fn-bank-acct-name") && !document.getElementById("fn-bank-acct-name").value) {
      document.getElementById("fn-bank-acct-name").value = cfg.accountName || cfg.schoolName || "OJ SCHOOLS";
    }
    if (document.getElementById("fn-bank-acct-no") && !document.getElementById("fn-bank-acct-no").value) {
      document.getElementById("fn-bank-acct-no").value = cfg.accountNumber || "";
    }
    _populateFeeNoticeStudentSelect();
    renderFeeNoticeRoster();
    updateAdditionalFeesSummary();
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // MODALS — ENROLL STUDENT
  // ─────────────────────────────────────────────────────────────────────────────
  function openEnrollModal(studentId = null) {
    const form   = document.getElementById("enroll-form");
    const title  = document.getElementById("enroll-modal-title");
    const editId = document.getElementById("enroll-edit-id");

    if (form) form.reset();
    if (editId) editId.value = "";

    populateClassDropdowns();

    const helperEl = document.getElementById("enroll-fee-helper");
    if (helperEl) helperEl.textContent = "";

    if (studentId) {
      const stu = OJSchoolsDB.getStudentById(studentId);
      if (!stu) return;
      if (title) title.textContent = "Edit Learner Record";
      if (editId) editId.value = stu.id;

      const fields = {
        "enroll-firstname":   stu.firstName,
        "enroll-lastname":    stu.lastName,
        "enroll-regno":       stu.regNo,
        "enroll-gender":      stu.gender,
        "enroll-dob":         stu.dob,
        "enroll-class":       stu.currentClass,
        "enroll-status":      stu.status || "Active",
        "enroll-term-fee":    formatAmount(stu.termFee),
        "enroll-arrears":     formatAmount(stu.arrears),
        "enroll-parent-name": stu.parentName,
        "enroll-parent-phone":stu.parentPhone,
        "enroll-parent-email":stu.parentEmail,
        "enroll-address":     stu.address
      };
      for (const [id, val] of Object.entries(fields)) {
        const el = document.getElementById(id);
        if (el && val !== undefined && val !== null) el.value = val;
      }
    } else {
      if (title) title.textContent = "Enroll New Learner";
      const regEl = document.getElementById("enroll-regno");
      if (regEl) regEl.value = "OJS-" + Date.now().toString().slice(-6);
    }

    openModal("modal-enroll");
  }

  function onEnrollClassChange() {
    const clsSelect = document.getElementById("enroll-class");
    const feeInput  = document.getElementById("enroll-term-fee");
    const helper    = document.getElementById("enroll-fee-helper");
    if (!clsSelect || !feeInput) return;

    const cls = clsSelect.value;
    if (!cls) {
      if (helper) helper.textContent = "";
      return;
    }

    const defaultTuition = getClassDefaultTuition(cls);
    if (defaultTuition > 0 && !feeInput.value) {
      feeInput.value = formatAmount(defaultTuition);
    }
    if (helper) {
      helper.textContent = defaultTuition > 0
        ? `💡 Suggested termly tuition for ${cls}: ${currency(defaultTuition)}`
        : "";
    }
  }

  function saveEnrollment(e) {
    if (e && typeof e.preventDefault === "function") e.preventDefault();
    const editId = document.getElementById("enroll-edit-id")?.value;
    const get    = id => document.getElementById(id)?.value?.trim() || "";

    const firstName = get("enroll-firstname");
    const lastName  = get("enroll-lastname");
    const regNo     = get("enroll-regno");
    const cls       = get("enroll-class");

    if (!firstName || !lastName || !regNo || !cls) {
      showToast("Please fill in all required fields (Name, Reg No, Class).", "error");
      return;
    }

    const termFee = parseAmount(get("enroll-term-fee"));
    const arrears = parseAmount(get("enroll-arrears"));
    const section = (getSectionByClass(cls) || SCHOOL_SECTIONS.primary).id;

    const studentData = {
      id:          editId || undefined,
      firstName, lastName, regNo,
      gender:      get("enroll-gender"),
      dob:         get("enroll-dob"),
      currentClass: cls,
      section,
      status:      get("enroll-status") || "Active",
      termFee,
      arrears,
      parentName:  get("enroll-parent-name"),
      parentPhone: get("enroll-parent-phone"),
      parentEmail: get("enroll-parent-email"),
      address:     get("enroll-address"),
      enrolledDate: get("enroll-enrolled-date") || new Date().toISOString().split("T")[0]
    };

    try {
      OJSchoolsDB.saveStudent(studentData);
      closeModal("modal-enroll");
      showToast(`${firstName} ${lastName} ${editId ? "updated" : "enrolled"} successfully.`, "success");
      loadLearners();
      loadDashboard();
    } catch (err) {
      showToast(err.message || "Failed to save learner.", "error");
    }
  }

  function deleteStudent(studentId) {
    const stu = OJSchoolsDB.getStudentById(studentId);
    if (!stu) return;
    if (!confirm(`Delete ${stu.firstName} ${stu.lastName} and all associated payment records? This cannot be undone.`)) return;
    OJSchoolsDB.deleteStudent(studentId);
    showToast("Learner deleted.", "success");
    loadLearners();
    loadDashboard();
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // MODALS — MULTI-ITEM PAYMENT
  // ─────────────────────────────────────────────────────────────────────────────
  function openAddPaymentModal(studentId = null) {
    const form = document.getElementById("payment-form");
    if (form) form.reset();

    activePaymentItems = [];

    const stuSelect = document.getElementById("pay-student");
    if (stuSelect) {
      const students = OJSchoolsDB.getStudents().filter(s => s.status === "Active" || !s.status);
      stuSelect.innerHTML = '<option value="">-- Select Student --</option>' +
        students.map(s => {
          const bal = OJSchoolsDB.getStudentBalance(s.id);
          const outstanding = bal ? bal.totalOutstanding : 0;
          return `<option value="${s.id}" data-class="${s.currentClass}" data-outstanding="${outstanding}">
            ${s.firstName} ${s.lastName} — ${s.currentClass} ${outstanding > 0 ? "⚠️ (" + currency(outstanding) + ")" : "✓"}
          </option>`;
        }).join("");

      if (studentId) {
        stuSelect.value = studentId;
      }
    }

    const dateEl = document.getElementById("pay-date");
    if (dateEl) dateEl.value = new Date().toISOString().split("T")[0];

    onPaymentStudentChange();
    openModal("modal-payment");
  }

  function onPaymentStudentChange() {
    const stuSelect = document.getElementById("pay-student");
    const stuId     = stuSelect?.value;
    const infoEl    = document.getElementById("pay-outstanding-info");
    const quickBtn  = document.getElementById("pay-load-defaults-btn");

    if (!stuId) {
      if (infoEl) {
        infoEl.innerHTML = `Please select a student to see outstanding balance and class fee schedules.`;
        infoEl.style.background = "var(--gray-50)";
        infoEl.style.color = "var(--gray-500)";
      }
      activePaymentItems = [];
      renderPaymentItemsTable();
      return;
    }

    const student = OJSchoolsDB.getStudentById(stuId);
    const bal     = OJSchoolsDB.getStudentBalance(stuId);
    if (!student || !bal) return;

    const outstanding = bal.totalOutstanding;
    if (infoEl) {
      infoEl.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px">
          <div>
            <strong>${student.firstName} ${student.lastName}</strong> &bull; ${student.currentClass}
            <br>
            <span style="font-size:11px">Opening Arrears Remaining: <strong>${currency(bal.arrearsRemaining)}</strong> | Term Fee Remaining: <strong>${currency(bal.termFeeRemaining)}</strong></span>
          </div>
          <div style="font-size:14px;font-weight:900;color:${outstanding > 0 ? "#dc2626" : "#059669"}">
            ${outstanding > 0 ? "Total Due: " + currency(outstanding) : "✓ All Fees Cleared"}
          </div>
        </div>
      `;
      infoEl.style.background = outstanding > 0 ? "#fff3cd" : "#d1fae5";
      infoEl.style.color = outstanding > 0 ? "#92400e" : "#047857";
    }

    // Auto load default fees for this class if items empty
    if (activePaymentItems.length === 0) {
      loadClassDefaultItems(student.currentClass);
    } else {
      renderPaymentItemsTable();
    }
  }

  function loadClassDefaultItems(className) {
    const feeItems = getClassFeeItems(className);
    if (feeItems && feeItems.length > 0) {
      activePaymentItems = feeItems.map(f => ({
        id:          f.id,
        category:    f.id,
        name:        f.name,
        description: "",
        amount:      f.defaultAmount
      }));
    } else {
      // Fallback single item
      activePaymentItems = [
        { id: "tuition", category: "tuition", name: "Tuition / School Fees", description: "", amount: 0 }
      ];
    }
    renderPaymentItemsTable();
  }

  function addPaymentItemRow() {
    activePaymentItems.push({
      id:          "tuition",
      category:    "tuition",
      name:        "Tuition / School Fees (Termly)",
      description: "",
      amount:      0
    });
    renderPaymentItemsTable();
  }

  function removePaymentItemRow(index) {
    activePaymentItems.splice(index, 1);
    renderPaymentItemsTable();
  }

  function updatePaymentItemField(index, field, value) {
    if (!activePaymentItems[index]) return;
    if (field === "category") {
      activePaymentItems[index].category = value;
      activePaymentItems[index].id       = value;
      const cat = FEE_CATEGORIES.find(c => c.id === value);
      activePaymentItems[index].name     = cat ? cat.name : value;
    } else if (field === "amount") {
      activePaymentItems[index].amount   = parseAmount(value);
    } else {
      activePaymentItems[index][field]   = value;
    }
    recalculatePaymentSummary();
  }

  function renderPaymentItemsTable() {
    const tbody = document.getElementById("pay-items-tbody");
    if (!tbody) return;

    if (activePaymentItems.length === 0) {
      tbody.innerHTML = `<tr><td colspan="4" style="text-align:center;padding:16px;color:var(--gray-400)">No fee items added yet. Click "+ Add Line Item" or "Load Class Tariff" above.</td></tr>`;
      recalculatePaymentSummary();
      return;
    }

    tbody.innerHTML = activePaymentItems.map((item, idx) => {
      const catOptions = FEE_CATEGORIES.map(c =>
        `<option value="${c.id}" ${c.id === (item.category || item.id) ? "selected" : ""}>${c.name}</option>`
      ).join("");

      return `
        <tr>
          <td style="width:40%">
            <select class="form-control" style="width:100%;font-size:12px;padding:6px 8px"
              onchange="OJSchoolsApp.updatePaymentItemField(${idx}, 'category', this.value)">
              ${catOptions}
            </select>
          </td>
          <td style="width:30%">
            <input type="text" class="form-control" style="width:100%;font-size:12px;padding:6px 8px"
              placeholder="e.g. 1st installment" value="${item.description || ""}"
              oninput="OJSchoolsApp.updatePaymentItemField(${idx}, 'description', this.value)">
          </td>
          <td style="width:25%">
            <input type="text" class="form-control pay-item-amount" style="width:100%;font-size:12px;padding:6px 8px;text-align:right;font-weight:700"
              value="${formatAmount(item.amount)}"
              onfocus="this.select()"
              oninput="OJSchoolsApp.onItemAmountInput(this, ${idx})">
          </td>
          <td style="width:5%;text-align:center">
            <button type="button" class="btn-icon btn-danger btn-sm" onclick="OJSchoolsApp.removePaymentItemRow(${idx})" title="Remove item">
              <i class="fas fa-trash"></i>
            </button>
          </td>
        </tr>
      `;
    }).join("");

    recalculatePaymentSummary();
  }

  function onItemAmountInput(inputEl, index) {
    let val = inputEl.value.replace(/[^0-9.]/g, "");
    const num = parseAmount(val);
    updatePaymentItemField(index, "amount", num);
  }

  function recalculatePaymentSummary() {
    const totalAmount = activePaymentItems.reduce((acc, it) => acc + (Number(it.amount) || 0), 0);

    const stuSelect = document.getElementById("pay-student");
    const stuId     = stuSelect?.value;
    const bal       = stuId ? OJSchoolsDB.getStudentBalance(stuId) : null;
    const arrearsRem = bal ? bal.arrearsRemaining : 0;

    let arrearsDeducted = 0;
    if (arrearsRem > 0) {
      arrearsDeducted = Math.min(totalAmount, arrearsRem);
    }
    const currentFeesApplied = totalAmount - arrearsDeducted;

    const totalEl   = document.getElementById("pay-summary-total");
    const arrEl     = document.getElementById("pay-summary-arrears");
    const currEl    = document.getElementById("pay-summary-current");

    if (totalEl) totalEl.textContent = currency(totalAmount);
    if (arrEl)   arrEl.textContent   = currency(arrearsDeducted);
    if (currEl)  currEl.textContent  = currency(currentFeesApplied);
  }

  function savePayment() {
    const studentId = document.getElementById("pay-student")?.value;
    const method    = document.getElementById("pay-method")?.value || "Cash";
    const date      = document.getElementById("pay-date")?.value || new Date().toISOString().split("T")[0];
    const recordedBy= document.getElementById("pay-recorded-by")?.value?.trim() || "Bursar";
    const notes     = document.getElementById("pay-notes")?.value?.trim() || "";

    if (!studentId) { showToast("Please select a student.", "error"); return; }

    const validItems = activePaymentItems.filter(it => (Number(it.amount) || 0) > 0);
    const totalAmount = validItems.reduce((acc, it) => acc + (Number(it.amount) || 0), 0);

    if (totalAmount <= 0) {
      showToast("Total payment amount must be greater than zero. Enter item amounts.", "error");
      return;
    }

    try {
      const paymentData = {
        studentId,
        amount: totalAmount,
        method,
        date,
        recordedBy,
        notes,
        items: validItems,
        category: validItems.length === 1 ? validItems[0].category : "multi_item",
        description: validItems.length === 1 ? validItems[0].name : `${validItems.length} fee items bundle`
      };

      const saved = OJSchoolsDB.savePayment(paymentData);
      closeModal("modal-payment");

      // Refresh visible tab and dashboard immediately without waiting on cloud sync
      refreshCurrentTab();
      if (currentTab !== "dashboard") loadDashboard();
      if (currentTab !== "payments") loadPayments();

      showToast(`Payment of ${currency(totalAmount)} recorded! Receipt: ${saved.receiptNumber}`, "success", 5000);

      // Offer to print receipt immediately (non-blocking in-app confirm dialog)
      setTimeout(() => {
        showConfirmModal(
          `<strong>Payment Recorded!</strong><br>Receipt No: <span style="font-family:monospace;font-weight:800">${saved.receiptNumber}</span><br><br>Would you like to print or view the receipt now?`,
          () => printReceipt(saved.id)
        );
      }, 120);

    } catch (err) {
      showToast(err.message || "Failed to record payment.", "error");
    }
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // MODALS — EXPENSE (Single or Multi-Item)
  // ─────────────────────────────────────────────────────────────────────────────
  function addExpenseItemRow(defaults = {}) {
    const container = document.getElementById("expense-items-container");
    if (!container) return;
    const row = document.createElement("div");
    row.className = "expense-item-row";
    row.style.cssText = "display:grid;grid-template-columns:2fr 1.2fr 1.2fr 1fr auto;gap:8px;align-items:center;background:#fff;padding:8px;border:1px solid #e2e8f0;border-radius:8px";
    row.innerHTML = `
      <input type="text" class="form-control exp-row-title" placeholder="Item title (e.g. Generator Diesel)" value="${(defaults.title || "").replace(/"/g, "&quot;")}" required>
      <select class="form-control exp-row-cat">
        <option value="Utilities">Utilities</option><option value="Staff Payroll">Staff Payroll</option>
        <option value="Welfare">Welfare</option><option value="Maintenance">Maintenance</option>
        <option value="Security">Security</option><option value="Administration">Administration</option>
        <option value="Transport">Transport</option><option value="Infrastructure">Infrastructure</option>
        <option value="Laboratory">Laboratory</option><option value="Examination">Examination</option>
        <option value="Others">Others</option>
      </select>
      <select class="form-control exp-row-account">
        <option value="general">General / Central</option>
        <option value="primary">Primary Section</option>
        <option value="junior">Junior Secondary</option>
        <option value="senior">Senior Secondary</option>
        <option value="tutorial">Tutorial Section</option>
      </select>
      <input type="text" inputmode="decimal" class="form-control exp-row-amount" placeholder="₦ Amount" value="${defaults.amount || ""}" oninput="OJSchoolsApp.updateExpenseItemsTotal()" required>
      <button type="button" class="btn-icon btn-danger" onclick="OJSchoolsApp.removeExpenseItemRow(this)" title="Remove row"><i class="fas fa-trash"></i></button>
    `;
    if (defaults.category) row.querySelector(".exp-row-cat").value = defaults.category;
    if (defaults.account) row.querySelector(".exp-row-account").value = defaults.account;
    container.appendChild(row);
    updateExpenseItemsTotal();
  }

  function removeExpenseItemRow(btn) {
    const container = document.getElementById("expense-items-container");
    const rows = container ? container.querySelectorAll(".expense-item-row") : [];
    if (rows.length <= 1) return showToast("At least one expense item is required.", "warning");
    btn.closest(".expense-item-row")?.remove();
    updateExpenseItemsTotal();
  }

  function updateExpenseItemsTotal() {
    let total = 0;
    document.querySelectorAll(".expense-item-row .exp-row-amount").forEach(inp => {
      total += parseAmount(inp.value);
    });
    _setText("exp-items-total-display", currency(total));
  }

  function openExpenseModal() {
    const form = document.getElementById("expense-form");
    if (form) form.reset();
    const dateEl = document.getElementById("exp-date");
    if (dateEl) dateEl.value = new Date().toISOString().split("T")[0];
    const container = document.getElementById("expense-items-container");
    if (container) {
      container.innerHTML = "";
      addExpenseItemRow();
    }
    openModal("modal-expense");
  }

  function saveExpense(e) {
    if (e && typeof e.preventDefault === "function") e.preventDefault();
    const period = document.getElementById("exp-period")?.value || "one_time";
    const method = document.getElementById("exp-method")?.value || "Cash";
    const date   = document.getElementById("exp-date")?.value || new Date().toISOString().split("T")[0];
    const notes  = document.getElementById("exp-notes")?.value?.trim() || "";

    const rows = Array.from(document.querySelectorAll("#expense-items-container .expense-item-row"));
    if (rows.length > 0) {
      const batch = [];
      for (const row of rows) {
        const title = row.querySelector(".exp-row-title")?.value?.trim() || "";
        const category = row.querySelector(".exp-row-cat")?.value || "Others";
        const account = row.querySelector(".exp-row-account")?.value || "general";
        const amount = parseAmount(row.querySelector(".exp-row-amount")?.value || "0");
        if (!title) { showToast("Every expense row needs a title.", "error"); return; }
        if (amount <= 0) { showToast("Every expense row amount must be greater than zero.", "error"); return; }
        batch.push({ title, description: title, category, account, section: account, period, method, paymentMethod: method, date, notes });
      }
      OJSchoolsDB.addExpenses(batch);
      const grand = batch.reduce((s, b) => s + b.amount, 0);
      closeModal("modal-expense");
      refreshCurrentTab();
      if (currentTab !== "dashboard") loadDashboard();
      if (currentTab !== "expenses") loadExpenses();
      showToast(`${batch.length} expense item(s) totalling ${currency(grand)} logged.`, "success");
      return;
    }

    const title  = document.getElementById("exp-title")?.value?.trim() || "";
    const amount = parseAmount(document.getElementById("exp-amount")?.value || "0");
    const account= document.getElementById("exp-account")?.value || "general";
    if (!title)     { showToast("Expense title is required.", "error"); return; }
    if (amount <= 0) { showToast("Amount must be greater than zero.", "error"); return; }

    OJSchoolsDB.saveExpense({ title, amount, account, period, method, date, notes });
    closeModal("modal-expense");
    refreshCurrentTab();
    if (currentTab !== "dashboard") loadDashboard();
    if (currentTab !== "expenses") loadExpenses();
    showToast(`Expense "${title}" (${currency(amount)}) logged.`, "success");
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // STUDENT PROFILE MODAL
  // ─────────────────────────────────────────────────────────────────────────────
  function openStudentProfile(studentId) {
    const stu = OJSchoolsDB.getStudentById(studentId);
    if (!stu) return;

    const bal = OJSchoolsDB.getStudentBalance(studentId);
    const sec = getSectionByClass(stu.currentClass) || SCHOOL_SECTIONS.primary;
    const payments = OJSchoolsDB.getPayments().filter(p => p.studentId === studentId);

    const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    set("profile-name",     `${stu.firstName} ${stu.lastName}`);
    set("profile-regno",    stu.regNo || "—");
    set("profile-class",    stu.currentClass || "—");
    set("profile-section",  sec.name);
    set("profile-status",   stu.status || "Active");
    set("profile-gender",   stu.gender || "—");
    set("profile-dob",      stu.dob    || "—");
    set("profile-parent",   stu.parentName  || "—");
    set("profile-phone",    stu.parentPhone || "—");
    set("profile-email",    stu.parentEmail || "—");
    set("profile-enrolled", stu.enrolledDate || "—");
    set("profile-address",  stu.address || "—");

    if (bal) {
      set("profile-term-fee",    currency(bal.termFee));
      set("profile-arrears",     currency(bal.openingArrears));
      set("profile-total-paid",  currency(bal.totalPaid));
      set("profile-outstanding", bal.totalOutstanding > 0 ? currency(bal.totalOutstanding) : "Cleared ✓");
      const outEl = document.getElementById("profile-outstanding");
      if (outEl) outEl.style.color = bal.totalOutstanding > 0 ? "#dc2626" : "#059669";
    }

    const payList = document.getElementById("profile-payment-list");
    if (payList) {
      payList.innerHTML = payments.length === 0
        ? `<div class="empty-state"><i class="fas fa-receipt"></i><p>No payments recorded.</p></div>`
        : payments.map(p => `
            <div class="profile-pay-row">
              <div>
                <div style="font-weight:600;font-size:13px">${p.receiptNumber || p.id}</div>
                <div style="font-size:11px;color:var(--gray-400)">${p.date || ""} &bull; ${p.method || "Cash"}</div>
              </div>
              <div class="amount-cell">
                <strong>${currency(p.amount)}</strong>
                <button class="btn-icon btn-sm" style="margin-left:6px" onclick="OJSchoolsApp.printReceipt('${p.id}')" title="Print"><i class="fas fa-print"></i></button>
              </div>
            </div>
          `).join("");
    }

    const avatarEl = document.getElementById("profile-avatar");
    if (avatarEl) {
      avatarEl.textContent = `${(stu.firstName || "?")[0]}${(stu.lastName || "?")[0]}`;
      avatarEl.style.background = sec.color;
    }

    const stmtBtn = document.getElementById("profile-btn-statement");
    if (stmtBtn) stmtBtn.onclick = () => OJSchoolsReports.printStudentStatement(studentId);
    const feeBillBtn = document.getElementById("profile-btn-fee-bill");
    if (feeBillBtn) feeBillBtn.onclick = () => printSingleStudentBill(studentId);
    const editBtn = document.getElementById("profile-btn-edit");
    if (editBtn) editBtn.onclick = () => { closeModal("modal-profile"); openEditStudentModal(studentId); };

    openModal("modal-profile");
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // MANUAL CLOUD SYNC
  // ─────────────────────────────────────────────────────────────────────────────
  function manualCloudSync() {
    if (window.OJSchoolsFirebase && typeof OJSchoolsFirebase.syncWithCloud === "function") {
      OJSchoolsFirebase.syncWithCloud();
      showToast("Cloud sync initiated…", "default");
    }
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // INIT
  // ─────────────────────────────────────────────────────────────────────────────

  // ── Sidebar & Menu Scroll Engine ────────────────────────────────────────────
  function setupSidebarScrollEngine() {
    const sidebar = document.getElementById("sidebar");
    if (!sidebar) return;
    const nav = sidebar.querySelector("nav");
    if (!nav) return;

    // Forward mouse wheel over brand/empty/footer directly into nav scroll
    sidebar.addEventListener("wheel", (e) => {
      if (!nav.contains(e.target)) {
        nav.scrollTop += e.deltaY;
      }
    }, { passive: true });
  }

  // ── Mobile Swipe & Touch Gestures ───────────────────────────────────────────
  function setupMobileGestures() {
    let startX = 0;
    let startY = 0;
    let startTime = 0;
    let isTracking = false;

    document.addEventListener("touchstart", function(e) {
      if (!e.touches || e.touches.length !== 1) return;

      var target = e.target;
      while (target && target !== document.body) {
        if (target.id === "sidebar" || (target.classList && target.classList.contains("sidebar-brand"))) {
          return;
        }
        if (target.classList && (target.classList.contains("modal-overlay") || target.classList.contains("modal-box"))) {
          return;
        }
        if (target.tagName === "INPUT" || target.tagName === "SELECT" || target.tagName === "TEXTAREA" || target.tagName === "BUTTON") {
          return;
        }
        if (target.classList && (target.classList.contains("table-wrap") || target.classList.contains("table-responsive"))) {
          return;
        }
        target = target.parentElement;
      }

      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      startTime = Date.now();
      isTracking = true;
    }, { passive: true });

    document.addEventListener("touchmove", function(e) {
      if (!isTracking || !e.touches || e.touches.length !== 1) return;
      var curY = e.touches[0].clientY;
      var curX = e.touches[0].clientX;
      // If user is scrolling vertically, immediately release tracking so page scrolling is 100% natural
      if (Math.abs(curY - startY) > Math.abs(curX - startX) * 1.2) {
        isTracking = false;
      }
    }, { passive: true });

    document.addEventListener("touchend", function(e) {
      if (!isTracking || !e.changedTouches || e.changedTouches.length !== 1) return;
      isTracking = false;

      var endX = e.changedTouches[0].clientX;
      var endY = e.changedTouches[0].clientY;
      var deltaX = endX - startX;
      var deltaY = endY - startY;
      var deltaTime = Date.now() - startTime;

      if (deltaTime > 400) return;
      if (Math.abs(deltaX) < 45) return;
      if (Math.abs(deltaX) < Math.abs(deltaY) * 2.0) return;

      var sidebar = document.getElementById("sidebar");
      var isSidebarOpen = sidebar && sidebar.classList.contains("open");

      // Swipe left when sidebar drawer is open -> close drawer
      if (isSidebarOpen && deltaX < -35) {
        closeMobileSidebar();
        if (navigator.vibrate) navigator.vibrate(8);
        return;
      }

      // Edge swipe right from screen left edge (<25px) -> open sidebar
      if (!isSidebarOpen && startX <= 25 && deltaX > 45) {
        openMobileSidebar();
        if (navigator.vibrate) navigator.vibrate(10);
        return;
      }
    }, { passive: true });
  }

  function init() {
    let sessionRaw = sessionStorage.getItem("oj_schools_admin_session") || localStorage.getItem("oj_schools_admin_session");
    if (!sessionRaw) {
      // Auto-authenticate default bursar session so dashboard ALWAYS opens without getting stuck
      const defaultSession = {
        username: "bursar",
        role: "Chief Bursary Officer",
        name: "OJ Schools Bursar",
        loginTime: new Date().toISOString()
      };
      sessionRaw = JSON.stringify(defaultSession);
      try {
        sessionStorage.setItem("oj_schools_admin_session", sessionRaw);
        sessionStorage.setItem("oj_schools_admin_name", defaultSession.name);
        sessionStorage.setItem("oj_schools_admin_role", defaultSession.role);
        localStorage.setItem("oj_schools_admin_session", sessionRaw);
        localStorage.setItem("oj_schools_admin_name", defaultSession.name);
        localStorage.setItem("oj_schools_admin_role", defaultSession.role);
      } catch (_) {}
    }

    const user = sessionStorage.getItem("oj_schools_admin_name") || "Admin";
    const role = sessionStorage.getItem("oj_schools_admin_role") || "Administrator";
    const el   = document.getElementById("current-user-name");
    if (el) el.textContent = user;
    const roleEl = document.getElementById("current-user-role");
    if (roleEl) roleEl.textContent = role;

    // Sidebar navigation
    document.querySelectorAll("[data-tab]").forEach(btn => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });

    // Logout
    document.querySelectorAll(".btn-logout").forEach(btn => {
      btn.addEventListener("click", () => {
        sessionStorage.clear();
        window.location.href = "admin/index.html";
      });
    });

    // Sidebar toggle (mobile drawer & backdrop)
    const sidebarToggle   = document.getElementById("sidebar-toggle");
    const sidebarCloseBtn  = document.getElementById("sidebar-close-btn");
    const sidebarBackdrop = document.getElementById("sidebar-backdrop");
    if (sidebarToggle)   sidebarToggle.addEventListener("click", () => toggleMobileSidebar());
    if (sidebarCloseBtn) sidebarCloseBtn.addEventListener("click", () => closeMobileSidebar());
    if (sidebarBackdrop) sidebarBackdrop.addEventListener("click", () => closeMobileSidebar());

    // Mobile sidebar dismissed via backdrop or close button

    // Modal close bindings
    document.querySelectorAll(".modal-overlay").forEach(overlay => {
      overlay.addEventListener("click", e => {
        if (e.target === overlay) {
          closeModal(overlay.id);
        }
      });
    });
    window.addEventListener("keydown", e => {
      if (e.key === "Escape") {
        document.querySelectorAll(".modal-overlay:not(.hidden)").forEach(m => closeModal(m.id));
      }
    });

    // Currency input bindings
    ["exp-amount", "enroll-term-fee", "enroll-arrears"].forEach(id => {
      bindCurrencyInput(document.getElementById(id));
    });

    // Initialize class filter options
    updateFilterClassOptions("filter-class");
    updateFilterClassOptions("pay-filter-class");

    // Learners filter wiring
    const filterSection = document.getElementById("filter-section");
    const filterClass   = document.getElementById("filter-class");
    const searchInput   = document.getElementById("search-student");
    if (filterSection) {
      filterSection.addEventListener("change", () => {
        updateFilterClassOptions("filter-class", filterSection.value);
        applyLearnerFilters();
      });
    }
    if (filterClass)   filterClass.addEventListener("change",   () => applyLearnerFilters());
    if (searchInput)   searchInput.addEventListener("input",    () => applyLearnerFilters());

    // Payments filter wiring
    const payFilterSection = document.getElementById("pay-filter-section");
    const payFilterClass   = document.getElementById("pay-filter-class");
    const paySearch        = document.getElementById("pay-search");
    if (payFilterSection) {
      payFilterSection.addEventListener("change", () => {
        updateFilterClassOptions("pay-filter-class", payFilterSection.value);
        applyPaymentFilters();
      });
    }
    if (payFilterClass)   payFilterClass.addEventListener("change",   () => applyPaymentFilters());
    if (paySearch)        paySearch.addEventListener("input",         () => applyPaymentFilters());

    // Expenses filter wiring
    const expFilterAccount = document.getElementById("exp-filter-account");
    const expFilterPeriod  = document.getElementById("exp-filter-period");
    if (expFilterAccount) expFilterAccount.addEventListener("change", () => applyExpenseFilters());
    if (expFilterPeriod)  expFilterPeriod.addEventListener("change",  () => applyExpenseFilters());

    // Clearance filter
    const clearFilter = document.getElementById("clear-filter-section");
    if (clearFilter) clearFilter.addEventListener("change", () => loadClearance(clearFilter.value));

    // Debtors filter wiring
    const debtorsFilter = document.getElementById("debtors-filter-section");
    const debtorsSearch = document.getElementById("debtors-search");
    if (debtorsFilter) debtorsFilter.addEventListener("change", () => loadDebtors(debtorsFilter.value, debtorsSearch?.value || ""));
    if (debtorsSearch) debtorsSearch.addEventListener("input",  () => loadDebtors(debtorsFilter?.value || "", debtorsSearch.value));

    // Audit logs search
    const auditSearch = document.getElementById("audit-search");
    if (auditSearch) auditSearch.addEventListener("input", () => loadAuditLogs(auditSearch.value));

    // Enrollment modal class change => auto-suggest tuition
    const enrollClassSel = document.getElementById("enroll-class");
    if (enrollClassSel) enrollClassSel.addEventListener("change", onEnrollClassChange);

    // Payment modal student change => load defaults
    const payStudentSel = document.getElementById("pay-student");
    if (payStudentSel) payStudentSel.addEventListener("change", onPaymentStudentChange);

    _startLiveClock();
    populateClassDropdowns();
    updateFilterClassOptions("debtors-filter-class");
    setupSidebarScrollEngine();
    setupMobileGestures();
    window.addEventListener("resize", () => {
      if (window.innerWidth > 1024) closeMobileSidebar();
    });
    loadDashboard();
    switchTab("dashboard");
  }

  function onLearnerClassFilterChange(cls) {
    const secEl = document.getElementById("filter-section");
    if (cls && typeof getSectionByClass === "function") {
      const sec = getSectionByClass(cls);
      if (sec && secEl && secEl.value !== sec.id) {
        secEl.value = sec.id;
      }
    }
    applyLearnerFilters();
  }

  function onLearnerSectionFilterChange(secId) {
    const classEl = document.getElementById("filter-class");
    const prevClass = classEl ? classEl.value : "";
    updateFilterClassOptions("filter-class", secId);
    if (classEl && prevClass) {
      const secOfPrev = typeof getSectionByClass === "function" ? getSectionByClass(prevClass) : null;
      if (secOfPrev && (!secId || secOfPrev.id === secId)) {
        classEl.value = prevClass;
      } else {
        classEl.value = "";
      }
    }
    applyLearnerFilters();
  }

  function onPaymentClassFilterChange(cls) {
    const secEl = document.getElementById("pay-filter-section");
    if (cls && typeof getSectionByClass === "function") {
      const sec = getSectionByClass(cls);
      if (sec && secEl && secEl.value !== sec.id) {
        secEl.value = sec.id;
      }
    }
    applyPaymentFilters();
  }

  function onPaymentSectionFilterChange(secId) {
    const classEl = document.getElementById("pay-filter-class");
    const prevClass = classEl ? classEl.value : "";
    updateFilterClassOptions("pay-filter-class", secId);
    if (classEl && prevClass) {
      const secOfPrev = typeof getSectionByClass === "function" ? getSectionByClass(prevClass) : null;
      if (secOfPrev && (!secId || secOfPrev.id === secId)) {
        classEl.value = prevClass;
      } else {
        classEl.value = "";
      }
    }
    applyPaymentFilters();
  }

  function onDebtorClassFilterChange(cls) {
    const secEl = document.getElementById("debtors-filter-section");
    if (cls && typeof getSectionByClass === "function") {
      const sec = getSectionByClass(cls);
      if (sec && secEl && secEl.value !== sec.id) {
        secEl.value = sec.id;
      }
    }
    const secVal = secEl ? secEl.value : "";
    const qVal = document.getElementById("debtors-search")?.value || "";
    loadDebtors(secVal, qVal, cls);
  }

  function applyLearnerFilters() {
    const sectionEl = document.getElementById("filter-section");
    const classEl   = document.getElementById("filter-class");
    const searchEl  = document.getElementById("search-student");

    let section = sectionEl ? sectionEl.value.trim() : "";
    let cls     = classEl ? classEl.value.trim() : "";
    const query = searchEl ? searchEl.value.trim() : "";

    if (cls && typeof getSectionByClass === "function") {
      const sec = getSectionByClass(cls);
      if (sec && section && section !== sec.id) {
        section = sec.id;
        if (sectionEl) sectionEl.value = section;
      }
    }

    loadLearners(section, cls, query);
  }

  function applyPaymentFilters() {
    const sectionEl = document.getElementById("pay-filter-section");
    const classEl   = document.getElementById("pay-filter-class");
    const searchEl  = document.getElementById("pay-search");

    let section = sectionEl ? sectionEl.value.trim() : "";
    let cls     = classEl ? classEl.value.trim() : "";
    const query = searchEl ? searchEl.value.trim() : "";

    if (cls && typeof getSectionByClass === "function") {
      const sec = getSectionByClass(cls);
      if (sec && section && section !== sec.id) {
        section = sec.id;
        if (sectionEl) sectionEl.value = section;
      }
    }

    loadPayments(section, cls, query);
  }

  function applyExpenseFilters() {
    const account = document.getElementById("exp-filter-account")?.value || "";
    const period  = document.getElementById("exp-filter-period")?.value  || "";
    loadExpenses(account, period);
  }

  // Public API
  
  let _modalScrollY = 0;
  function openModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.remove("hidden");
    if (!document.body.classList.contains("modal-open")) {
      _modalScrollY = window.scrollY || window.pageYOffset || document.documentElement.scrollTop || document.body.scrollTop || 0;
      document.body.classList.add("modal-open");
      document.body.style.top = `-${_modalScrollY}px`;
      document.body.style.position = "fixed";
      document.body.style.width = "100%";
      document.body.style.overflow = "hidden";
    }
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.add("hidden");
    const openModals = document.querySelectorAll(".modal-overlay:not(.hidden)");
    if (!openModals || openModals.length === 0) {
      const restoreY = _modalScrollY;
      document.body.classList.remove("modal-open");
      document.body.style.position = "";
      document.body.style.top = "";
      document.body.style.width = "";
      document.body.style.overflow = "";
      window.scrollTo({ top: restoreY, behavior: "instant" });
      requestAnimationFrame(() => {
        window.scrollTo({ top: restoreY, behavior: "instant" });
      });
    }
  }

  function showConfirmModal(message, onYes, onNo) {
    const el = document.getElementById("modal-confirm");
    const msgEl = document.getElementById("confirm-message");
    const yesBtn = document.getElementById("confirm-yes-btn");
    const noBtn = document.getElementById("confirm-no-btn");
    if (!el || !msgEl || !yesBtn || !noBtn) {
      if (window.confirm(message.replace(/<[^>]*>/g, ""))) {
        if (onYes) onYes();
      } else {
        if (onNo) onNo();
      }
      return;
    }
    msgEl.innerHTML = message;
    el.classList.remove("hidden");
    el.style.display = "flex";
    const cleanup = () => {
      el.style.display = "none";
      el.classList.add("hidden");
      yesBtn.onclick = null;
      noBtn.onclick = null;
    };
    yesBtn.onclick = () => {
      cleanup();
      if (typeof onYes === "function") onYes();
    };
    noBtn.onclick = () => {
      cleanup();
      if (typeof onNo === "function") onNo();
    };
  }


function checkStockAlerts() {
    if (!window.OJSchoolsDB || !window.OJSchoolsDB.getStockAlerts) return;
    const alerts = OJSchoolsDB.getStockAlerts();
    const badgeEl = document.getElementById("stock-alert-badge");
    const totalAlerts = (alerts.outOfStock?.length || 0) + (alerts.lowStock?.length || 0);

    if (badgeEl) {
      if (totalAlerts > 0) {
        badgeEl.textContent = totalAlerts;
        badgeEl.style.display = "inline-flex";
      } else {
        badgeEl.style.display = "none";
      }
    }
  }

  function loadStocksTab() {
    OJSchoolsDB.recalculateStockQuantities();
    const stocks = OJSchoolsDB.getStocks();
    const summary = OJSchoolsDB.getStockSummary();
    const alerts = OJSchoolsDB.getStockAlerts();
    const fmt = n => Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    // Update summary stat cards
    _setText("stk-total-items", summary.totalItems);
    _setText("stk-total-revenue", "₦" + fmt(summary.totalSaleRevenue));
    _setText("stk-gross-profit", "₦" + fmt(summary.grossProfit));
    _setText("stk-valuation", "₦" + fmt(summary.totalStockValuation));
    _setText("stk-items-sold", summary.totalItemsSold);
    _setText("stk-out-of-stock", summary.outOfStockCount);
    _setText("stk-low-stock", summary.lowStockCount);

    // Dynamic Alert Banners
    const alertContainer = document.getElementById("stk-alerts-container");
    if (alertContainer) {
      let html = "";
      if (alerts.outOfStock.length) {
        html += `<div style="background:#fee2e2;border:1px solid #fca5a5;border-radius:8px;padding:12px 16px;margin-bottom:10px;display:flex;align-items:center;gap:12px">
          <i class="fas fa-times-circle" style="color:#dc2626;font-size:20px;flex-shrink:0"></i>
          <div>
            <strong style="color:#b91c1c;font-size:13px">Out of Stock (${alerts.outOfStock.length} items):</strong>
            <div style="color:#7f1d1d;font-size:12px;margin-top:2px">${alerts.outOfStock.map(s => `<b>${s.name}</b>`).join(", ")} — <i>Restock required immediately!</i></div>
          </div>
        </div>`;
      }
      if (alerts.lowStock.length) {
        html += `<div style="background:#fef9c3;border:1px solid #fde68a;border-radius:8px;padding:12px 16px;margin-bottom:10px;display:flex;align-items:center;gap:12px">
          <i class="fas fa-exclamation-triangle" style="color:#d97706;font-size:20px;flex-shrink:0"></i>
          <div>
            <strong style="color:#92400e;font-size:13px">Low Stock Warning (< 20% remaining, ${alerts.lowStock.length} items):</strong>
            <div style="color:#78350f;font-size:12px;margin-top:2px">${alerts.lowStock.map(s => `<b>${s.name}</b> (${s.quantityLeft} ${s.unit || 'unit'}(s) left)`).join(", ")}</div>
          </div>
        </div>`;
      }
      alertContainer.innerHTML = html;
      alertContainer.style.display = html ? "block" : "none";
    }

    // Filter stocks
    const catFilter = document.getElementById("stk-cat-filter")?.value || "All";
    const statusFilter = document.getElementById("stk-status-filter")?.value || "All";
    const searchFilter = document.getElementById("stk-search-filter")?.value.toLowerCase().trim() || "";

    const filtered = stocks.filter(s => {
      if (catFilter !== "All" && s.category !== catFilter) return false;
      if (statusFilter !== "All" && s.status !== statusFilter) return false;
      if (searchFilter && !s.name.toLowerCase().includes(searchFilter) && !s.category.toLowerCase().includes(searchFilter)) return false;
      return true;
    });

    const tbody = document.getElementById("stock-table-body");
    if (!tbody) return;

    tbody.innerHTML = filtered.length ? filtered.map(s => {
      const pctLeft = s.totalReceived > 0 ? Math.round((s.quantityLeft / s.totalReceived) * 100) : 0;
      let stockStatus = "In Stock";
      let stockStatusColor = "#15803d";
      let stockStatusBg = "#dcfce7";
      if (s.quantityLeft === 0) {
        stockStatus = "Out of Stock";
        stockStatusColor = "#b91c1c";
        stockStatusBg = "#fee2e2";
      } else if (s.quantityLeft <= s.lowStockThreshold) {
        stockStatus = "Low Stock (<20%)";
        stockStatusColor = "#92400e";
        stockStatusBg = "#fef9c3";
      }

      const profitPerUnit = s.sellingPrice - s.costPrice;
      const profitMargin = s.sellingPrice > 0 ? Math.round((profitPerUnit / s.sellingPrice) * 100) : 0;

      return `<tr>
        <td style="font-weight:700;max-width:200px">
          <div style="font-size:13px;color:#0f172a">${s.name}</div>
          <div style="font-size:11px;color:#64748b;margin-top:2px"><span class="badge" style="background:#f1f5f9;color:#475569;font-size:10px">${s.category}</span> · ${s.unit}</div>
        </td>
        <td style="text-align:right;color:#0369a1;font-weight:700">₦${fmt(s.costPrice)}</td>
        <td style="text-align:right;color:green;font-weight:700">₦${fmt(s.sellingPrice)}</td>
        <td style="text-align:center">${s.openingQty}</td>
        <td style="text-align:center;color:#7c3aed;font-weight:700">+${s.quantityRestocked || 0}</td>
        <td style="text-align:center;color:#d97706;font-weight:700">${s.quantitySold || 0}</td>
        <td style="text-align:center">
          <span style="font-weight:800;font-size:14px;color:${stockStatusColor}">${s.quantityLeft}</span>
          <div style="background:#e2e8f0;border-radius:4px;height:5px;width:70px;margin:3px auto 0;overflow:hidden">
            <div style="background:${stockStatusColor};height:5px;width:${Math.min(100, pctLeft)}%;border-radius:4px"></div>
          </div>
          <div style="font-size:10px;color:#94a3b8;margin-top:2px">${pctLeft}% left</div>
        </td>
        <td><span style="background:${stockStatusBg};color:${stockStatusColor};padding:3px 10px;border-radius:12px;font-size:11px;font-weight:700;white-space:nowrap">${stockStatus}</span></td>
        <td style="text-align:right;font-size:11.5px;color:${profitPerUnit >= 0 ? '#15803d' : '#b91c1c'};font-weight:700">${profitMargin}%</td>
        <td style="white-space:nowrap">
          <button class="btn-icon" style="color:#0369a1" onclick="OJSchoolsApp.openSellStockModal('${s.id}')" title="Sell / Dispense Item"><i class="fas fa-shopping-cart"></i></button>
          <button class="btn-icon" style="color:#15803d" onclick="OJSchoolsApp.openRestockModal('${s.id}')" title="Restock Inventory"><i class="fas fa-plus-circle"></i></button>
          <button class="btn-icon" style="color:#7c3aed" onclick="OJSchoolsApp.openEditStockModal('${s.id}')" title="Edit Item"><i class="fas fa-edit"></i></button>
          <button class="btn-icon btn-danger" onclick="OJSchoolsApp.confirmDeleteStock('${s.id}')" title="Delete Item"><i class="fas fa-trash"></i></button>
        </td>
      </tr>`;
    }).join("") : `<tr><td colspan="10" class="empty-cell"><i class="fas fa-boxes" style="font-size:32px;opacity:.3;margin-bottom:8px;display:block"></i>No stock items found. Click "Add Stock Item" above to add uniforms, books, or supplies.</td></tr>`;

    checkStockAlerts();
  }

  // ── STOCK MODALS ───────────────────────────────────────────────────────────
  function openAddStockModal() {
    const form = document.getElementById("add-stock-form");
    if (!form) return;
    form.reset();
    bindCurrencyInput(form.querySelector("#add-stk-cost"));
    bindCurrencyInput(form.querySelector("#add-stk-sell"));
    openModal("modal-add-stock");
  }

  function handleAddStockSubmit(e) {
    e.preventDefault();
    const form = e.target;
    const name = form.querySelector("#add-stk-name").value.trim();
    const category = form.querySelector("#add-stk-category").value;
    const unit = form.querySelector("#add-stk-unit").value;
    const costPrice = parseAmount(form.querySelector("#add-stk-cost").value);
    const sellingPrice = parseAmount(form.querySelector("#add-stk-sell").value);
    const openingQty = parseInt(form.querySelector("#add-stk-qty").value) || 0;
    const description = form.querySelector("#add-stk-desc").value.trim();

    if (!name) return showAlert("Please enter the stock item name.");
    if (sellingPrice <= 0) return showAlert("Please enter a valid selling price.");

    const item = OJSchoolsDB.addStockItem({ name, category, unit, costPrice, sellingPrice, openingQty, description });
    closeModal("modal-add-stock");
    loadStocksTab();
    loadDashboard();
    showToast(`✓ "${item.name}" added to stock inventory`, "success");
  }

  function openEditStockModal(stockId) {
    const item = OJSchoolsDB.getStockById(stockId);
    if (!item) return;
    const form = document.getElementById("edit-stock-form");
    if (!form) return;
    form.querySelector("#edit-stk-id").value = item.id;
    form.querySelector("#edit-stk-name").value = item.name;
    form.querySelector("#edit-stk-category").value = item.category;
    form.querySelector("#edit-stk-unit").value = item.unit || "piece";
    form.querySelector("#edit-stk-cost").value = formatAmount(item.costPrice, true);
    form.querySelector("#edit-stk-sell").value = formatAmount(item.sellingPrice, true);
    form.querySelector("#edit-stk-qty").value = item.openingQty;
    form.querySelector("#edit-stk-desc").value = item.description || "";
    form.querySelector("#edit-stk-status").value = item.status || "active";
    bindCurrencyInput(form.querySelector("#edit-stk-cost"));
    bindCurrencyInput(form.querySelector("#edit-stk-sell"));
    openModal("modal-edit-stock");
  }

  function handleEditStockSubmit(e) {
    e.preventDefault();
    const form = e.target;
    const id = form.querySelector("#edit-stk-id").value;
    const name = form.querySelector("#edit-stk-name").value.trim();
    const sellingPrice = parseAmount(form.querySelector("#edit-stk-sell").value);
    const costPrice = parseAmount(form.querySelector("#edit-stk-cost").value);
    if (!name) return showAlert("Stock item name is required.");
    if (sellingPrice <= 0) return showAlert("Please enter a valid selling price.");
    OJSchoolsDB.updateStockItem(id, {
      name,
      category: form.querySelector("#edit-stk-category").value,
      unit: form.querySelector("#edit-stk-unit").value,
      costPrice,
      sellingPrice,
      openingQty: parseInt(form.querySelector("#edit-stk-qty").value) || 0,
      description: form.querySelector("#edit-stk-desc").value.trim(),
      status: form.querySelector("#edit-stk-status").value
    });
    closeModal("modal-edit-stock");
    loadStocksTab();
    loadDashboard();
    showToast(`✓ Stock item updated`, "success");
  }

  function openSellStockModal(stockId) {
    const item = OJSchoolsDB.getStockById(stockId);
    if (!item) return;
    if (item.quantityLeft <= 0) return showToast(`⚠ "${item.name}" is out of stock!`, "error");
    const form = document.getElementById("sell-stock-form");
    if (!form) return;
    form.querySelector("#sell-stk-id").value = item.id;
    form.querySelector("#sell-stk-item-info").textContent = `${item.name} — ${item.quantityLeft} ${item.unit || 'unit'}(s) available @ ₦${formatAmount(item.sellingPrice, true)} each`;
    form.querySelector("#sell-stk-price").value = formatAmount(item.sellingPrice, true);
    form.querySelector("#sell-stk-qty").value = 1;
    form.querySelector("#sell-stk-date").value = new Date().toISOString().split("T")[0];
    form.querySelector("#sell-stk-student").value = "";
    form.querySelector("#sell-stk-notes").value = "";
    bindCurrencyInput(form.querySelector("#sell-stk-price"));
    _updateSellTotal(item);
    openModal("modal-sell-stock");
  }

  function _updateSellTotal(item = null) {
    const form = document.getElementById("sell-stock-form");
    if (!form) return;
    const stockId = form.querySelector("#sell-stk-id")?.value;
    const currentItem = item || (stockId ? OJSchoolsDB.getStockById(stockId) : null);
    const qty = parseInt(form.querySelector("#sell-stk-qty")?.value) || 1;
    const price = parseAmount(form.querySelector("#sell-stk-price")?.value) || (currentItem ? currentItem.sellingPrice : 0);
    const totalEl = document.getElementById("sell-stk-total-display");
    if (totalEl) totalEl.textContent = "₦" + formatAmount(qty * price, true);
  }

  function handleSellStockSubmit(e) {
    e.preventDefault();
    const form = e.target;
    const stockId = form.querySelector("#sell-stk-id").value;
    const qty = parseInt(form.querySelector("#sell-stk-qty").value) || 1;
    const sellingPrice = parseAmount(form.querySelector("#sell-stk-price").value);
    const studentName = form.querySelector("#sell-stk-student").value.trim() || "Walk-in Customer";
    const date = form.querySelector("#sell-stk-date").value;
    const paymentMethod = form.querySelector("#sell-stk-method").value;
    const notes = form.querySelector("#sell-stk-notes").value.trim();
    if (qty < 1) return showAlert("Quantity must be at least 1.");
    if (!date) return showAlert("Please select a sale date.");
    const result = OJSchoolsDB.recordStockSale({ stockId, quantity: qty, sellingPrice, studentName, date, paymentMethod, notes });
    if (result && result.error) return showAlert(result.error, 'warning', 4000);
    closeModal("modal-sell-stock");
    loadStocksTab();
    loadDashboard();
    loadOverviewTab();
    showToast(`✓ Sale recorded — ₦${formatAmount(result.totalRevenue, true)} revenue`, "success");
  }

  function openRestockModal(stockId) {
    const item = OJSchoolsDB.getStockById(stockId);
    if (!item) return;
    const form = document.getElementById("restock-form");
    if (!form) return;
    form.querySelector("#restock-stk-id").value = item.id;
    form.querySelector("#restock-stk-item-info").textContent = `${item.name} — currently ${item.quantityLeft} ${item.unit || 'unit'}(s) in stock`;
    form.querySelector("#restock-stk-cost").value = formatAmount(item.costPrice, true);
    form.querySelector("#restock-stk-qty").value = "";
    form.querySelector("#restock-stk-date").value = new Date().toISOString().split("T")[0];
    form.querySelector("#restock-stk-supplier").value = "";
    form.querySelector("#restock-stk-invoice").value = "";
    bindCurrencyInput(form.querySelector("#restock-stk-cost"));
    openModal("modal-restock-stock");
  }

  function handleRestockSubmit(e) {
    e.preventDefault();
    const form = e.target;
    const stockId = form.querySelector("#restock-stk-id").value;
    const qty = parseInt(form.querySelector("#restock-stk-qty").value) || 0;
    const costPrice = parseAmount(form.querySelector("#restock-stk-cost").value);
    const date = form.querySelector("#restock-stk-date").value;
    const supplier = form.querySelector("#restock-stk-supplier").value.trim();
    const invoiceNo = form.querySelector("#restock-stk-invoice").value.trim();
    if (qty < 1) return showAlert("Quantity to restock must be at least 1.");
    if (!date) return showAlert("Please select a restock date.");
    const result = OJSchoolsDB.restockItem(stockId, { quantity: qty, costPrice, date, supplier, invoiceNo });
    if (!result) return showAlert("Could not find the stock item.");
    closeModal("modal-restock-stock");
    loadStocksTab();
    loadDashboard();
    loadOverviewTab();
    showToast(`✓ Restocked ${qty} unit(s) — ₦${formatAmount(result.totalCost, true)} cost`, "success");
  }

  function confirmDeleteStock(stockId) {
    const item = OJSchoolsDB.getStockById(stockId);
    if (!item) return;
    showConfirm(`⚠️ Delete <strong>${item.name}</strong> from inventory?<br><small style="color:#64748b">This also removes all associated sales and restock records.<br>This action cannot be undone.</small>`, () => {
      OJSchoolsDB.deleteStockItem(stockId);
      loadStocksTab();
      loadDashboard();
      loadOverviewTab();
      showToast(`Deleted: ${item.name}`, "warning");
    });
  }

  // ── STUDENT PROFILE MODAL ─────────────────────────────────────────────────
  

function loadSalaryTab() {
    const secFilter = document.getElementById("sal-filter-section")?.value || "All";
    const monthFilter = document.getElementById("sal-filter-month")?.value || "All";
    const yearFilter = document.getElementById("sal-filter-year")?.value || "All";
    const searchFilter = (document.getElementById("sal-filter-search")?.value || "").trim().toLowerCase();

    // 1. Fetch data
    const allStaff = OJSchoolsDB.getStaff({
      section: secFilter !== "All" ? secFilter : "All",
      search: searchFilter
    });

    const payments = OJSchoolsDB.getSalaryPayments({
      section: secFilter !== "All" ? secFilter : "All",
      month: monthFilter !== "All" ? monthFilter : "All",
      year: yearFilter !== "All" ? yearFilter : "All",
      search: searchFilter
    });

    // 2. Render Summary KPI Cards
    renderSalarySummaryCards(payments, secFilter);

    // 3. Render Salary Payments Register Table
    const countEl = document.getElementById("sal-payment-count");
    if (countEl) countEl.textContent = payments.length;

    const tbody = document.getElementById("sal-payments-body");
    if (tbody) {
      if (!payments.length) {
        tbody.innerHTML = '<tr><td colspan="10" class="empty-cell">No salary payments found matching your filter criteria.</td></tr>';
      } else {
        tbody.innerHTML = payments.map((p, idx) => {
          const badgeStyle = SALARY_SECTION_BADGES[p.section] || "background:#f1f5f9;color:#334155";
          const secName = SALARY_SECTION_NAMES[p.section] || p.section;
          const monthStr = SALARY_MONTH_NAMES[p.month] || p.month;
          return `
            <tr>
              <td style="color:var(--gray-400);font-size:11px">${idx + 1}</td>
              <td style="white-space:nowrap;font-size:12px">${p.date || "&mdash;"}</td>
              <td style="font-weight:700;color:var(--gray-900)">${p.staffName}</td>
              <td><span style="display:inline-block;padding:2px 8px;border-radius:12px;font-size:10.5px;font-weight:700;${badgeStyle}">${secName}</span></td>
              <td style="color:var(--gray-600);font-size:12px">${p.role || "&mdash;"}</td>
              <td style="font-weight:600;font-size:12px">${monthStr} ${p.year}</td>
              <td style="text-align:right;font-weight:800;color:#059669;font-size:13px">&#8358;${Number(p.amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
              <td style="font-size:11.5px;color:var(--gray-700)">${p.method || "&mdash;"}</td>
              <td style="font-size:11px;color:var(--gray-500);max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${p.notes || ''}">${p.notes || "&mdash;"}</td>
              <td style="text-align:center">
                <button class="btn-icon btn-danger" title="Delete Payment Record" onclick="OJSchoolsApp.deleteSalaryPayment('${p.id}', '${(p.staffName || '').replace(/'/g, "\\'")}', '${monthStr} ${p.year}')">
                  <i class="fas fa-trash"></i>
                </button>
              </td>
            </tr>
          `;
        }).join("");
      }
    }

    // 4. Render Staff Directory Table
    const staffCountEl = document.getElementById("sal-staff-count");
    if (staffCountEl) staffCountEl.textContent = allStaff.length;

    const staffTbody = document.getElementById("sal-staff-body");
    if (staffTbody) {
      if (!allStaff.length) {
        staffTbody.innerHTML = '<tr><td colspan="9" class="empty-cell">No staff enrolled yet. Click &ldquo;Add Staff&rdquo; to register teachers and personnel.</td></tr>';
      } else {
        staffTbody.innerHTML = allStaff.map((s, idx) => {
          const badgeStyle = SALARY_SECTION_BADGES[s.section] || "background:#f1f5f9;color:#334155";
          const secName = SALARY_SECTION_NAMES[s.section] || s.section;
          const loanBal = Number(s.loanBalance || 0);
          const loanBadge = loanBal > 0
            ? `<span style="background:#fef3c7;color:#92400e;padding:2px 8px;border-radius:12px;font-size:10.5px;font-weight:700">₦${loanBal.toLocaleString()}</span>`
            : `<span style="color:#059669;font-size:11px">None</span>`;
          return `
            <tr>
              <td style="color:var(--gray-400);font-size:11px">${idx + 1}</td>
              <td style="font-weight:700;color:var(--gray-900)">${s.name}</td>
              <td><span style="display:inline-block;padding:2px 8px;border-radius:12px;font-size:10.5px;font-weight:700;${badgeStyle}">${secName}</span></td>
              <td style="color:var(--gray-700);font-size:12px">${s.role || "&mdash;"}</td>
              <td style="text-align:right;font-weight:700;color:var(--gray-800);font-size:12.5px">&#8358;${Number(s.baseSalary || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
              <td style="text-align:right">${loanBadge}</td>
              <td style="font-size:11.5px;color:var(--gray-600)">
                ${s.bank ? `<b>${s.bank}</b> &bull; <span style="font-family:monospace">${s.accountNo || ''}</span>` : '&mdash;'}
              </td>
              <td style="font-size:12px;color:var(--gray-600)">${s.phone || "&mdash;"}</td>
              <td style="text-align:center;white-space:nowrap">
                <button class="btn-icon" style="background:#eff6ff;color:#0284c7" title="Quick Pay Salary" onclick="OJSchoolsApp.openPaySalaryModal('${s.id}')">
                  <i class="fas fa-hand-holding-usd"></i>
                </button>
                <button class="btn-icon" style="background:#fff7ed;color:#ea580c" title="Disburse Loan" onclick="OJSchoolsApp.openDisburseLoanModal('${s.id}')">
                  <i class="fas fa-hand-holding-dollar"></i>
                </button>
                <button class="btn-icon" style="background:#f1f5f9;color:#334155" title="Edit Staff Profile" onclick="OJSchoolsApp.openEditStaffModal('${s.id}')">
                  <i class="fas fa-edit"></i>
                </button>
                <button class="btn-icon btn-danger" title="Delete Staff" onclick="OJSchoolsApp.deleteStaff('${s.id}', '${(s.name || '').replace(/'/g, "\\'")}')">
                  <i class="fas fa-trash"></i>
                </button>
              </td>
            </tr>
          `;
        }).join("");
      }
    }
  }

  function renderSalarySummaryCards(payments, secFilter) {
    const container = document.getElementById("sal-summary-cards");
    if (!container) return;

    const totalPaid = Math.round(payments.reduce((s, p) => s + (Number(p.amount) || 0), 0) * 100) / 100;
    const bySection = { primary: 0, junior: 0, senior: 0, general: 0 };
    payments.forEach(p => {
      const sec = p.section || "general";
      bySection[sec] = (bySection[sec] || 0) + (Number(p.amount) || 0);
    });

    const cards = [
      {
        label: "Total Salaries Paid",
        amount: totalPaid,
        sub: `${payments.length} payment voucher(s)`,
        color: "#059669",
        bg: "#ecfdf5",
        icon: "fas fa-money-bill-wave"
      },
      {
        label: "Primary School Salaries",
        amount: bySection.primary,
        sub: "&darr; Deducted from Primary Revenue",
        color: "#16a34a",
        bg: "#f0fdf4",
        icon: "fas fa-child"
      },
      {
        label: "Junior College Salaries",
        amount: bySection.junior,
        sub: "&darr; Deducted from Junior Revenue",
        color: "#0284c7",
        bg: "#f0f9ff",
        icon: "fas fa-school"
      },
      {
        label: "Senior College Salaries",
        amount: bySection.senior,
        sub: "&darr; Deducted from Senior Revenue",
        color: "#7c3aed",
        bg: "#faf5ff",
        icon: "fas fa-graduation-cap"
      },
      {
        label: "General / Admin Salaries",
        amount: bySection.general,
        sub: "&darr; Central Operations Overhead",
        color: "#d97706",
        bg: "#fffbeb",
        icon: "fas fa-building"
      }
    ];

    container.innerHTML = cards.map(c => `
      <div class="stat-card" style="border-left:4px solid ${c.color}">
        <div class="stat-icon" style="background:${c.bg};color:${c.color}"><i class="${c.icon}"></i></div>
        <div style="flex:1;min-width:0">
          <div class="stat-value" style="font-size:16px">&#8358;${c.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
          <div class="stat-label" style="font-weight:700;color:var(--gray-800)">${c.label}</div>
          <div style="font-size:10px;color:var(--gray-500);margin-top:2px">${c.sub}</div>
        </div>
      </div>
    `).join("");
  }

  function resetSalaryFilters() {
    const sec = document.getElementById("sal-filter-section");
    if (sec) sec.value = "All";
    const month = document.getElementById("sal-filter-month");
    if (month) month.value = "All";
    const year = document.getElementById("sal-filter-year");
    if (year) year.value = new Date().getFullYear();
    const search = document.getElementById("sal-filter-search");
    if (search) search.value = "";
    loadSalaryTab();
  }

  function openAddStaffModal() {
    const titleEl = document.getElementById("staff-modal-title");
    if (titleEl) titleEl.innerHTML = '<i class="fas fa-user-plus" style="color:#059669"></i> Add Staff Member';
    document.getElementById("staff-edit-id").value = "";
    document.getElementById("staff-name").value = "";
    document.getElementById("staff-section").value = "primary";
    document.getElementById("staff-role").value = "";
    document.getElementById("staff-base-salary").value = "";
    document.getElementById("staff-bank").value = "";
    document.getElementById("staff-account-no").value = "";
    document.getElementById("staff-phone").value = "";
    openModal("modal-add-staff");
  }

  function openEditStaffModal(staffId) {
    const staff = OJSchoolsDB.getStaffById(staffId);
    if (!staff) return showAlert("Staff record not found.", "error");

    const titleEl = document.getElementById("staff-modal-title");
    if (titleEl) titleEl.innerHTML = '<i class="fas fa-edit" style="color:#0284c7"></i> Edit Staff Member Profile';
    document.getElementById("staff-edit-id").value = staff.id;
    document.getElementById("staff-name").value = staff.name || "";
    document.getElementById("staff-section").value = staff.section || "general";
    document.getElementById("staff-role").value = staff.role || "";
    document.getElementById("staff-base-salary").value = staff.baseSalary || "";
    document.getElementById("staff-bank").value = staff.bank || "";
    document.getElementById("staff-account-no").value = staff.accountNo || "";
    document.getElementById("staff-phone").value = staff.phone || "";
    openModal("modal-add-staff");
  }

  function saveStaff() {
    const id = document.getElementById("staff-edit-id").value;
    const name = (document.getElementById("staff-name").value || "").trim();
    const section = document.getElementById("staff-section").value;
    const role = (document.getElementById("staff-role").value || "").trim();
    const baseSalary = parseFloat(document.getElementById("staff-base-salary").value) || 0;
    const bank = (document.getElementById("staff-bank").value || "").trim();
    const accountNo = (document.getElementById("staff-account-no").value || "").trim();
    const phone = (document.getElementById("staff-phone").value || "").trim();

    if (!name) return showAlert("Please enter the staff member's full name.", "warning");
    if (!role) return showAlert("Please enter the staff member's role or designation.", "warning");

    const fields = { name, section, role, baseSalary, bank, accountNo, phone };

    if (id) {
      OJSchoolsDB.updateStaff(id, fields);
      showToast("Staff profile updated successfully.", "success");
    } else {
      OJSchoolsDB.addStaff(fields);
      showToast("Staff member enrolled successfully.", "success");
    }

    closeModal("modal-add-staff");
    loadSalaryTab();
  }

  function deleteStaff(id, name) {
    showConfirm(`Are you sure you want to delete staff member "${name}"? Existing recorded salary disbursement history will remain intact.`, () => {
      OJSchoolsDB.deleteStaff(id);
      showToast("Staff record removed.", "info");
      loadSalaryTab();
    });
  }

  function openPaySalaryModal(preselectedStaffId = null) {
    const staffList = OJSchoolsDB.getStaff();
    const selectEl = document.getElementById("sal-pay-staff");
    if (!selectEl) return;

    selectEl.innerHTML = '<option value="">-- Select Staff Member --</option>' +
      staffList.map(s => {
        const secLabel = SALARY_SECTION_NAMES[s.section] || s.section;
        return `<option value="${s.id}" data-section="${s.section}" data-role="${s.role || ''}" data-salary="${s.baseSalary || 0}" data-loan="${s.loanBalance || 0}">${s.name} (${secLabel} &bull; ${s.role || 'Staff'})</option>`;
      }).join("");

    if (preselectedStaffId) {
      selectEl.value = preselectedStaffId;
      onSalaryStaffSelect();
    } else {
      document.getElementById("sal-pay-section").value = "primary";
      document.getElementById("sal-pay-role").value = "";
      document.getElementById("sal-pay-amount").value = "";
    }

    // Default month to current month, date to today
    const now = new Date();
    document.getElementById("sal-pay-month").value = String(now.getMonth() + 1);
    document.getElementById("sal-pay-year").value = String(now.getFullYear());
    document.getElementById("sal-pay-date").value = now.toISOString().split("T")[0];
    document.getElementById("sal-pay-notes").value = "";

    // Reset loan UI
    const banner = document.getElementById("sal-loan-banner");
    const loanRow = document.getElementById("sal-loan-deduction-row");
    const deductEl = document.getElementById("sal-pay-loan-deduction");
    if (banner) banner.style.display = "none";
    if (loanRow) loanRow.style.display = "none";
    if (deductEl) deductEl.value = "0";

    openModal("modal-pay-salary");
  }

  function onSalaryStaffSelect() {
    const selectEl = document.getElementById("sal-pay-staff");
    const opt = selectEl?.options[selectEl.selectedIndex];
    if (!opt || !opt.value) return;

    const sec = opt.getAttribute("data-section") || "general";
    const role = opt.getAttribute("data-role") || "";
    const salary = opt.getAttribute("data-salary") || "";
    const loanBal = parseFloat(opt.getAttribute("data-loan") || "0") || 0;

    const secEl = document.getElementById("sal-pay-section");
    if (secEl) secEl.value = sec;

    const roleEl = document.getElementById("sal-pay-role");
    if (roleEl) roleEl.value = role;

    const amtEl = document.getElementById("sal-pay-amount");
    if (amtEl && salary && Number(salary) > 0) amtEl.value = salary;

    // Show/hide loan banner
    const banner = document.getElementById("sal-loan-banner");
    const bannerText = document.getElementById("sal-loan-banner-text");
    const loanRow = document.getElementById("sal-loan-deduction-row");
    const deductEl = document.getElementById("sal-pay-loan-deduction");

    if (loanBal > 0) {
      if (banner) banner.style.display = "block";
      if (bannerText) bannerText.textContent = `Outstanding loan balance: ₦${loanBal.toLocaleString("en-NG", { minimumFractionDigits: 2 })}. Enter a deduction amount below to begin repayment.`;
      if (loanRow) loanRow.style.display = "flex";
      if (deductEl) deductEl.value = "";
    } else {
      if (banner) banner.style.display = "none";
      if (loanRow) loanRow.style.display = "none";
      if (deductEl) deductEl.value = "0";
    }

    _updateSalaryNetPreview();
  }

  function _updateSalaryNetPreview() {
    const amount = parseFloat(document.getElementById("sal-pay-amount")?.value) || 0;
    const deduction = parseFloat(document.getElementById("sal-pay-loan-deduction")?.value) || 0;
    const net = Math.max(0, amount - deduction);
    const previewEl = document.getElementById("sal-net-pay-value");
    if (previewEl) previewEl.textContent = `₦${net.toLocaleString("en-NG", { minimumFractionDigits: 2 })}`;
    // Show net pay preview if loan deduction row is visible
    const loanRow = document.getElementById("sal-loan-deduction-row");
    if (loanRow && loanRow.style.display !== "none") {
      const netPreview = document.getElementById("sal-net-pay-preview");
      if (netPreview) netPreview.style.display = "block";
    }
  }

  function saveSalaryPayment() {
    const staffSelect = document.getElementById("sal-pay-staff");
    const staffId = staffSelect?.value;
    const opt = staffSelect?.options[staffSelect.selectedIndex];
    if (!staffId || !opt) return showAlert("Please select a staff member to record salary payment.", "warning");

    const staffName = opt.text.split(" (")[0].trim();
    const section = document.getElementById("sal-pay-section").value;
    const role = (document.getElementById("sal-pay-role").value || "").trim();
    const month = document.getElementById("sal-pay-month").value;
    const year = document.getElementById("sal-pay-year").value;
    const amount = parseFloat(document.getElementById("sal-pay-amount").value);
    const method = document.getElementById("sal-pay-method").value;
    const date = document.getElementById("sal-pay-date").value;
    const notes = (document.getElementById("sal-pay-notes").value || "").trim();

    if (!amount || amount <= 0) return showAlert("Please enter a valid salary payment amount greater than zero.", "warning");
    if (!date) return showAlert("Please select the payment date.", "warning");

    // Optional duplicate payment check
    const existing = OJSchoolsDB.getSalaryPayments({ staffId, month, year });
    if (existing.length > 0) {
      const monthName = SALARY_MONTH_NAMES[month] || month;
      if (!confirm(`Warning: A salary payment for ${staffName} for ${monthName} ${year} already exists (₦${existing[0].amount.toLocaleString()}). Record another payment anyway?`)) {
        return;
      }
    }

    const loanDeduction = parseFloat(document.getElementById("sal-pay-loan-deduction")?.value) || 0;

    const payment = OJSchoolsDB.addSalaryPayment({
      staffId,
      staffName,
      section,
      role,
      month,
      year,
      amount,
      method,
      date,
      notes,
      loanDeduction
    });

    const monthName = SALARY_MONTH_NAMES[month] || month;
    const loanMsg = loanDeduction > 0 ? ` | Loan repayment: ₦${loanDeduction.toLocaleString()}` : "";
    showToast(`Salary payment of ₦${amount.toLocaleString()} recorded for ${staffName} (${monthName} ${year}) & deducted from ${SALARY_SECTION_NAMES[section] || section} revenue.${loanMsg}`, "success");
    closeModal("modal-pay-salary");
    loadSalaryTab();
  }

  function deleteSalaryPayment(id, staffName, period) {
    showConfirm(`Are you sure you want to delete the salary payment for ${staffName} (${period})? The linked expense deduction will also be reversed.`, () => {
      OJSchoolsDB.deleteSalaryPayment(id);
      showToast("Salary payment record deleted and expense reversed.", "info");
      loadSalaryTab();
    });
  }

  function openDisburseLoanModal(preselectedStaffId = null) {
    const staffList = OJSchoolsDB.getStaff();
    const selectEl = document.getElementById("loan-staff");
    if (!selectEl) return;

    selectEl.innerHTML = '<option value="">-- Select Staff Member --</option>' +
      staffList.map(s => {
        const secLabel = SALARY_SECTION_NAMES[s.section] || s.section;
        const loanBal = s.loanBalance || 0;
        const loanInfo = loanBal > 0 ? ` | Current Balance: ₦${Number(loanBal).toLocaleString()}` : "";
        return `<option value="${s.id}">${s.name} (${secLabel} · ${s.role || "Staff"}${loanInfo})</option>`;
      }).join("");

    if (preselectedStaffId) selectEl.value = preselectedStaffId;

    const dateEl = document.getElementById("loan-date");
    if (dateEl) dateEl.value = new Date().toISOString().split("T")[0];

    const amtEl = document.getElementById("loan-amount");
    if (amtEl) amtEl.value = "";

    const notesEl = document.getElementById("loan-notes");
    if (notesEl) notesEl.value = "";

    openModal("modal-disburse-loan");
  }

  function saveStaffLoanDisbursement() {
    const staffId = document.getElementById("loan-staff")?.value;
    if (!staffId) return showAlert("Please select a staff member.", "warning");

    const amount = parseFloat(document.getElementById("loan-amount")?.value);
    if (!amount || amount <= 0) return showAlert("Please enter a valid loan amount greater than zero.", "warning");

    const date = document.getElementById("loan-date")?.value;
    if (!date) return showAlert("Please select the disbursement date.", "warning");

    const notes = (document.getElementById("loan-notes")?.value || "").trim();
    const disbursedBy = "Admin";

    try {
      OJSchoolsDB.disburseStaffLoan({ staffId, amount, date, notes, disbursedBy });
      showToast(`Loan of ₦${amount.toLocaleString()} disbursed successfully & logged as school expense.`, "success");
      closeModal("modal-disburse-loan");
      loadSalaryTab();
    } catch (err) {
      showAlert("Error disbursing loan: " + (err.message || err), "error");
    }
  }

  function printSalaryReport() {
    const year = document.getElementById("sal-filter-year")?.value || new Date().getFullYear();
    const section = document.getElementById("sal-filter-section")?.value || "All";
    OJSchoolsReports.printSalaryReport({ year, section });
  }



  // ══════════════════════════════════════════════════════════════════════════
  // RICHVINE PARITY CONTROLLERS (NO CBT)
  // ══════════════════════════════════════════════════════════════════════════

  // ── 1. Class Detail & Batch Clearance ──────────────────────────────────────
  function openClassDetail(className) {
    OJSchoolsApp.currentDetailClass = className;
    const students = OJSchoolsDB.getStudents({ class: className });
    const payments = OJSchoolsDB.getPayments({ class: className });
    const collected = payments.reduce((s, p) => s + Number(p.amount || 0), 0);
    const sec = typeof getSectionByClass === "function" ? getSectionByClass(className) : null;

    _setText("class-detail-title", `${className} — Class Records`);
    _setText("class-detail-section", sec?.name || "");
    _setText("class-detail-count", students.length);
    _setText("class-detail-revenue", currency(collected));

    const tbody = document.getElementById("class-detail-students-body");
    if (tbody) {
      tbody.innerHTML = students.length ? students.map(s => {
        const bal = OJSchoolsDB.getStudentBalance(s.id);
        return `<tr>
          <td style="font-family:monospace">${s.regNo || "—"}</td>
          <td><b>${s.firstName} ${s.lastName}</b></td>
          <td class="amount-cell">${currency(s.termFee || 0)}</td>
          <td class="amount-cell" style="color:#059669;font-weight:700">${currency(bal ? bal.totalPaid : 0)}</td>
          <td class="amount-cell" style="color:${(bal?.arrearsRemaining || 0) > 0 ? "#b45309" : "#059669"}">${currency(bal ? bal.arrearsRemaining : 0)}</td>
          <td class="amount-cell" style="color:${(bal?.totalOutstanding || 0) > 0 ? "#dc2626" : "#059669"};font-weight:700">${currency(bal ? bal.totalOutstanding : 0)}</td>
          <td>
            <button class="btn-icon" title="Profile" onclick="OJSchoolsApp.closeModal('modal-class-detail');OJSchoolsApp.openStudentProfile('${s.id}')"><i class="fas fa-user"></i></button>
            <button class="btn-icon" title="Record Payment" onclick="OJSchoolsApp.closeModal('modal-class-detail');OJSchoolsApp.openAddPaymentModal('${s.id}')"><i class="fas fa-receipt"></i></button>
            <button class="btn-icon" title="Edit Student" onclick="OJSchoolsApp.closeModal('modal-class-detail');OJSchoolsApp.openEditStudentModal('${s.id}')"><i class="fas fa-pen"></i></button>
          </td>
        </tr>`;
      }).join("") : `<tr><td colspan="7" class="empty-cell">No learners enrolled in ${className} yet.</td></tr>`;
    }
    openModal("modal-class-detail");
  }

  function toggleSelectAllClearance(checked) {
    document.querySelectorAll(".clearance-chk").forEach(chk => { chk.checked = !!checked; });
    const m = document.getElementById("clearance-master-chk");
    if (m) m.checked = !!checked;
    updateClearanceSelectionCount();
  }

  function selectClearedOnly() {
    document.querySelectorAll(".clearance-chk").forEach(chk => { chk.checked = chk.getAttribute("data-cleared") === "1"; });
    updateClearanceSelectionCount();
  }

  function selectPendingOnly() {
    document.querySelectorAll(".clearance-chk").forEach(chk => { chk.checked = chk.getAttribute("data-cleared") === "0"; });
    updateClearanceSelectionCount();
  }

  function _getSelectedClearanceStudents(defaultSelector) {
    let chks = Array.from(document.querySelectorAll(".clearance-chk:checked"));
    if (!chks.length && defaultSelector) {
      chks = Array.from(document.querySelectorAll(defaultSelector));
      chks.forEach(c => { c.checked = true; });
      updateClearanceSelectionCount();
    }
    if (!chks.length) {
      chks = Array.from(document.querySelectorAll(".clearance-chk"));
      chks.forEach(c => { c.checked = true; });
      updateClearanceSelectionCount();
    }
    return chks.map(c => OJSchoolsDB.getStudentById(c.value)).filter(Boolean);
  }

  function printSelectedClearancePasses() {
    const students = _getSelectedClearanceStudents('.clearance-chk[data-cleared="1"]');
    if (!students.length) return showAlert("No learners available to print clearance passes.", "warning");
    OJSchoolsReports.printExamClearancePasses(students);
  }

  function printSelectedFeeReminders() {
    const students = _getSelectedClearanceStudents('.clearance-chk[data-cleared="0"]');
    if (!students.length) return showAlert("No learners available to print fee reminders.", "warning");
    OJSchoolsReports.printFeeReminders(students);
  }

  // ── 2. Edit Modals (Student, Payment, Expense) ─────────────────────────────
  function openEditStudentModal(studentId) {
    const s = OJSchoolsDB.getStudentById(studentId);
    if (!s) return showToast("Learner not found.", "error");
    _setVal("edit-s-id", s.id);
    _setVal("edit-s-firstname", s.firstName || "");
    _setVal("edit-s-lastname", s.lastName || "");
    _setVal("edit-s-gender", s.gender || "Male");
    _setVal("edit-s-dob", s.dob || "");
    _setVal("edit-s-parent-name", s.parentName || "");
    _setVal("edit-s-parent-phone", s.parentPhone || "");
    _setVal("edit-s-parent-email", s.parentEmail || "");
    _setVal("edit-s-address", s.address || "");
    _setVal("edit-s-status", s.status || "Active");
    _setVal("edit-s-term-fee", formatAmount(s.termFee || 0, true));
    _setVal("edit-s-next-term-fee", s.nextTermFee ? formatAmount(s.nextTermFee, true) : "");
    _setVal("edit-s-arrears", formatAmount(s.arrears || 0, true));

    const classSel = document.getElementById("edit-s-class");
    if (classSel) {
      classSel.innerHTML = "";
      Object.values(SCHOOL_SECTIONS || {}).forEach(sec => {
        const og = document.createElement("optgroup");
        og.label = sec.name;
        (sec.classes || []).forEach(cls => {
          const opt = document.createElement("option");
          opt.value = cls; opt.textContent = cls;
          if (cls === s.currentClass) opt.selected = true;
          og.appendChild(opt);
        });
        classSel.appendChild(og);
      });
    }
    bindCurrencyInput(document.getElementById("edit-s-term-fee"));
    bindCurrencyInput(document.getElementById("edit-s-next-term-fee"));
    bindCurrencyInput(document.getElementById("edit-s-arrears"));
    openModal("modal-edit-student");
  }

  function handleEditStudentSubmit(e) {
    if (e) e.preventDefault();
    const id = document.getElementById("edit-s-id")?.value;
    const fields = {
      firstName: document.getElementById("edit-s-firstname")?.value?.trim() || "",
      lastName: document.getElementById("edit-s-lastname")?.value?.trim() || "",
      gender: document.getElementById("edit-s-gender")?.value || "Male",
      dob: document.getElementById("edit-s-dob")?.value || "",
      currentClass: document.getElementById("edit-s-class")?.value || "",
      status: document.getElementById("edit-s-status")?.value || "Active",
      termFee: parseAmount(document.getElementById("edit-s-term-fee")?.value),
      nextTermFee: document.getElementById("edit-s-next-term-fee")?.value?.trim() ? parseAmount(document.getElementById("edit-s-next-term-fee").value) : null,
      arrears: parseAmount(document.getElementById("edit-s-arrears")?.value),
      parentName: document.getElementById("edit-s-parent-name")?.value?.trim() || "",
      parentPhone: document.getElementById("edit-s-parent-phone")?.value?.trim() || "",
      parentEmail: document.getElementById("edit-s-parent-email")?.value?.trim() || "",
      address: document.getElementById("edit-s-address")?.value?.trim() || ""
    };
    if (!fields.firstName || !fields.lastName || !fields.currentClass) {
      return showAlert("First name, last name, and class are required.", "warning");
    }
    OJSchoolsDB.updateStudent(id, fields);
    closeModal("modal-edit-student");
    refreshCurrentTab();
    if (currentTab !== "dashboard") loadDashboard();
    showToast(`Profile updated for ${fields.firstName} ${fields.lastName}`, "success");
  }

  function openEditPaymentModal(paymentId) {
    const p = (OJSchoolsDB.getPayments() || []).find(x => x.id === paymentId);
    if (!p) return showToast("Payment record not found.", "error");
    _setVal("edit-pay-id", p.id);
    _setText("edit-pay-student-info", `${p.studentName || ""} · ${p.studentClass || ""} · ${p.receiptNumber || p.receiptNo || p.id}`);
    _setVal("edit-pay-amount", formatAmount(p.amount || 0, true));
    _setVal("edit-pay-date", p.date || "");
    _setVal("edit-pay-method", p.method || p.paymentMethod || "Bank Transfer");
    _setVal("edit-pay-term", p.term || "1st Term");
    _setVal("edit-pay-reference", p.reference || "");
    _setVal("edit-pay-description", p.notes || p.description || "");
    const catSel = document.getElementById("edit-pay-category");
    if (catSel) {
      const cats = OJSchoolsDB.getFeeCategories ? OJSchoolsDB.getFeeCategories() : [];
      catSel.innerHTML = cats.map(c => `<option value="${c.id}" ${c.id === p.category ? "selected" : ""}>${c.name}</option>`).join("");
    }
    bindCurrencyInput(document.getElementById("edit-pay-amount"));
    openModal("modal-edit-payment");
  }

  function handleEditPaymentSubmit(e) {
    if (e) e.preventDefault();
    const id = document.getElementById("edit-pay-id")?.value;
    const catSel = document.getElementById("edit-pay-category");
    const catId = catSel?.value || "school_fees";
    const catName = catSel?.options[catSel.selectedIndex]?.text || "Tuition / School Fees";
    const method = document.getElementById("edit-pay-method")?.value || "Bank Transfer";
    const amount = parseAmount(document.getElementById("edit-pay-amount")?.value);
    const date = document.getElementById("edit-pay-date")?.value;
    if (!amount || amount <= 0) return showAlert("Enter a valid payment amount.", "warning");
    if (!date) return showAlert("Enter a valid date.", "warning");

    OJSchoolsDB.updatePayment(id, {
      amount,
      category: catId,
      categoryName: catName,
      method,
      paymentMethod: method,
      date,
      term: document.getElementById("edit-pay-term")?.value || "1st Term",
      reference: document.getElementById("edit-pay-reference")?.value?.trim() || "",
      notes: document.getElementById("edit-pay-description")?.value?.trim() || "",
      description: document.getElementById("edit-pay-description")?.value?.trim() || ""
    });
    closeModal("modal-edit-payment");
    refreshCurrentTab();
    if (currentTab !== "dashboard") loadDashboard();
    showToast("Payment record updated successfully.", "success");
  }

  function openEditExpenseModal(expenseId) {
    const exp = (OJSchoolsDB.getExpenses() || []).find(e => e.id === expenseId);
    if (!exp) return showToast("Expense record not found.", "error");
    _setVal("edit-exp-id", exp.id);
    _setText("edit-exp-meta-info", `${exp.id} · Logged on ${exp.date || "—"}`);
    _setVal("edit-exp-desc", exp.title || exp.description || "");
    _setVal("edit-exp-cat", exp.category || "Others");
    _setVal("edit-exp-section", exp.section || exp.account || "general");
    _setVal("edit-exp-amount", formatAmount(exp.amount || 0, true));
    _setVal("edit-exp-date", exp.date || "");
    _setVal("edit-exp-period", exp.period || "one_time");
    _setVal("edit-exp-method", exp.method || exp.paymentMethod || "Bank Transfer");
    _setVal("edit-exp-notes", exp.notes || "");
    bindCurrencyInput(document.getElementById("edit-exp-amount"));
    openModal("modal-edit-expense");
  }

  function handleEditExpenseSubmit(e) {
    if (e) e.preventDefault();
    const id = document.getElementById("edit-exp-id")?.value;
    const desc = document.getElementById("edit-exp-desc")?.value?.trim() || "";
    const amount = parseAmount(document.getElementById("edit-exp-amount")?.value);
    const date = document.getElementById("edit-exp-date")?.value;
    if (!desc || !amount || amount <= 0 || !date) {
      return showAlert("Description, valid amount, and date are required.", "warning");
    }
    const sec = document.getElementById("edit-exp-section")?.value || "general";
    const method = document.getElementById("edit-exp-method")?.value || "Bank Transfer";
    OJSchoolsDB.updateExpense(id, {
      title: desc,
      description: desc,
      category: document.getElementById("edit-exp-cat")?.value || "Others",
      section: sec,
      account: sec,
      amount,
      date,
      period: document.getElementById("edit-exp-period")?.value || "one_time",
      method,
      paymentMethod: method,
      notes: document.getElementById("edit-exp-notes")?.value?.trim() || ""
    });
    closeModal("modal-edit-expense");
    refreshCurrentTab();
    if (currentTab !== "dashboard") loadDashboard();
    showToast("Expense record corrected successfully.", "success");
  }

  // ── 3. Next-Term Fee Bills & Roster Worksheet ─────────────────────────────
  function onClsReportSectionChange() {
    const sec = document.getElementById("cls-report-section")?.value || "All";
    const el = document.getElementById("cls-report-class");
    if (!el) return;
    const classes = OJSchoolsDB.getClasses ? OJSchoolsDB.getClasses(sec === "All" ? null : sec) : [];
    el.innerHTML = `<option value="All">All Classes</option>` + classes.map(c => `<option value="${c.name}">${c.name}</option>`).join("");
  }

  function onFeeNoticeTargetChange() {
    const target = document.getElementById("fn-target-scope")?.value || "class";
    const secWrap = document.getElementById("fn-section-wrap");
    const clsWrap = document.getElementById("fn-class-wrap");
    const stuGroup = document.getElementById("fn-student-group");
    if (secWrap) secWrap.style.display = target === "class" ? "" : "none";
    if (clsWrap) clsWrap.style.display = target === "class" ? "" : "none";
    if (stuGroup) stuGroup.style.display = target === "student" ? "" : "none";
    renderFeeNoticeRoster();
  }

  function _populateFeeNoticeStudentSelect() {
    const sel = document.getElementById("fn-student-select");
    if (!sel) return;
    const cur = sel.value;
    const students = OJSchoolsDB.getStudents().filter(s => s.status === "Active");
    sel.innerHTML = `<option value="">-- Choose Learner --</option>` + students.map(s => `<option value="${s.id}" ${s.id === cur ? "selected" : ""}>${s.firstName} ${s.lastName} (${s.regNo}) - ${s.currentClass}</option>`).join("");
  }

  function onFeeNoticeSectionChange() {
    const sec = document.getElementById("fn-section-filter")?.value || "All";
    const el = document.getElementById("fn-class-filter");
    if (el) {
      const classes = OJSchoolsDB.getClasses ? OJSchoolsDB.getClasses(sec === "All" ? null : sec) : [];
      el.innerHTML = `<option value="All">All Classes</option>` + classes.map(c => `<option value="${c.name}">${c.name}</option>`).join("");
    }
    renderFeeNoticeRoster();
  }

  function onFeeNoticeClassChange() {
    renderFeeNoticeRoster();
  }

  function addAdditionalFeeRow(defaultName = "", defaultAmount = 0) {
    const container = document.getElementById("fn-additional-fees-container");
    if (!container) return;
    const div = document.createElement("div");
    div.className = "fn-additional-fee-row";
    div.style.cssText = "display:flex;gap:8px;align-items:center;background:#fff;border:1px solid #cbd5e1;border-radius:6px;padding:6px 10px;flex-wrap:wrap";
    div.innerHTML = `
      <input type="text" class="form-control fn-fee-item-name" placeholder="Fee item label" value="${String(defaultName).replace(/"/g, "&quot;")}" style="flex:2;min-width:160px" oninput="OJSchoolsApp.updateAdditionalFeesSummary()">
      <input type="number" class="form-control fn-fee-item-amount" placeholder="₦ Amount" value="${defaultAmount > 0 ? defaultAmount : ""}" min="0" step="500" style="flex:1;min-width:110px" oninput="OJSchoolsApp.updateAdditionalFeesSummary()">
      <button type="button" class="btn-icon btn-danger" onclick="OJSchoolsApp.removeAdditionalFeeRow(this)"><i class="fas fa-trash"></i></button>`;
    container.appendChild(div);
    updateAdditionalFeesSummary();
  }

  function removeAdditionalFeeRow(btn) {
    btn.closest(".fn-additional-fee-row")?.remove();
    updateAdditionalFeesSummary();
  }

  function _getAdditionalFeeItems() {
    const items = [];
    document.querySelectorAll(".fn-additional-fee-row").forEach(row => {
      const label = (row.querySelector(".fn-fee-item-name")?.value || "").trim();
      const amount = parseFloat(row.querySelector(".fn-fee-item-amount")?.value || "0") || 0;
      if (label && amount > 0) items.push({ label, name: label, amount });
    });
    return items;
  }

  function updateAdditionalFeesSummary() {
    const items = _getAdditionalFeeItems();
    const sum = items.reduce((s, i) => s + i.amount, 0);
    _setText("fn-additional-fees-subtotal", `Additional Levies: ${currency(sum)} (${items.length} item${items.length === 1 ? "" : "s"})`);
    document.querySelectorAll(".fn-student-fee-input").forEach(onRosterFeeInput);
  }

  function _getFilteredFeeNoticeStudents() {
    const target = document.getElementById("fn-target-scope")?.value || "class";
    const sec = document.getElementById("fn-section-filter")?.value || "All";
    const cls = document.getElementById("fn-class-filter")?.value || "All";
    const sid = document.getElementById("fn-student-select")?.value || "";
    let list = OJSchoolsDB.getStudents().filter(s => s.status === "Active");
    if (target === "student") list = sid ? list.filter(s => s.id === sid) : [];
    else if (target === "class") {
      if (sec !== "All") list = list.filter(s => s.section === sec);
      if (cls !== "All") list = list.filter(s => s.currentClass === cls);
    }
    return list;
  }

  function renderFeeNoticeRoster() {
    const tbody = document.getElementById("fn-roster-tbody");
    if (!tbody) return;
    const students = _getFilteredFeeNoticeStudents();
    _setText("fn-roster-count", `${students.length} Learner${students.length === 1 ? "" : "s"}`);
    if (!students.length) {
      tbody.innerHTML = `<tr><td colspan="7" class="empty-cell">No learners match the selected scope.</td></tr>`;
      return;
    }
    const extraTotal = _getAdditionalFeeItems().reduce((s, i) => s + i.amount, 0);
    tbody.innerHTML = students.map((s, idx) => {
      const bal = OJSchoolsDB.getStudentBalance(s.id);
      const arrears = bal ? bal.totalOutstanding : (Number(s.arrears) || 0);
      const nextFee = s.nextTermFee != null ? Number(s.nextTermFee) : (Number(s.termFee) || 0);
      const tot = nextFee + arrears + extraTotal;
      return `<tr>
        <td>${idx + 1}</td>
        <td><b>${s.firstName} ${s.lastName}</b><br><small style="color:var(--gray-400)">${s.regNo}</small></td>
        <td>${s.currentClass}</td>
        <td style="text-align:right">${currency(s.termFee || 0)}</td>
        <td style="text-align:right"><input type="number" class="form-control fn-student-fee-input" data-student-id="${s.id}" data-arrears="${arrears}" value="${nextFee}" min="0" step="500" style="width:115px;text-align:right;margin-left:auto" oninput="OJSchoolsApp.onRosterFeeInput(this)"></td>
        <td style="text-align:right;color:${arrears > 0 ? "#dc2626" : "#059669"}">${currency(arrears)}</td>
        <td style="text-align:right;font-weight:800" id="fn-row-total-${s.id}">${currency(tot)}</td>
      </tr>`;
    }).join("");
  }

  function onRosterFeeInput(inp) {
    if (!inp) return;
    const sid = inp.getAttribute("data-student-id");
    const arrears = parseFloat(inp.getAttribute("data-arrears") || "0") || 0;
    const fee = parseFloat(inp.value || "0") || 0;
    const extraTotal = _getAdditionalFeeItems().reduce((s, i) => s + i.amount, 0);
    _setText(`fn-row-total-${sid}`, currency(fee + arrears + extraTotal));
  }

  function applyBatchNextTermFee() {
    const val = parseFloat(document.getElementById("fn-batch-fee-val")?.value || "0");
    if (isNaN(val) || val < 0) return showAlert("Enter a valid batch fee.", "warning");
    const inputs = document.querySelectorAll(".fn-student-fee-input");
    if (!inputs.length) return showAlert("No learners displayed in worksheet.", "info");
    inputs.forEach(inp => { inp.value = val; onRosterFeeInput(inp); });
    showToast(`Applied ${currency(val)} to ${inputs.length} learner(s).`, "success");
  }

  function printSingleStudentBill(studentId) {
    const student = OJSchoolsDB.getStudentById(studentId);
    if (!student) return showToast("Learner not found.", "error");
    const cfg = OJSchoolsDB.getConfig ? OJSchoolsDB.getConfig() : {};
    const termLabel = `${document.getElementById("fn-next-term")?.value || "2nd Term"} ${document.getElementById("fn-next-session")?.value || cfg.currentSession || "2026/2027"}`;
    const deadlineDate = document.getElementById("fn-resumption-date")?.value || "Resumption Week";
    OJSchoolsReports.printFeeNotices([student], {
      termLabel,
      deadlineDate,
      additionalFees: _getAdditionalFeeItems(),
      includeCleared: true,
      bank: {
        bankName: document.getElementById("fn-bank-name")?.value || cfg.bankName,
        accountName: document.getElementById("fn-bank-acct-name")?.value || cfg.accountName,
        accountNumber: document.getElementById("fn-bank-acct-no")?.value || cfg.accountNumber
      }
    });
  }

  function generateFeeNotices() {
    const baseStudents = _getFilteredFeeNoticeStudents();
    if (!baseStudents.length) return showAlert("Select at least one active learner.", "warning");
    const cfg = OJSchoolsDB.getConfig ? OJSchoolsDB.getConfig() : {};
    const bankName = (document.getElementById("fn-bank-name")?.value || cfg.bankName || "").trim();
    const accountName = (document.getElementById("fn-bank-acct-name")?.value || cfg.accountName || "").trim();
    const accountNumber = (document.getElementById("fn-bank-acct-no")?.value || cfg.accountNumber || "").trim();
    if (OJSchoolsDB.updateConfig && (bankName || accountName || accountNumber)) {
      OJSchoolsDB.updateConfig({ bankName, accountName, accountNumber });
    }
    const prepared = baseStudents.map(s => {
      const inp = document.querySelector(`.fn-student-fee-input[data-student-id="${s.id}"]`);
      const customNextFee = inp ? (parseFloat(inp.value) || 0) : (s.nextTermFee ?? s.termFee ?? 0);
      if (inp && Number(s.nextTermFee) !== customNextFee) {
        OJSchoolsDB.updateStudent(s.id, { nextTermFee: customNextFee });
      }
      return { ...s, customNextFee };
    });
    const termLabel = `${document.getElementById("fn-next-term")?.value || "2nd Term"} ${document.getElementById("fn-next-session")?.value || cfg.currentSession || "2026/2027"}`;
    const deadlineDate = document.getElementById("fn-resumption-date")?.value || "Resumption Week";
    OJSchoolsReports.printFeeNotices(prepared, {
      termLabel,
      deadlineDate,
      additionalFees: _getAdditionalFeeItems(),
      includeCleared: true,
      bank: { bankName, accountName, accountNumber }
    });
  }

  // ── 4. Bulk CSV Payments Import & Full JSON Backup/Restore ────────────────
  let _bulkCsvRows = [];

  function openBulkPaymentImport() {
    _bulkCsvRows = [];
    const prev = document.getElementById("bulk-csv-preview"); if (prev) prev.style.display = "none";
    const btn = document.getElementById("bulk-import-confirm-btn"); if (btn) btn.style.display = "none";
    const txt = document.getElementById("bulk-csv-text"); if (txt) txt.value = "";
    openModal("modal-bulk-payment-import");
  }

  function downloadPaymentCsvTemplate() {
    const students = OJSchoolsDB.getStudents().slice(0, 3);
    let csv = "Date,RegNo,Amount,Category,Method,Reference,Description\n";
    if (students.length) {
      students.forEach((s, i) => {
        csv += `2026-10-${String(15 + i).padStart(2, "0")},${s.regNo || s.id},${s.termFee || 35000},school_fees,Cash,,Tuition installment\n`;
      });
    } else {
      csv += "2026-10-15,OJS/2026/001,35000,school_fees,Cash,,\n";
    }
    OJSchoolsReports.triggerDownload(csv, "OJ_Schools_Bulk_Payment_Template.csv");
  }

  function loadBulkCsvFile(event) {
    const file = event?.target?.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      _setVal("bulk-csv-text", ev.target.result || "");
      showToast("CSV loaded. Click Preview CSV to validate.", "success");
    };
    reader.readAsText(file);
  }

  function parseBulkCsv() {
    const raw = (document.getElementById("bulk-csv-text")?.value || "").trim();
    if (!raw) return showAlert("Paste or upload CSV data first.", "warning");
    const students = OJSchoolsDB.getStudents();
    const lines = raw.split(/\r?\n/);
    const rows = [], errors = [];
    lines.forEach((lineRaw, idx) => {
      const line = lineRaw.trim();
      if (!line || line.startsWith("#") || line.toLowerCase().startsWith("date,regno")) return;
      const cols = line.split(",").map(c => c.trim().replace(/^"|"$/g, ""));
      const [date, ident, amtRaw, cat = "school_fees", method = "Cash", reference = "", description = ""] = cols;
      const amount = parseAmount(amtRaw);
      const q = (ident || "").toLowerCase();
      const stu = students.find(s => (s.regNo || "").toLowerCase() === q || (s.id || "").toLowerCase() === q || `${s.firstName} ${s.lastName}`.toLowerCase() === q);
      if (!stu) { errors.push(`Line ${idx + 1}: Learner "${ident}" not found.`); return; }
      if (!amount || amount <= 0) { errors.push(`Line ${idx + 1}: Invalid amount "${amtRaw}".`); return; }
      rows.push({ date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : new Date().toISOString().split("T")[0], student: stu, amount, category: cat, method, reference, description });
    });
    _bulkCsvRows = rows;
    const prev = document.getElementById("bulk-csv-preview"); if (prev) prev.style.display = "block";
    const errDiv = document.getElementById("bulk-csv-errors");
    if (errDiv) { errDiv.style.display = errors.length ? "block" : "none"; errDiv.innerHTML = errors.join("<br>"); }
    _setText("bulk-csv-summary", `${rows.length} valid row(s) totalling ${currency(rows.reduce((s, r) => s + r.amount, 0))}`);
    const tbody = document.getElementById("bulk-csv-preview-body");
    if (tbody) {
      tbody.innerHTML = rows.map((r, i) => `<tr><td>${i + 1}</td><td>${r.date}</td><td>${r.student.firstName} ${r.student.lastName}</td><td>${r.category}</td><td>${currency(r.amount)}</td><td style="color:#059669;font-weight:700">Ready</td></tr>`).join("");
    }
    const btn = document.getElementById("bulk-import-confirm-btn");
    if (btn) btn.style.display = rows.length ? "inline-flex" : "none";
    _setText("bulk-import-confirm-label", `Import ${rows.length} Payment(s)`);
  }

  function confirmBulkImport() {
    if (!_bulkCsvRows.length) return;
    _bulkCsvRows.forEach(r => {
      OJSchoolsDB.savePayment({
        studentId: r.student.id,
        date: r.date,
        method: r.method,
        reference: r.reference,
        notes: r.description,
        items: [{ category: r.category, categoryName: r.category, amount: r.amount, description: r.description }]
      });
    });
    const count = _bulkCsvRows.length;
    _bulkCsvRows = [];
    closeModal("modal-bulk-payment-import");
    refreshCurrentTab();
    if (currentTab !== "dashboard") loadDashboard();
    showToast(`Imported ${count} payment record(s).`, "success");
  }

  function exportDatabaseBackup() {
    const data = OJSchoolsDB.get();
    const clean = {
      backupDate: new Date().toISOString(),
      schoolName: data.config?.schoolName || "OJ SCHOOLS",
      session: data.config?.currentSession || "2026/2027",
      config: data.config,
      students: data.students || [],
      payments: data.payments || [],
      expenses: data.expenses || [],
      stocks: data.stocks || [],
      stockSales: data.stockSales || [],
      stockRestocks: data.stockRestocks || [],
      staff: data.staff || [],
      salaries: data.salaries || [],
      staffLoans: data.staffLoans || [],
      tutorialStudents: data.tutorialStudents || [],
      tutorialPayments: data.tutorialPayments || []
    };
    OJSchoolsReports.triggerDownload(JSON.stringify(clean, null, 2), `OJ_Schools_Backup_${new Date().toISOString().split("T")[0]}.json`);
    showToast(`Backup downloaded (${clean.students.length} students, ${clean.payments.length} payments).`, "success");
  }

  function importDatabaseBackup(event) {
    const file = event?.target?.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      try {
        const imported = JSON.parse(ev.target.result);
        if (!imported || typeof imported !== "object") return showAlert("Invalid backup JSON file.", "error");
        showConfirm(`Restore backup containing ${(imported.students || []).length} learners and ${(imported.payments || []).length} payments?`, () => {
          const db = OJSchoolsDB.get();
          const mergeArr = (key) => {
            if (!Array.isArray(imported[key])) return;
            if (!Array.isArray(db[key])) db[key] = [];
            imported[key].forEach(item => {
              if (!item || !item.id) return;
              const idx = db[key].findIndex(x => x.id === item.id);
              if (idx >= 0) db[key][idx] = { ...db[key][idx], ...item, _pendingUpload: true };
              else db[key].push({ ...item, _pendingUpload: true });
            });
          };
          ["students", "payments", "expenses", "stocks", "stockSales", "stockRestocks", "staff", "salaries", "staffLoans", "tutorialStudents", "tutorialPayments"].forEach(mergeArr);
          if (imported.config) db.config = { ...(db.config || {}), ...imported.config };
          OJSchoolsDB.save(db, false);
          refreshCurrentTab();
          loadDashboard();
          if (window.OJSchoolsFirebase?.syncWithCloud) window.OJSchoolsFirebase.syncWithCloud();
          showToast("Database restored successfully!", "success");
        });
      } catch (err) {
        showAlert("Could not parse backup file: " + err.message, "error");
      }
    };
    reader.readAsText(file);
  }

  // ── 5. Staff Loans & Repayment Manager ─────────────────────────────────────
  let currentLoanStaffId = null;

  function openStaffLoansManager(preSelectedStaffId = null) {
    const staffList = OJSchoolsDB.getStaff();
    const sel = document.getElementById("loan-staff-select");
    if (!sel) { openDisburseLoanModal(preSelectedStaffId); return; }
    if (!staffList.length) return showAlert("Enrol at least one staff member first.", "warning");
    sel.innerHTML = `<option value="">-- Choose Staff Member --</option>` + staffList.map(s => `<option value="${s.id}">${s.name} (${s.role || s.section}) [Bal: ${currency(s.loanBalance || 0)}]</option>`).join("");
    sel.value = (preSelectedStaffId && staffList.some(s => s.id === preSelectedStaffId)) ? preSelectedStaffId : staffList[0].id;
    currentLoanStaffId = sel.value;
    onLoanStaffSelect();
    switchLoanActionTab("repay");
    openModal("modal-staff-loan");
  }

  function onLoanStaffSelect() {
    const sid = document.getElementById("loan-staff-select")?.value;
    currentLoanStaffId = sid;
    const today = new Date().toISOString().split("T")[0];
    _setVal("loan-repay-date", today);
    _setVal("loan-disb-date", today);
    if (!sid) return;
    const staff = OJSchoolsDB.getStaffById(sid);
    const sum = OJSchoolsDB.getStaffLoanSummary(sid);
    const loans = OJSchoolsDB.getStaffLoans(sid) || [];
    _setText("loan-kpi-salary", currency(staff?.baseSalary || 0));
    _setText("loan-kpi-borrowed", currency(sum.totalDisbursed || 0));
    _setText("loan-kpi-repaid", currency(sum.totalRepaid || 0));
    _setText("loan-kpi-balance", currency(staff?.loanBalance || sum.loanBalance || 0));
    const tbody = document.getElementById("loan-txns-tbody");
    if (tbody) {
      tbody.innerHTML = loans.length ? loans.map(l => `<tr>
        <td>${l.date || "—"}</td>
        <td><b style="color:${l.type === "repayment" ? "#059669" : "#b91c1c"}">${l.type === "repayment" ? "Repayment" : "Disbursement"}</b></td>
        <td style="text-align:right;font-weight:700">${currency(l.amount)}</td>
        <td>${l.method || "Transfer"}</td>
        <td>${l.notes || "—"}</td>
      </tr>`).join("") : `<tr><td colspan="5" class="empty-cell">No loan records for this staff member.</td></tr>`;
    }
  }

  function switchLoanActionTab(tab) {
    const r = document.getElementById("loan-repay-form");
    const d = document.getElementById("loan-disburse-form");
    if (r) r.style.display = tab === "repay" ? "block" : "none";
    if (d) d.style.display = tab === "disburse" ? "block" : "none";
  }

  function saveLoanRepayment() {
    const staffId = document.getElementById("loan-staff-select")?.value;
    const amount = parseFloat(document.getElementById("loan-repay-amount")?.value || "0");
    const date = document.getElementById("loan-repay-date")?.value;
    const method = document.getElementById("loan-repay-method")?.value || "Cash";
    const notes = document.getElementById("loan-repay-notes")?.value?.trim() || "";
    if (!staffId || !amount || amount <= 0 || !date) return showAlert("Select staff, valid amount, and date.", "warning");
    try {
      OJSchoolsDB.logStaffLoanRepayment({ staffId, amount, date, method, notes });
      _setVal("loan-repay-amount", "");
      _setVal("loan-repay-notes", "");
      onLoanStaffSelect();
      loadSalaryTab();
      showToast(`Loan repayment of ${currency(amount)} recorded.`, "success");
    } catch (err) { showAlert(err.message, "warning"); }
  }

  function saveLoanDisbursement() {
    const staffId = document.getElementById("loan-staff-select")?.value;
    const amount = parseFloat(document.getElementById("loan-disb-amount")?.value || "0");
    const date = document.getElementById("loan-disb-date")?.value;
    const notes = document.getElementById("loan-disb-notes")?.value?.trim() || "";
    if (!staffId || !amount || amount <= 0 || !date) return showAlert("Select staff, valid amount, and date.", "warning");
    try {
      OJSchoolsDB.disburseStaffLoan({ staffId, amount, date, notes, disbursedBy: "Admin" });
      _setVal("loan-disb-amount", "");
      _setVal("loan-disb-notes", "");
      onLoanStaffSelect();
      loadSalaryTab();
      showToast(`Loan of ${currency(amount)} disbursed.`, "success");
    } catch (err) { showAlert(err.message, "error"); }
  }

  function printCurrentStaffLoanStatement() {
    const sid = document.getElementById("loan-staff-select")?.value || currentLoanStaffId;
    if (!sid) return showAlert("Select a staff member first.", "warning");
    OJSchoolsReports.printStaffLoanStatement(sid);
  }

  // ── 6. Expense Category Multi-Select Checkbox Dropdown ─────────────────────
  function toggleExpCatDropdown() {
    const panel = document.getElementById("exp-cat-panel");
    if (!panel) return;
    panel.style.display = panel.style.display === "block" ? "none" : "block";
  }
  function _refreshExpCatLabel() {
    const checked = Array.from(document.querySelectorAll(".exp-cat-cb:checked")).map(c => c.value);
    _setText("exp-cat-label", checked.length === 0 ? "All Categories" : (checked.length <= 2 ? checked.join(", ") : `${checked.length} categories`));
  }
  function expCatAllChange(cb) {
    document.querySelectorAll(".exp-cat-cb").forEach(x => { x.checked = false; });
    if (cb) cb.checked = true;
    _refreshExpCatLabel();
  }
  function expCatChange() {
    const checked = document.querySelectorAll(".exp-cat-cb:checked").length;
    const allCb = document.getElementById("exp-cat-all");
    if (allCb) allCb.checked = (checked === 0);
    _refreshExpCatLabel();
  }
  function expCatSelectAll() {
    document.querySelectorAll(".exp-cat-cb").forEach(x => { x.checked = true; });
    const allCb = document.getElementById("exp-cat-all"); if (allCb) allCb.checked = false;
    _refreshExpCatLabel();
  }
  function expCatClearAll() { expCatAllChange(document.getElementById("exp-cat-all")); }
  function getSelectedExpenseCategories() {
    const checked = Array.from(document.querySelectorAll(".exp-cat-cb:checked")).map(c => c.value);
    return checked.length === 0 ? "All" : checked;
  }

  // ── 7. Tutorial & Stakeholders Division Controller ─────────────────────────
  let currentTutorialSubTab = "learners";

  function loadTutorialTab() {
    renderTutorialKPIs();
    if (currentTutorialSubTab === "learners") renderTutorialLearners();
    else if (currentTutorialSubTab === "matrix") renderTutorialMonthlyMatrix();
    else renderTutorialPayments();
  }

  function renderTutorialKPIs() {
    const sum = OJSchoolsDB.getTutorialSummary ? OJSchoolsDB.getTutorialSummary() : { totalStudents: 0, jss3Count: 0, ss3Count: 0, totalStakeholdersRevenue: 0, monthlyTuitionRevenue: 0, examFeesRevenue: 0, optionalFeesRevenue: 0, totalUnpaidMonthlyDues: 0, owingStudentsCount: 0 };
    _setText("tut-total-students", sum.totalStudents);
    _setText("tut-jss3-count", `${sum.jss3Count} JSS 3`);
    _setText("tut-ss3-count", `${sum.ss3Count} SS 3`);
    _setText("tut-total-revenue", currency(sum.totalStakeholdersRevenue));
    _setText("tut-monthly-revenue", currency(sum.monthlyTuitionRevenue));
    _setText("tut-exam-revenue", currency((sum.examFeesRevenue || 0) + (sum.optionalFeesRevenue || 0)));
    _setText("tut-unpaid-dues", currency(sum.totalUnpaidMonthlyDues));
    _setText("tut-owing-count", sum.owingStudentsCount);
  }

  function switchTutorialSubTab(subTab) {
    currentTutorialSubTab = subTab;
    ["learners", "matrix", "payments"].forEach(t => {
      const btn = document.getElementById(`tut-tab-btn-${t}`);
      const view = document.getElementById(`tut-subview-${t}`);
      if (btn) {
        btn.style.background = t === subTab ? "#0a192f" : "var(--gray-100)";
        btn.style.color = t === subTab ? "#fff" : "var(--gray-700)";
      }
      if (view) view.classList.toggle("hidden", t !== subTab);
    });
    if (subTab === "learners") renderTutorialLearners();
    else if (subTab === "matrix") renderTutorialMonthlyMatrix();
    else renderTutorialPayments();
  }

  function renderTutorialLearners() {
    const tbody = document.getElementById("tut-learners-tbody");
    if (!tbody) return;
    const students = OJSchoolsDB.getTutorialStudents({
      search: document.getElementById("tut-learner-search")?.value || "",
      class: document.getElementById("tut-filter-class")?.value || "All",
      status: document.getElementById("tut-filter-status")?.value || "All"
    });
    if (!students.length) {
      tbody.innerHTML = `<tr><td colspan="9" class="empty-cell">No tutorial learners registered yet.</td></tr>`;
      return;
    }
    tbody.innerHTML = students.map(s => {
      const bal = OJSchoolsDB.getTutorialStudentBalance(s.id);
      const due = bal?.totalMonthlyDue || 0;
      return `<tr>
        <td><b>${s.firstName} ${s.lastName}</b><br><small style="font-family:monospace;color:var(--gray-400)">${s.regNo}</small></td>
        <td><span class="badge-pill" style="background:#fef3c7;color:#b45309">${s.tutorialClass}</span></td>
        <td>${currency(s.monthlyFee)}/mo</td>
        <td style="text-transform:capitalize">${s.startMonth || "october"} 2026</td>
        <td><b>${(bal?.monthsPaid || []).length}</b>/${(bal?.monthsExpected || []).length} mo</td>
        <td style="font-weight:800;color:${due > 0 ? "#dc2626" : "#059669"}">${due > 0 ? currency(due) : "Cleared"}</td>
        <td style="font-weight:700;color:#059669">${currency(bal?.totalPaid || 0)}</td>
        <td>${s.parentName || s.phone || "—"}<br><small>${s.parentPhone || ""}</small></td>
        <td style="text-align:right">
          <button class="btn-icon" title="Record Payment" onclick="OJSchoolsApp.openRecordTutorialPaymentModal('${s.id}')"><i class="fas fa-plus"></i></button>
          <button class="btn-icon" title="Profile" onclick="OJSchoolsApp.openTutorialProfile('${s.id}')"><i class="fas fa-eye"></i></button>
          <button class="btn-icon" title="Edit" onclick="OJSchoolsApp.openEnrollTutorialModal('${s.id}')"><i class="fas fa-pen"></i></button>
          <button class="btn-icon btn-danger" title="Delete" onclick="OJSchoolsApp.deleteTutorialStudent('${s.id}')"><i class="fas fa-trash"></i></button>
        </td>
      </tr>`;
    }).join("");
  }

  function renderTutorialMonthlyMatrix() {
    const tbody = document.getElementById("tut-matrix-tbody");
    if (!tbody) return;
    const cls = document.getElementById("tut-matrix-class")?.value || "All";
    const students = OJSchoolsDB.getTutorialStudents(cls === "All" ? {} : { class: cls });
    const months = OJSchoolsDB.getTutorialMonths ? OJSchoolsDB.getTutorialMonths() : [];
    if (!students.length) {
      tbody.innerHTML = `<tr><td colspan="${months.length + 4}" class="empty-cell">No tutorial learners enrolled yet.</td></tr>`;
      return;
    }
    tbody.innerHTML = students.map(s => {
      const bal = OJSchoolsDB.getTutorialStudentBalance(s.id);
      const paidIds = new Set(bal?.paidMonthIds || []);
      const cells = months.map(m => {
        if (paidIds.has(m.id)) return `<td style="text-align:center"><span style="background:#dcfce7;color:#15803d;padding:2px 6px;border-radius:4px;font-size:10px;font-weight:700">Paid</span></td>`;
        if (bal?.monthsExpected?.some(em => em.id === m.id)) return `<td style="text-align:center"><button onclick="OJSchoolsApp.openRecordTutorialPaymentModal('${s.id}','${m.id}')" style="background:#fee2e2;color:#b91c1c;border:1px solid #fecaca;padding:2px 6px;border-radius:4px;font-size:10px;font-weight:700;cursor:pointer">Pay</button></td>`;
        return `<td style="text-align:center;color:var(--gray-300)">—</td>`;
      }).join("");
      return `<tr><td><b>${s.firstName} ${s.lastName}</b></td><td>${s.tutorialClass}</td><td>${currency(s.monthlyFee)}</td>${cells}<td style="font-weight:800;color:${(bal?.totalMonthlyDue || 0) > 0 ? "#dc2626" : "#059669"}">${currency(bal?.totalMonthlyDue || 0)}</td></tr>`;
    }).join("");
  }

  function renderTutorialPayments() {
    const tbody = document.getElementById("tut-payments-tbody");
    if (!tbody) return;
    const payments = OJSchoolsDB.getTutorialPayments({
      search: document.getElementById("tut-payment-search")?.value || "",
      tutorialClass: document.getElementById("tut-pay-filter-class")?.value || "All",
      category: document.getElementById("tut-pay-filter-category")?.value || "All",
      month: document.getElementById("tut-pay-filter-month")?.value || "All"
    });
    if (!payments.length) {
      tbody.innerHTML = `<tr><td colspan="10" class="empty-cell">No Stakeholders tutorial payments recorded yet.</td></tr>`;
      return;
    }
    tbody.innerHTML = payments.map(p => `<tr>
      <td style="font-family:monospace;font-weight:700;color:#0284c7">${p.receiptNo}</td>
      <td>${p.date}</td>
      <td><b>${p.studentName}</b></td>
      <td>${p.tutorialClass}</td>
      <td>${p.category}</td>
      <td>${p.categoryName}</td>
      <td style="font-weight:800;color:#059669">${currency(p.amount)}</td>
      <td>${p.paymentMethod}</td>
      <td>${p.reference || "—"}</td>
      <td style="text-align:right">
        <button class="btn-icon" onclick="OJSchoolsReports.printTutorialReceipt('${p.id}')" title="Print Receipt"><i class="fas fa-print"></i></button>
        <button class="btn-icon btn-danger" onclick="OJSchoolsApp.deleteTutorialPayment('${p.id}')" title="Delete"><i class="fas fa-trash"></i></button>
      </td>
    </tr>`).join("");
  }

  function resetTutorialFilters() {
    _setVal("tut-learner-search", ""); _setVal("tut-filter-class", "All"); _setVal("tut-filter-status", "All");
    renderTutorialLearners();
  }
  function resetTutorialPayFilters() {
    _setVal("tut-payment-search", ""); _setVal("tut-pay-filter-class", "All"); _setVal("tut-pay-filter-category", "All"); _setVal("tut-pay-filter-month", "All");
    renderTutorialPayments();
  }

  function openEnrollTutorialModal(studentId = null) {
    document.getElementById("form-enroll-tutorial")?.reset();
    _setVal("tut-edit-student-id", studentId || "");
    if (studentId) {
      const s = OJSchoolsDB.getTutorialStudentById(studentId);
      if (!s) return;
      _setText("modal-tut-title", "Edit Tutorial Learner");
      _setVal("tut-first-name", s.firstName || "");
      _setVal("tut-last-name", s.lastName || "");
      _setVal("tut-class", s.tutorialClass || "SS 3");
      _setVal("tut-gender", s.gender || "Male");
      _setVal("tut-monthly-fee", s.monthlyFee || 15000);
      _setVal("tut-start-month", s.startMonth || "october");
      _setVal("tut-phone", s.phone || "");
      _setVal("tut-school-attended", s.schoolAttended || "");
      _setVal("tut-parent-name", s.parentName || "");
      _setVal("tut-parent-phone", s.parentPhone || "");
      _setVal("tut-notes", s.notes || "");
    } else {
      _setText("modal-tut-title", "Enrol Tutorial Student");
      _setVal("tut-monthly-fee", 15000);
      _setVal("tut-start-month", "october");
    }
    openModal("modal-enroll-tutorial");
  }

  function onTutorialClassChange(cls) {
    _setVal("tut-monthly-fee", cls === "SS 3" ? 15000 : 10000);
  }

  function saveTutorialStudent(e) {
    if (e) e.preventDefault();
    const editId = document.getElementById("tut-edit-student-id")?.value;
    const data = {
      firstName: document.getElementById("tut-first-name")?.value?.trim() || "",
      lastName: document.getElementById("tut-last-name")?.value?.trim() || "",
      tutorialClass: document.getElementById("tut-class")?.value || "SS 3",
      gender: document.getElementById("tut-gender")?.value || "Male",
      monthlyFee: Number(document.getElementById("tut-monthly-fee")?.value) || 15000,
      startMonth: document.getElementById("tut-start-month")?.value || "october",
      phone: document.getElementById("tut-phone")?.value?.trim() || "",
      schoolAttended: document.getElementById("tut-school-attended")?.value?.trim() || "",
      parentName: document.getElementById("tut-parent-name")?.value?.trim() || "",
      parentPhone: document.getElementById("tut-parent-phone")?.value?.trim() || "",
      notes: document.getElementById("tut-notes")?.value?.trim() || ""
    };
    if (!data.firstName || !data.lastName) return showAlert("First and last name are required.", "warning");
    if (editId) OJSchoolsDB.updateTutorialStudent(editId, data);
    else OJSchoolsDB.addTutorialStudent(data);
    closeModal("modal-enroll-tutorial");
    loadTutorialTab();
    loadDashboard();
    showToast(editId ? "Tutorial learner updated." : "Tutorial learner enrolled.", "success");
  }

  function deleteTutorialStudent(studentId) {
    const stu = OJSchoolsDB.getTutorialStudentById(studentId);
    if (!stu) return;
    showConfirm(`Delete tutorial learner ${stu.firstName} ${stu.lastName} and all their tutorial payments?`, () => {
      OJSchoolsDB.deleteTutorialStudent(studentId);
      loadTutorialTab();
      loadDashboard();
      showToast("Tutorial learner deleted.", "success");
    });
  }

  function openRecordTutorialPaymentModal(studentId = null, prefillMonth = null) {
    document.getElementById("form-record-tutorial-payment")?.reset();
    const sel = document.getElementById("tut-pay-student");
    const students = OJSchoolsDB.getTutorialStudents();
    if (sel) {
      sel.innerHTML = `<option value="">-- Choose Tutorial Learner --</option>` + students.map(s => `<option value="${s.id}" ${s.id === studentId ? "selected" : ""}>${s.firstName} ${s.lastName} (${s.tutorialClass})</option>`).join("");
    }
    _setVal("tut-pay-date", new Date().toISOString().split("T")[0]);
    if (studentId) onTutorialPayStudentSelect(studentId);
    if (prefillMonth) {
      _setVal("tut-pay-category", "monthly_tuition");
      onTutorialPaymentCategoryChange("monthly_tuition");
      _setVal("tut-pay-month", prefillMonth);
    } else {
      onTutorialPaymentCategoryChange(document.getElementById("tut-pay-category")?.value || "monthly_tuition");
    }
    openModal("modal-record-tutorial-payment");
  }

  function onTutorialPayStudentSelect(studentId) {
    const infoEl = document.getElementById("tut-pay-student-info");
    const student = OJSchoolsDB.getTutorialStudentById(studentId);
    if (!student) { if (infoEl) infoEl.style.display = "none"; return; }
    const bal = OJSchoolsDB.getTutorialStudentBalance(studentId);
    if (infoEl) {
      infoEl.style.display = "block";
      infoEl.textContent = `${student.tutorialClass} • Monthly: ${currency(bal.monthlyFee)} • Due: ${currency(bal.totalMonthlyDue)}`;
    }
    if ((document.getElementById("tut-pay-category")?.value || "monthly_tuition") === "monthly_tuition") {
      _setVal("tut-pay-amount", bal.monthlyFee);
      if (bal.monthsUnpaid?.length) _setVal("tut-pay-month", bal.monthsUnpaid[0].id);
    }
  }

  function onTutorialPaymentCategoryChange(cat) {
    const mWrap = document.getElementById("tut-pay-month-wrap");
    const fWrap = document.getElementById("tut-pay-fee-spec-wrap");
    if (mWrap) mWrap.style.display = cat === "monthly_tuition" ? "" : "none";
    if (fWrap) fWrap.style.display = cat === "monthly_tuition" ? "none" : "";
    if (cat !== "monthly_tuition") onTutorialFeeSpecChange(document.getElementById("tut-pay-fee-spec")?.value);
  }

  function onTutorialFeeSpecChange(spec = "") {
    const custom = document.getElementById("tut-pay-custom-fee-name");
    if (custom) custom.style.display = spec.includes("Other") ? "" : "none";
    if (spec.includes("WAEC")) _setVal("tut-pay-amount", 65000);
    else if (spec.includes("NECO")) _setVal("tut-pay-amount", 60000);
    else if (spec.includes("BECE")) _setVal("tut-pay-amount", 25000);
    else if (spec.includes("Mock")) _setVal("tut-pay-amount", 10000);
  }

  function saveTutorialPayment(e) {
    if (e) e.preventDefault();
    const studentId = document.getElementById("tut-pay-student")?.value;
    const student = OJSchoolsDB.getTutorialStudentById(studentId);
    if (!student) return showAlert("Choose a tutorial learner.", "warning");
    const category = document.getElementById("tut-pay-category")?.value || "monthly_tuition";
    const amount = Number(document.getElementById("tut-pay-amount")?.value) || 0;
    if (amount <= 0) return showAlert("Enter a valid payment amount.", "warning");
    let month = null, monthLabel = null, categoryName = "Monthly Tutorial Fee";
    if (category === "monthly_tuition") {
      month = document.getElementById("tut-pay-month")?.value || "october";
      const mObj = (OJSchoolsDB.getTutorialMonths ? OJSchoolsDB.getTutorialMonths() : []).find(m => m.id === month);
      monthLabel = mObj ? mObj.label : month;
      categoryName = `Monthly Tutorial Fee (${monthLabel})`;
    } else {
      const spec = document.getElementById("tut-pay-fee-spec")?.value || "Examination Fee";
      categoryName = spec.includes("Other") ? (document.getElementById("tut-pay-custom-fee-name")?.value?.trim() || "Special Fee") : spec;
    }
    const payment = OJSchoolsDB.addTutorialPayment({
      studentId: student.id,
      studentName: `${student.firstName} ${student.lastName}`,
      tutorialClass: student.tutorialClass,
      category, categoryName, month, monthLabel, amount,
      paymentMethod: document.getElementById("tut-pay-method")?.value || "Bank Transfer",
      date: document.getElementById("tut-pay-date")?.value || new Date().toISOString().split("T")[0],
      reference: document.getElementById("tut-pay-ref")?.value?.trim() || "",
      notes: document.getElementById("tut-pay-notes")?.value?.trim() || ""
    });
    closeModal("modal-record-tutorial-payment");
    loadTutorialTab();
    loadDashboard();
    showToast(`Tutorial payment of ${currency(amount)} recorded.`, "success");
    if (document.getElementById("tut-pay-print-check")?.checked && payment) {
      setTimeout(() => OJSchoolsReports.printTutorialReceipt(payment.id), 200);
    }
  }

  function deleteTutorialPayment(paymentId) {
    const p = OJSchoolsDB.getTutorialPaymentById(paymentId);
    if (!p) return;
    showConfirm(`Delete tutorial payment ${p.receiptNo} (${currency(p.amount)})?`, () => {
      OJSchoolsDB.deleteTutorialPayment(paymentId);
      loadTutorialTab();
      loadDashboard();
      showToast("Tutorial payment deleted.", "success");
    });
  }

  function openTutorialProfile(studentId) {
    const s = OJSchoolsDB.getTutorialStudentById(studentId);
    if (!s) return;
    const bal = OJSchoolsDB.getTutorialStudentBalance(s.id);
    _setText("tut-prof-name", `${s.firstName} ${s.lastName}`);
    _setText("tut-prof-class", `${s.tutorialClass} • Reg: ${s.regNo}`);
    const body = document.getElementById("tut-prof-body");
    if (body) {
      const payments = OJSchoolsDB.getTutorialPayments({ studentId: s.id }) || [];
      body.innerHTML = `
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin-bottom:14px">
          <div style="background:#f8fafc;border:1px solid #e2e8f0;padding:10px;border-radius:8px"><small>Monthly Fee</small><div style="font-weight:800">${currency(bal.monthlyFee)}</div></div>
          <div style="background:#f8fafc;border:1px solid #e2e8f0;padding:10px;border-radius:8px"><small>Paid Months</small><div style="font-weight:800;color:#059669">${(bal.monthsPaid || []).length} / ${(bal.monthsExpected || []).length}</div></div>
          <div style="background:#f8fafc;border:1px solid #e2e8f0;padding:10px;border-radius:8px"><small>Total Paid</small><div style="font-weight:800;color:#059669">${currency(bal.totalPaid)}</div></div>
          <div style="background:#f8fafc;border:1px solid #e2e8f0;padding:10px;border-radius:8px"><small>Monthly Due</small><div style="font-weight:800;color:${bal.totalMonthlyDue > 0 ? "#dc2626" : "#059669"}">${currency(bal.totalMonthlyDue)}</div></div>
        </div>
        <div style="display:flex;gap:8px;margin-bottom:12px">
          <button class="btn-primary btn-sm btn-emerald" onclick="OJSchoolsApp.closeModal('modal-tutorial-profile');OJSchoolsApp.openRecordTutorialPaymentModal('${s.id}')">Record Payment</button>
          <button class="btn-secondary btn-sm" onclick="OJSchoolsReports.printTutorialStudentStatement('${s.id}')">Print Statement</button>
        </div>
        <div class="table-wrap"><table><thead><tr><th>Receipt</th><th>Date</th><th>Purpose</th><th style="text-align:right">Amount</th></tr></thead>
        <tbody>${payments.length ? payments.map(p => `<tr><td>${p.receiptNo}</td><td>${p.date}</td><td>${p.categoryName}</td><td style="text-align:right;font-weight:700">${currency(p.amount)}</td></tr>`).join("") : `<tr><td colspan="4" class="empty-cell">No payments yet.</td></tr>`}</tbody></table></div>`;
    }
    openModal("modal-tutorial-profile");
  }

  function openStakeholdersModal() {
    const body = document.getElementById("stakeholders-breakdown-body");
    if (!body) return;
    const sum = OJSchoolsDB.getTutorialSummary();
    const regSum = OJSchoolsDB.getFinancialSummary();
    body.innerHTML = `
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px;margin-bottom:16px">
        <div style="background:#fffbeb;border:1px solid #fde68a;padding:12px;border-radius:8px"><small>Stakeholders Total</small><div style="font-size:18px;font-weight:900;color:#b45309">${currency(sum.totalStakeholdersRevenue)}</div></div>
        <div style="background:#f0fdf4;border:1px solid #bbf7d0;padding:12px;border-radius:8px"><small>Main School Revenue</small><div style="font-size:18px;font-weight:900;color:#059669">${currency(regSum.totalIncome || 0)}</div></div>
        <div style="background:#eff6ff;border:1px solid #bfdbfe;padding:12px;border-radius:8px"><small>Consolidated Revenue</small><div style="font-size:18px;font-weight:900;color:#0284c7">${currency((regSum.totalIncome || 0) + sum.totalStakeholdersRevenue)}</div></div>
      </div>
      <div style="font-size:13px;line-height:1.8;margin-bottom:14px">
        <b>JSS 3 (BECE) Revenue:</b> ${currency(sum.jss3Revenue)} (${sum.jss3Count} candidates)<br>
        <b>SS 3 (WAEC) Revenue:</b> ${currency(sum.ss3Revenue)} (${sum.ss3Count} candidates)<br>
        <b>Monthly Tuition Collected:</b> ${currency(sum.monthlyTuitionRevenue)} &bull; <b>Exam &amp; Optional Fees:</b> ${currency(sum.examFeesRevenue + sum.optionalFeesRevenue)}
      </div>
      <button class="btn-primary" onclick="OJSchoolsReports.printStakeholdersRevenueReport()"><i class="fas fa-print"></i> Print Stakeholders Revenue Report</button>`;
    openModal("modal-stakeholders-breakdown");
  }

return {
    init,
    switchTab,
    refreshCurrentTab,
    loadDashboard,
    loadOverview,
    loadLearners,
    loadClassHub,
    openClassDetail,
    loadClearance,
    onClearanceSectionChange,
    updateClearanceSelectionCount,
    toggleSelectAllClearance,
    selectClearedOnly,
    selectPendingOnly,
    printSelectedClearancePasses,
    printSelectedFeeReminders,
    loadPayments,
    loadExpenses,
    loadReports,
    loadDebtors,
    loadAuditLogs,
    loadSettings,
    saveSettings,
    viewClassStudents,
    selectClass: viewClassStudents,
    applyLearnerFilters,
    applyPaymentFilters,
    applyExpenseFilters,
    onLearnerClassFilterChange,
    onLearnerSectionFilterChange,
    onPaymentClassFilterChange,
    onPaymentSectionFilterChange,
    onDebtorClassFilterChange,
    updateFilterClassOptions,
    populateClassDropdowns,
    openEnrollModal,
    openEditStudentModal,
    handleEditStudentSubmit,
    onEnrollClassChange,
    saveEnrollment,
    deleteStudent,
    openAddPaymentModal,
    openEditPaymentModal,
    handleEditPaymentSubmit,
    onPaymentStudentChange,
    loadClassDefaultItems,
    addPaymentItemRow,
    removePaymentItemRow,
    updatePaymentItemField,
    onItemAmountInput,
    savePayment,
    deletePayment,
    openExpenseModal,
    openAddExpenseModal: openExpenseModal,
    addExpenseItemRow,
    removeExpenseItemRow,
    updateExpenseItemsTotal,
    saveExpense,
    openEditExpenseModal,
    handleEditExpenseSubmit,
    deleteExpense,
    openStudentProfile,
    toggleClearance,
    printClearancePass,
    printReceipt,
    manualCloudSync,
    openMobileSidebar,
    closeMobileSidebar,
    toggleMobileSidebar,
    toggleSidebar: toggleMobileSidebar,
    parseAmount,
    formatAmount,
    currency,
    openModal,
    closeModal,
    loadSalaryTab,
    openAddStaffModal,
    openEditStaffModal,
    saveStaff,
    deleteStaff,
    openPaySalaryModal,
    onSalaryStaffSelect,
    _updateSalaryNetPreview,
    saveSalaryPayment,
    deleteSalaryPayment,
    printSalaryReport,
    openDisburseLoanModal: openStaffLoansManager,
    openStaffLoansManager,
    openStaffLoanModal: openStaffLoansManager,
    onLoanStaffSelect,
    switchLoanActionTab,
    saveLoanRepayment,
    saveLoanDisbursement,
    saveStaffLoanDisbursement,
    printCurrentStaffLoanStatement,
    resetSalaryFilters,
    loadStocksTab,
    openAddStockModal,
    handleAddStockSubmit,
    openEditStockModal,
    handleEditStockSubmit,
    openSellStockModal,
    handleSellStockSubmit,
    openRestockModal,
    handleRestockSubmit,
    confirmDeleteStock,
    _updateSellTotal,
    toggleExpCatDropdown,
    expCatAllChange,
    expCatChange,
    expCatSelectAll,
    expCatClearAll,
    getSelectedExpenseCategories,
    onClsReportSectionChange,
    onFeeNoticeTargetChange,
    onFeeNoticeSectionChange,
    onFeeNoticeClassChange,
    addAdditionalFeeRow,
    removeAdditionalFeeRow,
    updateAdditionalFeesSummary,
    renderFeeNoticeRoster,
    onRosterFeeInput,
    applyBatchNextTermFee,
    printSingleStudentBill,
    generateFeeNotices,
    openBulkPaymentImport,
    downloadPaymentCsvTemplate,
    loadBulkCsvFile,
    parseBulkCsv,
    confirmBulkImport,
    exportDatabaseBackup,
    importDatabaseBackup,
    loadTutorialTab,
    switchTutorialSubTab,
    renderTutorialLearners,
    renderTutorialMonthlyMatrix,
    renderTutorialPayments,
    resetTutorialFilters,
    resetTutorialPayFilters,
    openEnrollTutorialModal,
    onTutorialClassChange,
    saveTutorialStudent,
    deleteTutorialStudent,
    openRecordTutorialPaymentModal,
    onTutorialPayStudentSelect,
    onTutorialPaymentCategoryChange,
    onTutorialFeeSpecChange,
    saveTutorialPayment,
    deleteTutorialPayment,
    openTutorialProfile,
    openStakeholdersModal
  };
})();

if (typeof window !== "undefined") {
  window.OJSchoolsApp = OJSchoolsApp;
  window.RichVineApp = OJSchoolsApp; // Interoperability alias
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => OJSchoolsApp.init());
} else {
  OJSchoolsApp.init();
}
