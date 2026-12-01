/**
 * OJ SCHOOLS - Complete Core Data Architecture & Ledger Engine v2
 * Academic Session: 2026/2027
 *
 * 4 Distinct Sections:
 * 1. Primary Section  (Creche, KG 1, KG 2, Nursery 1-2, Basic 1-6)
 * 2. Junior Secondary (JSS 1-3, A/B streams)
 * 3. Senior Secondary (SSS 1-3, Science/Art/Commercial)
 * 4. Tutorial Section
 *
 * Key Principles:
 * - Per-class default fee schedules (auto-populated in payment modal)
 * - Arrears-First Priority Deduction on every payment
 * - Multi-item payment line items supported
 * - Multi-section expense ledger & P&L breakdown
 * - Settings: school name, term, session configurable from dashboard
 * - Resilient LocalStorage persistence + Firestore cloud sync bridge
 */

// ─── School Sections & Class Definitions ─────────────────────────────────────
// Only active classes with enrolled learners are maintained.
const SCHOOL_SECTIONS = {
  primary: {
    id: "primary",
    name: "Primary Section",
    icon: "fas fa-child",
    badgeClass: "badge-section-primary",
    color: "#059669",
    classes: [
      "Creche",
      "KG 1",
      "KG 2",
      "Nursery 1",
      "Nursery 2",
      "Basic 1",
      "Basic 2",
      "Basic 3",
      "Basic 4",
      "Basic 5"
    ]
  },
  junior: {
    id: "junior",
    name: "Junior Secondary",
    icon: "fas fa-school",
    badgeClass: "badge-section-junior",
    color: "#2563eb",
    classes: [
      "JSS 1",
      "JSS 2",
      "JSS 3"
    ]
  },
  senior: {
    id: "senior",
    name: "Senior Secondary",
    icon: "fas fa-graduation-cap",
    badgeClass: "badge-section-senior",
    color: "#7c3aed",
    classes: [
      "SSS 1",
      "SSS 2",
      "SSS 3"
    ]
  },
  tutorial: {
    id: "tutorial",
    name: "Tutorial Section",
    icon: "fas fa-book-open-reader",
    badgeClass: "badge-section-tutorial",
    color: "#ea580c",
    classes: []
  }
};

const ALL_CLASSES = [
  ...SCHOOL_SECTIONS.primary.classes,
  ...SCHOOL_SECTIONS.junior.classes,
  ...SCHOOL_SECTIONS.senior.classes
];

function getSectionByClass(className) {
  if (!className) return null;
  for (const [key, sec] of Object.entries(SCHOOL_SECTIONS)) {
    if (sec.classes.includes(className)) return sec;
  }
  const lower = className.toLowerCase();
  if (lower.includes("creche") || lower.includes("kg") || lower.includes("nursery") ||
      lower.includes("basic") || lower.includes("kindergarten") || lower.includes("primary")) {
    return SCHOOL_SECTIONS.primary;
  }
  if (lower.includes("jss") || lower.includes("junior")) return SCHOOL_SECTIONS.junior;
  if (lower.includes("sss") || lower.includes("senior"))  return SCHOOL_SECTIONS.senior;
  if (lower.includes("tutorial") || lower.includes("jamb") || lower.includes("utme") ||
      lower.includes("gce") || lower.includes("prep"))    return SCHOOL_SECTIONS.tutorial;
  return null;
}

// ─── Expense Accounts (Sectional P&L) ────────────────────────────────────────
const EXPENSE_ACCOUNTS = [
  { id: "general",  name: "General / Central Operations", icon: "fas fa-building-columns", color: "#0a192f" },
  { id: "primary",  name: "Primary Section Account",      icon: "fas fa-child",            color: "#059669" },
  { id: "junior",   name: "Junior Secondary Account",     icon: "fas fa-school",           color: "#2563eb" },
  { id: "senior",   name: "Senior Secondary Account",     icon: "fas fa-graduation-cap",   color: "#7c3aed" },
  { id: "tutorial", name: "Tutorial Section Account",     icon: "fas fa-book-open-reader", color: "#ea580c" }
];

// ─── Fee Categories Definition ────────────────────────────────────────────────
const FEE_CATEGORIES = [
  { id: "tuition",               name: "Tuition / School Fees (Termly)" },
  { id: "uniform",               name: "School Uniform" },
  { id: "sport_wear",            name: "Sport Wear" },
  { id: "report_card",           name: "Report Card" },
  { id: "continuous_assessment", name: "Continuous Assessment (CA)" },
  { id: "friday_wear",           name: "Friday Wear" },
  { id: "cbt_exams",             name: "CBT Exams (Per Term)" },
  { id: "bece_registration",     name: "BECE / Junior WAEC Registration" },
  { id: "waec_registration",     name: "WAEC Registration" },
  { id: "jamb_registration",     name: "JAMB Registration" },
  { id: "extra_lessons",         name: "Extra Lessons (3 Terms)" },
  { id: "daycare_fee",           name: "Day Care / Monthly Care Fee" },
  { id: "tutorial_fee",          name: "Tutorial Tuition & Coaching" },
  { id: "pta_development",       name: "PTA & School Development Levy" },
  { id: "other",                 name: "Other / Miscellaneous Fee" }
];

// ─── Per-Class Default Fee Schedules ─────────────────────────────────────────
// KG 1 and KG 2 are separate classes but pay the same fee amounts.
// 0 = fee category exists but amount entered manually (e.g. Friday Wear).
const CLASS_FEE_SCHEDULES = {
  // Creche, KG 1, KG 2 — same amounts
  "Creche": { tuition: 20000, uniform: 10000, sport_wear: 8000, report_card: 3000, friday_wear: 0 },
  "KG 1":   { tuition: 20000, uniform: 10000, sport_wear: 8000, report_card: 3000, friday_wear: 0 },
  "KG 2":   { tuition: 20000, uniform: 10000, sport_wear: 8000, report_card: 3000, friday_wear: 0 },

  "Nursery 1": { tuition: 21000, continuous_assessment: 3000, uniform: 10000, sport_wear: 8000, report_card: 3000, friday_wear: 0 },
  "Nursery 2": { tuition: 22000, continuous_assessment: 3000, uniform: 10000, sport_wear: 8000, report_card: 3000, friday_wear: 0 },

  "Basic 1": { tuition: 23000, continuous_assessment: 3000, uniform: 10000, sport_wear: 8000, report_card: 3000, friday_wear: 0 },
  "Basic 2": { tuition: 24000, continuous_assessment: 3000, uniform: 10000, sport_wear: 8000, report_card: 3000, friday_wear: 0 },
  "Basic 3": { tuition: 24000, continuous_assessment: 3000, uniform: 10000, sport_wear: 8000, report_card: 3000, friday_wear: 0 },
  "Basic 4": { tuition: 25000, continuous_assessment: 3000, uniform: 10000, sport_wear: 8000, report_card: 3000, friday_wear: 0 },
  "Basic 5": { tuition: 25000, bece_registration: 25000, continuous_assessment: 3000, uniform: 10000, sport_wear: 8000, report_card: 4000, friday_wear: 0 },

  "JSS 1": { tuition: 32000, continuous_assessment: 3000, uniform: 10000, sport_wear: 8000, report_card: 4000, cbt_exams: 3000, friday_wear: 0 },
  "JSS 2": { tuition: 32000, continuous_assessment: 3000, uniform: 10000, sport_wear: 8000, report_card: 4000, cbt_exams: 3000, friday_wear: 0 },
  "JSS 3": { tuition: 32000, bece_registration: 40000, continuous_assessment: 3000, uniform: 10000, sport_wear: 8000, report_card: 4000, cbt_exams: 3000, friday_wear: 0 },

  "SSS 1": { tuition: 37000, uniform: 12000, sport_wear: 7000, report_card: 4000, continuous_assessment: 3000, cbt_exams: 3000, friday_wear: 0 },
  "SSS 2": { tuition: 37000, uniform: 12000, sport_wear: 7000, report_card: 4000, continuous_assessment: 3000, cbt_exams: 3000, friday_wear: 0 },

  // SSS 3: Term 1 & 2 = 43,000; Term 3 = 21,500 (admin edits amount at runtime for term 3)
  "SSS 3": { tuition: 43000, waec_registration: 80000, jamb_registration: 40000, extra_lessons: 40000, sport_wear: 7000, friday_wear: 0 }
};

function getClassFeeSchedule(className) {
  if (!className) return {};
  if (CLASS_FEE_SCHEDULES[className]) return CLASS_FEE_SCHEDULES[className];
  for (const [k, v] of Object.entries(CLASS_FEE_SCHEDULES)) {
    if (className.startsWith(k) || k.startsWith(className)) return v;
  }
  return {};
}

function getClassFeeItems(className) {
  const schedule = getClassFeeSchedule(className);
  return Object.entries(schedule).map(([catId, defaultAmount]) => {
    const cat = FEE_CATEGORIES.find(c => c.id === catId);
    return {
      id: catId,
      name: cat ? cat.name : catId.replace(/_/g, " "),
      defaultAmount
    };
  });
}

function getClassDefaultTuition(className) {
  return (CLASS_FEE_SCHEDULES[className] || {}).tuition || 0;
}

if (typeof window !== "undefined") {
  window.SCHOOL_SECTIONS      = SCHOOL_SECTIONS;
  window.ALL_CLASSES          = ALL_CLASSES;
  window.EXPENSE_ACCOUNTS     = EXPENSE_ACCOUNTS;
  window.FEE_CATEGORIES       = FEE_CATEGORIES;
  window.CLASS_FEE_SCHEDULES  = CLASS_FEE_SCHEDULES;
  window.getSectionByClass    = getSectionByClass;
  window.getClassFeeSchedule  = getClassFeeSchedule;
  window.getClassFeeItems     = getClassFeeItems;
  window.getClassDefaultTuition = getClassDefaultTuition;
}

// ─── Day Care / Creche 2026/2027 Monthly Billing Cycles ─────────────────────
const DAYCARE_BILLING_CYCLES = [
  { id: "Month 1", label: "Month 1 (14 Sep – 13 Oct 2026)", shortLabel: "Month 1 (14 Sep – 13 Oct)", term: "1st Term", startDate: "2026-09-14", endDate: "2026-10-13" },
  { id: "Month 2", label: "Month 2 (14 Oct – 13 Nov 2026)", shortLabel: "Month 2 (14 Oct – 13 Nov)", term: "1st Term", startDate: "2026-10-14", endDate: "2026-11-13" },
  { id: "Month 3", label: "Month 3 (14 Nov – 13 Dec 2026)", shortLabel: "Month 3 (14 Nov – 13 Dec)", term: "1st Term", startDate: "2026-11-14", endDate: "2026-12-13" },
  { id: "Month 4", label: "Month 4 (14 Dec – 13 Jan 2027)", shortLabel: "Month 4 (14 Dec – 13 Jan)", term: "1st Term", startDate: "2026-12-14", endDate: "2027-01-13" },
  { id: "Month 5", label: "Month 5 (14 Jan – 13 Feb 2027)", shortLabel: "Month 5 (14 Jan – 13 Feb)", term: "2nd Term", startDate: "2027-01-14", endDate: "2027-02-13" },
  { id: "Month 6", label: "Month 6 (14 Feb – 13 Mar 2027)", shortLabel: "Month 6 (14 Feb – 13 Mar)", term: "2nd Term", startDate: "2027-02-14", endDate: "2027-03-13" },
  { id: "Month 7", label: "Month 7 (14 Mar – 13 Apr 2027)", shortLabel: "Month 7 (14 Mar – 13 Apr)", term: "2nd Term", startDate: "2027-03-14", endDate: "2027-04-13" },
  { id: "Month 8", label: "Month 8 (14 Apr – 13 May 2027)", shortLabel: "Month 8 (14 Apr – 13 May)", term: "3rd Term", startDate: "2027-04-14", endDate: "2027-05-13" },
  { id: "Month 9", label: "Month 9 (14 May – 13 Jun 2027)", shortLabel: "Month 9 (14 May – 13 Jun)", term: "3rd Term", startDate: "2027-05-14", endDate: "2027-06-13" },
  { id: "Month 10", label: "Month 10 (14 Jun – 13 Jul 2027)", shortLabel: "Month 10 (14 Jun – 13 Jul)", term: "3rd Term", startDate: "2027-06-14", endDate: "2027-07-13" },
  { id: "Month 11", label: "Month 11 (14 Jul – 13 Aug 2027)", shortLabel: "Month 11 (14 Jul – 13 Aug)", term: "Summer / Holiday", startDate: "2027-07-14", endDate: "2027-08-13" },
  { id: "Month 12", label: "Month 12 (14 Aug – 13 Sep 2027)", shortLabel: "Month 12 (14 Aug – 13 Sep)", term: "Summer / Holiday", startDate: "2027-08-14", endDate: "2027-09-13" }
];

// ─── Tutorial & Stakeholders Configuration (JSS 3 BECE & SS 3 WAEC) ──────────
const TUTORIAL_CLASSES = [
  { id: "JSS 3", name: "JSS 3 (BECE Exam)", exam: "BECE", defaultMonthlyFee: 10000, description: "Junior Secondary BECE Intensive Preparation" },
  { id: "SS 3", name: "SS 3 (WAEC Exam)", exam: "WAEC", defaultMonthlyFee: 15000, description: "Senior Secondary WAEC, NECO & UTME Intensive Preparation" }
];

const TUTORIAL_MONTHS = [
  { id: "october", label: "October 2026", shortLabel: "Oct 2026", order: 1, year: 2026, monthIndex: 9 },
  { id: "november", label: "November 2026", shortLabel: "Nov 2026", order: 2, year: 2026, monthIndex: 10 },
  { id: "december", label: "December 2026", shortLabel: "Dec 2026", order: 3, year: 2026, monthIndex: 11 },
  { id: "january", label: "January 2027", shortLabel: "Jan 2027", order: 4, year: 2027, monthIndex: 0 },
  { id: "february", label: "February 2027", shortLabel: "Feb 2027", order: 5, year: 2027, monthIndex: 1 },
  { id: "march", label: "March 2027", shortLabel: "Mar 2027", order: 6, year: 2027, monthIndex: 2 },
  { id: "april", label: "April 2027", shortLabel: "Apr 2027", order: 7, year: 2027, monthIndex: 3 },
  { id: "may", label: "May 2027", shortLabel: "May 2027", order: 8, year: 2027, monthIndex: 4 },
  { id: "june", label: "June 2027", shortLabel: "Jun 2027", order: 9, year: 2027, monthIndex: 5 },
  { id: "july", label: "July 2027", shortLabel: "Jul 2027", order: 10, year: 2027, monthIndex: 6 }
];

const TUTORIAL_FEE_CATEGORIES = [
  { id: "monthly_tuition", name: "Monthly Tutorial Fee", isMonthly: true, description: "Monthly tuition starting from October" },
  { id: "bece_exam_fee", name: "BECE Examination Fee", forClass: "JSS 3", defaultAmount: 25000 },
  { id: "bece_lesson_fee", name: "BECE Special Extension Lesson", forClass: "JSS 3", defaultAmount: 10000 },
  { id: "waec_exam_fee", name: "WAEC Examination Fee", forClass: "SS 3", defaultAmount: 65000 },
  { id: "neco_exam_fee", name: "NECO Examination Fee", forClass: "SS 3", defaultAmount: 60000 },
  { id: "mock_exams_fee", name: "Mock Examination Fee", defaultAmount: 10000 },
  { id: "waec_logistics", name: "WAEC/NECO Practical & Logistics Fee", forClass: "SS 3", defaultAmount: 20000 },
  { id: "waec_id_card", name: "WAEC / Exam ID Card Fee", defaultAmount: 4000 },
  { id: "camping_fee", name: "Intensive Weekend / Camping Fee", defaultAmount: 15000 },
  { id: "tutorial_materials", name: "Tutorial Books & Study Materials", defaultAmount: 5000 },
  { id: "optional_special", name: "Other Special / Optional Fee", isCustom: true }
];

if (typeof window !== "undefined") {
  window.DAYCARE_BILLING_CYCLES = DAYCARE_BILLING_CYCLES;
  window.TUTORIAL_CLASSES = TUTORIAL_CLASSES;
  window.TUTORIAL_MONTHS = TUTORIAL_MONTHS;
  window.TUTORIAL_FEE_CATEGORIES = TUTORIAL_FEE_CATEGORIES;
}

// ─── Default Configuration & Clean State ─────────────────────────────────────
const DEFAULT_DATA = {
  config: {
    schoolName:     "OJ SCHOOLS",
    motto:          "Knowledge, Diligence & Distinction",
    address:        "OJ Schools Educational Complex, Lagos / Ogun State, Nigeria",
    contactEmail:   "info@oj-schools.firebaseapp.com",
    phone:          "08031234567",
    adminContact:   "08031234567",
    currentSession: "2026/2027",
    currentTerm:    "1st Term",
    currency:       "\u20a6"
  },
  classes:       ALL_CLASSES,
  feeCategories: FEE_CATEGORIES,
  students:      typeof OFFICIAL_STUDENTS_DATA !== "undefined" ? OFFICIAL_STUDENTS_DATA : [],
  payments:      typeof OFFICIAL_PAYMENTS_DATA !== "undefined" ? OFFICIAL_PAYMENTS_DATA : [],
  expenses:      [],
  staff:         [],
  salaries:      [],
  staffLoans:    [],
  stocks:           [],
  stockSales:       [],
  stockRestocks:    [],
  tutorialStudents: [],
  tutorialPayments: [],
  _pendingDeletes:  [],
  _tombstones:   {},
  auditLogs: [{
    id:          "LOG-INIT",
    timestamp:   Date.now(),
    date:        new Date().toLocaleString("en-GB"),
    action:      "SYSTEM_INITIALIZE",
    entity:      "system",
    performedBy: "System",
    user:        "System",
    details:     "OJ Schools Bursary & Records Database v2 initialized."
  }]
};

// ─── LocalStorage & Persistence Engine ───────────────────────────────────────
class OJSchoolsDB {
  static _cache = null;
  static KEY = "OJ_SCHOOLS_DB_V2_LIVE";
  static SEED_KEY = "OJ_STUDENTS_SEEDED_2026_V1";
  static SEED_PAYMENTS_KEY = "OJ_PAYMENTS_SEEDED_2026_V3";

  static init() {
    const raw = localStorage.getItem(this.KEY);
    if (!raw) {
      // Migrate from v1 key if present
      const old = localStorage.getItem("OJ_SCHOOLS_DB_V1_LIVE");
      if (old) {
        try {
          const parsed  = JSON.parse(old);
          const fresh   = JSON.parse(JSON.stringify(DEFAULT_DATA));
          fresh.students  = (parsed.students && parsed.students.length > 0)
            ? parsed.students
            : (typeof OFFICIAL_STUDENTS_DATA !== "undefined" ? OFFICIAL_STUDENTS_DATA : []);
          fresh.payments  = parsed.payments  || [];
          fresh.expenses  = parsed.expenses  || [];
          fresh.auditLogs = parsed.auditLogs || fresh.auditLogs;
          if (parsed.config) fresh.config = { ...fresh.config, ...parsed.config };
          localStorage.setItem(this.KEY, JSON.stringify(fresh));
          localStorage.removeItem("OJ_SCHOOLS_DB_V1_LIVE");
          localStorage.setItem(this.SEED_KEY, "true");
          return;
        } catch (e) {
          localStorage.setItem(this.KEY, JSON.stringify(DEFAULT_DATA));
          localStorage.setItem(this.SEED_KEY, "true");
          return;
        }
      } else {
        localStorage.setItem(this.KEY, JSON.stringify(DEFAULT_DATA));
        localStorage.setItem(this.SEED_KEY, "true");
        return;
      }
    }

    // Auto-seed existing localStorage if official roster not yet merged
    if (!localStorage.getItem(this.SEED_KEY) && typeof OFFICIAL_STUDENTS_DATA !== "undefined") {
      try {
        const data = JSON.parse(raw);
        if (!data.students || data.students.length === 0) {
          data.students = JSON.parse(JSON.stringify(OFFICIAL_STUDENTS_DATA));
        } else {
          const existingIds = new Set(data.students.map(s => s.id));
          const existingRegNos = new Set(data.students.map(s => (s.regNo || "").toUpperCase()));
          const existingNames = new Set(data.students.map(s => `${s.firstName} ${s.lastName}`.trim().toUpperCase()));
          for (const s of OFFICIAL_STUDENTS_DATA) {
            const fullName = `${s.firstName} ${s.lastName}`.trim().toUpperCase();
            if (!existingIds.has(s.id) && !existingRegNos.has(s.regNo.toUpperCase()) && !existingNames.has(fullName)) {
              data.students.push(s);
            }
          }
        }
        localStorage.setItem(this.KEY, JSON.stringify(data));
        localStorage.setItem(this.SEED_KEY, "true");
      } catch (_) {
        localStorage.setItem(this.SEED_KEY, "true");
      }
    }

    // ── Auto-seed official payments & recovery guard ──────────────────
    try {
      const rawDb2 = localStorage.getItem(this.KEY);
      if (rawDb2) {
        const dbData = JSON.parse(rawDb2);
        let needsSave = false;

        // Clean out any erroneous tombstones for official seed payments
        if (dbData._tombstones && typeof dbData._tombstones === "object") {
          for (const k of Object.keys(dbData._tombstones)) {
            if (k.startsWith("PAY-2026-") || k.includes("PAY-2026-")) {
              delete dbData._tombstones[k];
              needsSave = true;
            }
          }
        }

        // Ensure official payments are fully seeded
        if (typeof OFFICIAL_PAYMENTS_DATA !== "undefined" && Array.isArray(OFFICIAL_PAYMENTS_DATA) && OFFICIAL_PAYMENTS_DATA.length > 0) {
          if (!Array.isArray(dbData.payments) || dbData.payments.length === 0) {
            dbData.payments = JSON.parse(JSON.stringify(OFFICIAL_PAYMENTS_DATA)).map(function(p) { p._pendingUpload = true; return p; });
            needsSave = true;
          } else {
            const existingPayIds = new Set(dbData.payments.map(function(p) { return p.id; }));
            for (var pi = 0; pi < OFFICIAL_PAYMENTS_DATA.length; pi++) {
              var seedPay = OFFICIAL_PAYMENTS_DATA[pi];
              if (!existingPayIds.has(seedPay.id)) {
                var cloned = JSON.parse(JSON.stringify(seedPay));
                cloned._pendingUpload = true;
                dbData.payments.push(cloned);
                needsSave = true;
              }
            }
          }
        }

        // Recalculate student balances
        if (needsSave || !localStorage.getItem(this.SEED_PAYMENTS_KEY)) {
          if (Array.isArray(dbData.students) && Array.isArray(dbData.payments)) {
            var paysByStudent = {};
            dbData.payments.forEach(function(p) {
              if (!paysByStudent[p.studentId]) paysByStudent[p.studentId] = [];
              paysByStudent[p.studentId].push(p);
            });
            dbData.students.forEach(function(s) {
              var stuPays = paysByStudent[s.id] || [];
              var totalPaid = stuPays.reduce(function(sum, p) { return sum + (Number(p.amount) || 0); }, 0);
              var termFee = Number(s.termFee) || 0;
              var arrears = Number(s.arrears) || 0;
              var totalExpected = termFee + arrears;
              s.totalPaid = totalPaid;
              s.balance = Math.max(0, totalExpected - totalPaid);
              s.clearanceStatus = (s.balance === 0 && totalExpected > 0) ? "Cleared" : "Pending";
            });
          }
          this._cache = dbData;
          localStorage.setItem(this.KEY, JSON.stringify(dbData));
          localStorage.setItem(this.SEED_PAYMENTS_KEY, "true");
        }
      }
    } catch (_err) {
      console.warn("[OJ Schools] Payment init notice:", _err);
    }
  }

  static get() {
    if (this._cache) return this._cache;
    this.init();
    try {
      const data = JSON.parse(localStorage.getItem(this.KEY));
      if (!data.students)      data.students      = [];
      if (!data.payments)      data.payments      = [];
      if (!data.expenses)      data.expenses      = [];
      if (!data.staff)         data.staff         = [];
      if (!data.salaries)      data.salaries      = [];
      if (!data.staffLoans)    data.staffLoans    = [];
      if (!data.stocks)           data.stocks           = [];
      if (!data.stockSales)       data.stockSales       = [];
      if (!data.stockRestocks)    data.stockRestocks    = [];
      if (!data.tutorialStudents) data.tutorialStudents = [];
      if (!data.tutorialPayments) data.tutorialPayments = [];
      if (!data.auditLogs)        data.auditLogs        = [];
      if (!data.config)        data.config        = DEFAULT_DATA.config;
      data.feeCategories = FEE_CATEGORIES;
      data.classes       = ALL_CLASSES;

      // Anti-orphan guard
      const validIds = new Set(data.students.map(s => s.id));
      if (data.payments.some(p => p.studentId && !validIds.has(p.studentId))) {
        data.payments = data.payments.filter(p => !p.studentId || validIds.has(p.studentId));
        this.save(data, false);
      }
      this._cache = data;
      return data;
    } catch (e) {
      localStorage.setItem(this.KEY, JSON.stringify(DEFAULT_DATA));
      return JSON.parse(JSON.stringify(DEFAULT_DATA));
    }
  }

  static save(data, triggerCloudSync = true) {
    this._cache = data;
    localStorage.setItem(this.KEY, JSON.stringify(data));
    if (triggerCloudSync && window.OJSchoolsFirebase &&
        typeof window.OJSchoolsFirebase.syncWithCloud === "function") {
      window.OJSchoolsFirebase.syncWithCloud();
    }
  }

  static clearAllData() {
    localStorage.setItem(this.KEY, JSON.stringify(DEFAULT_DATA));
    this._cache = null;
    if (window.OJSchoolsApp && window.OJSchoolsApp.refreshCurrentTab) {
      window.OJSchoolsApp.refreshCurrentTab();
    }
  }

  static invalidateCache() {
    this._cache = null;
  }

  // ── Category & Breakdown Helpers ──
  static getClasses() { return ALL_CLASSES; }
  static getSections() { return SCHOOL_SECTIONS; }
  static getFeeCategories(className = "") {
    const all = this.get().feeCategories || FEE_CATEGORIES;
    if (!className) return all;
    const isSS3 = className.includes("SSS 3") || className.includes("SS 3");
    const isJSS3 = className.includes("JSS 3");
    return all.filter(c => {
      if (!c.forClass) return true;
      if (c.forClass === "SSS 3" || c.forClass === "SS 3") return isSS3;
      if (c.forClass === "JSS 3") return isJSS3;
      return false;
    });
  }

  static isTuitionCategory(category, categoryName = "") {
    if (!category && !categoryName) return false;
    if (["tuition", "school_fees", "daycare_fee", "tutorial_fee"].includes(category)) return true;
    if (category === "multi" || category === "multi_item") return false;
    return /school fee|tuition|day care|creche|term fee/i.test(categoryName || category);
  }

  static getPaymentBreakdown(payment) {
    if (!payment) return { arrearsRecovered: 0, termFeePaid: 0, otherFeesPaid: 0, totalAmount: 0 };
    const totalAmount = Number(payment.amount) || 0;
    if (Array.isArray(payment.items) && payment.items.length > 0) {
      let tuitionSum = 0, otherSum = 0;
      payment.items.forEach(it => {
        const itAmt = Number(it.amount) || 0;
        if (it.id === "arrears" || it.category === "arrears") tuitionSum += itAmt;
        else if (this.isTuitionCategory(it.id || it.category, it.name || it.categoryName)) tuitionSum += itAmt;
        else otherSum += itAmt;
      });
      const arrearsRecovered = Number(payment.arrearsDeducted) || 0;
      const termFeePaid = Number(payment.termFeePaid) !== undefined && payment.termFeePaid !== undefined
        ? Number(payment.termFeePaid) || 0
        : Math.max(0, Math.round((tuitionSum - arrearsRecovered) * 100) / 100);
      const otherFeesPaid = Number(payment.otherFeesPaid) !== undefined && payment.otherFeesPaid !== undefined
        ? Number(payment.otherFeesPaid) || 0
        : Math.round(otherSum * 100) / 100;
      return {
        arrearsRecovered: Math.round(arrearsRecovered * 100) / 100,
        termFeePaid: Math.round(termFeePaid * 100) / 100,
        otherFeesPaid: Math.round(otherFeesPaid * 100) / 100,
        totalAmount
      };
    }
    return {
      arrearsRecovered: Number(payment.arrearsDeducted) || 0,
      termFeePaid: Number(payment.termFeePaid) || 0,
      otherFeesPaid: Number(payment.otherFeesPaid) || 0,
      totalAmount
    };
  }

  static matchPaymentCategory(itemOrPayment, cat) {
    if (!itemOrPayment || !cat) return false;
    const catId = typeof cat === "string" ? cat : (cat.id || "");
    const catName = typeof cat === "string" ? "" : (cat.name || "");
    const cId = String(itemOrPayment.category || itemOrPayment.id || "").trim().toLowerCase();
    const cName = String(itemOrPayment.categoryName || itemOrPayment.name || "").trim().toLowerCase();
    const targetId = catId.trim().toLowerCase();
    const targetName = catName.trim().toLowerCase();
    if (cId === targetId) return true;
    if (targetName && cName && (cName.includes(targetName) || (targetName.includes(cName) && cName.length > 5))) return true;
    if (targetId === "tuition" && (cId === "school_fees" || /tuition|school fee/i.test(cName))) return true;
    return false;
  }

  static getStudentCatPaidTotal(paymentsList, cat) {
    let total = 0;
    if (!Array.isArray(paymentsList)) return 0;
    paymentsList.forEach(p => {
      if (!p) return;
      if (Array.isArray(p.items) && p.items.length > 0) {
        p.items.forEach(it => {
          if (this.matchPaymentCategory(it, cat)) total += Number(it.amount) || 0;
        });
      } else if (this.matchPaymentCategory(p, cat)) {
        total += Number(p.amount) || 0;
      }
    });
    return Math.round(total * 100) / 100;
  }

  // ── Config ──
  static getConfig() { return this.get().config; }

  static updateConfig(partialConfig) {
    const data = this.get();
    data.config = { ...data.config, ...partialConfig };
    this.save(data);
    this.logAction("CONFIG_UPDATE", "Admin", "Updated school configuration.");
    return data.config;
  }

  // ── Students ──
  static getStudents()      { return this.get().students; }
  static getStudentById(id) { return this.getStudents().find(s => s.id === id) || null; }

  static saveStudent(studentData) {
    const data = this.get();
    const idx  = data.students.findIndex(s => s.id === studentData.id);

    studentData.termFee = Number(studentData.termFee) || 0;
    studentData.arrears = Number(studentData.arrears) || 0;
    studentData.updatedAt = new Date().toISOString();
    studentData._pendingUpload = true;
    if (!studentData.status)          studentData.status          = "Active";
    if (!studentData.clearanceStatus) studentData.clearanceStatus = "Pending";
    if (!studentData.enrolledDate)    studentData.enrolledDate    = new Date().toISOString().split("T")[0];
    if (!studentData.section) {
      const sec = getSectionByClass(studentData.currentClass);
      studentData.section = sec ? sec.id : "primary";
    }

    let action = "ENROLL_STUDENT";
    let details = "";
    let savedStudent = null;
    if (idx >= 0) {
      data.students[idx] = { ...data.students[idx], ...studentData };
      savedStudent = data.students[idx];
      action = "UPDATE_STUDENT";
      details = `Updated ${savedStudent.firstName} ${savedStudent.lastName} (${savedStudent.regNo})`;
    } else {
      if (!studentData.id) studentData.id = "STU-" + Date.now().toString(36).toUpperCase() + Math.random().toString(36).substring(2,6).toUpperCase();
      if (!studentData.createdAt) studentData.createdAt = new Date().toISOString();
      data.students.unshift(studentData);
      savedStudent = studentData;
      details = `Enrolled ${savedStudent.firstName} ${savedStudent.lastName} into ${savedStudent.currentClass}`;
    }

    if (!data.auditLogs) data.auditLogs = [];
    const log = {
      id:          "LOG-" + Date.now().toString(36).toUpperCase() + Math.random().toString(36).substring(2,5).toUpperCase(),
      timestamp:   Date.now(),
      date:        new Date().toLocaleString("en-GB"),
      action,
      entity:      "students",
      entityId:    savedStudent.id,
      performedBy: "Admin",
      user:        "Admin",
      details
    };
    data.auditLogs.unshift(log);
    if (data.auditLogs.length > 500) data.auditLogs.pop();

    this.recalculateAllStudentBalances(data);
    this.save(data, false);

    // Non-blocking background Firestore Cloud Sync (UI reflects immediately)
    setTimeout(() => {
      const fb = (typeof window !== "undefined") ? (window.OJSchoolsFirebase || window.RichVineFirebase) : null;
      if (fb) {
        if (typeof fb.saveStudent === "function") fb.saveStudent(savedStudent);
        if (typeof fb.saveLog === "function") fb.saveLog(log);
      }
    }, 0);
    return savedStudent;
  }

  static updateStudent(id, fields) {
    const db = this.get();
    const idx = (db.students || []).findIndex(s => s.id === id);
    if (idx === -1) return null;
    const prev = db.students[idx];
    const merged = { ...prev, ...fields, updatedAt: new Date().toISOString(), _pendingUpload: true };
    if (fields.currentClass) {
      merged.section = (getSectionByClass(fields.currentClass) || {}).id || prev.section || "primary";
    }
    if (fields.hasOwnProperty("arrears") || fields.hasOwnProperty("openingArrears")) {
      merged.arrears = Number(fields.openingArrears !== undefined ? fields.openingArrears : fields.arrears) || 0;
    }
    if (fields.hasOwnProperty("termFee")) {
      merged.termFee = Number(fields.termFee) || 0;
    }
    db.students[idx] = merged;
    this.recalculateAllStudentBalances(db);
    const log = this._buildLog("UPDATE_STUDENT", `Updated learner record: ${merged.firstName} ${merged.lastName} (${merged.regNo})`);
    log.entity = "students";
    log.entityId = merged.id;
    if (!db.auditLogs) db.auditLogs = [];
    db.auditLogs.unshift(log);
    this.save(db, false);
    setTimeout(() => {
      const fb = (typeof window !== "undefined") ? (window.OJSchoolsFirebase || window.RichVineFirebase) : null;
      if (fb) {
        if (typeof fb.saveStudent === "function") fb.saveStudent(db.students[idx]);
        if (typeof fb.saveLog === "function") fb.saveLog(log);
      }
    }, 0);
    return db.students[idx];
  }

  static deleteStudent(studentId) {
    const data = this.get();
    const stu = (data.students || []).find(s => s.id === studentId);
    if (!stu) return false;

    if (!data._pendingDeletes) data._pendingDeletes = [];
    if (!data._tombstones) data._tombstones = {};

    const studentFullName = `${stu.firstName} ${stu.lastName}`.trim().toLowerCase();
    const regNo = (stu.regNo || "").trim().toLowerCase();

    // Gather and remove ALL payments belonging to this student
    const studentPayments = (data.payments || []).filter(p =>
      p.studentId === studentId ||
      (p.studentName && p.studentName.trim().toLowerCase() === studentFullName) ||
      (regNo && p.studentRegNo && p.studentRegNo.trim().toLowerCase() === regNo) ||
      (regNo && p.receiptNumber && p.receiptNumber.toLowerCase().includes(regNo)) ||
      (regNo && p.receiptNo && p.receiptNo.toLowerCase().includes(regNo))
    );
    const deletedPaymentIds = studentPayments.map(p => p.id);
    const deletedRevenue = studentPayments.reduce((s, p) => s + (Number(p.amount) || 0), 0);

    // Remove payments locally
    data.payments = (data.payments || []).filter(p => !deletedPaymentIds.includes(p.id) && p.studentId !== studentId);

    // Track pending deletes & tombstones for cloud backend
    deletedPaymentIds.forEach(pId => {
      data._pendingDeletes.push({ col: "payments", id: pId });
      data._tombstones[pId] = Date.now();
    });
    data._pendingDeletes.push({ col: "students", id: studentId });
    data._tombstones[studentId] = Date.now();

    // Remove student locally
    data.students = (data.students || []).filter(s => s.id !== studentId);

    const revenueNote = deletedRevenue > 0
      ? ` | ${deletedPaymentIds.length} payment(s) purged (₦${deletedRevenue.toLocaleString()})`
      : "";

    const log = this._buildLog(
      "STUDENT_DELETED",
      `Permanently deleted learner: ${stu.firstName} ${stu.lastName} (${stu.regNo || "N/A"})${revenueNote}`
    );
    if (!data.auditLogs) data.auditLogs = [];
    data.auditLogs.unshift(log);
    if (data.auditLogs.length > 500) data.auditLogs.pop();

    this.save(data);

    // Direct Firestore Cloud Backend Deletion
    const fb = (typeof window !== "undefined") ? (window.OJSchoolsFirebase || window.RichVineFirebase) : null;
    if (fb) {
      if (typeof fb.deleteStudent === "function") fb.deleteStudent(studentId);
      for (const pId of deletedPaymentIds) {
        if (typeof fb.deletePayment === "function") fb.deletePayment(pId);
      }
      if (typeof fb.saveLog === "function") fb.saveLog(log);
    }
    return true;
  }

  // ── Balance Calculation ──
  static getStudentBalance(studentId) {
    const db = this.get();
    if (!db) return null;
    const student = (db.students || []).find(s => s.id === studentId);
    if (!student) return null;

    const termFee        = Number(student.termFee) || 0;
    const openingArrears = Number(student.arrears) || 0;
    const allPays        = db.payments || [];

    let totalPaid = 0, arrearsPaid = 0, termFeePaid = 0, otherFeesPaid = 0;
    for (let i = 0; i < allPays.length; i++) {
      const p = allPays[i];
      if (p.studentId === studentId) {
        totalPaid     += Number(p.amount)          || 0;
        arrearsPaid   += Number(p.arrearsDeducted) || 0;
        termFeePaid   += Number(p.termFeePaid)     || 0;
        otherFeesPaid += Number(p.otherFeesPaid)   || 0;
      }
    }

    const arrearsRemaining = Math.max(0, openingArrears - arrearsPaid);
    const termFeeRemaining = Math.max(0, termFee - (termFeePaid + otherFeesPaid));
    const totalOutstanding = arrearsRemaining + termFeeRemaining;

    return {
      student, termFee, openingArrears,
      arrearsPaid, arrearsRemaining,
      termFeePaid, termFeeRemaining,
      otherFeesPaid, totalPaid, totalOutstanding,
      isCleared: totalOutstanding <= 0 || student.clearanceStatus === "Cleared"
    };
  }

  // ── Payments ──
  static getPayments() { return this.get().payments; }

  static savePayment(paymentData) {
    const data    = this.get();
    const student = data.students.find(s => s.id === paymentData.studentId);
    if (!student) throw new Error("Learner not found for this payment.");

    const totalAmount = Number(paymentData.amount) || 0;
    if (totalAmount <= 0) throw new Error("Payment amount must be greater than zero.");

    const bal = this.getStudentBalance(student.id);
    const remainingArrears = bal ? bal.arrearsRemaining : 0;

    let arrearsDeducted = 0, termFeePaid = 0, otherFeesPaid = 0;

    if (Array.isArray(paymentData.items) && paymentData.items.length > 0) {
      paymentData.items.forEach(item => {
        const amt = Number(item.amount) || 0;
        if (item.id === "arrears" || item.category === "arrears") {
          arrearsDeducted += amt;
        } else if (["tuition","school_fees","tutorial_fee"].includes(item.id)) {
          termFeePaid += amt;
        } else {
          otherFeesPaid += amt;
        }
      });
    } else {
      // Automatic arrears-first
      if (remainingArrears > 0) arrearsDeducted = Math.min(totalAmount, remainingArrears);
      const leftover = totalAmount - arrearsDeducted;
      if (leftover > 0) termFeePaid = leftover;
    }

    if (!paymentData.id)            paymentData.id            = "PAY-" + Date.now().toString(36).toUpperCase() + Math.random().toString(36).substring(2,5).toUpperCase();
    if (!paymentData.receiptNumber) paymentData.receiptNumber = "OJS-" + new Date().getFullYear() + "-" + Math.floor(100000 + Math.random() * 900000);
    if (!paymentData.receiptNo)     paymentData.receiptNo     = paymentData.receiptNumber;
    if (!paymentData.date)          paymentData.date          = new Date().toISOString().split("T")[0];
    if (!paymentData.timestamp)     paymentData.timestamp     = Date.now();
    if (!paymentData.createdAt)     paymentData.createdAt     = new Date().toISOString();
    paymentData.updatedAt       = new Date().toISOString();
    paymentData.academicSession = paymentData.academicSession || (data.config && data.config.currentSession) || "2026/2027";
    paymentData.term            = paymentData.term || (data.config && data.config.currentTerm) || "1st Term";

    paymentData.arrearsDeducted = arrearsDeducted;
    paymentData.termFeePaid     = termFeePaid;
    paymentData.otherFeesPaid   = otherFeesPaid;
    paymentData.studentName     = `${student.firstName} ${student.lastName}`.trim();
    paymentData.studentClass    = student.currentClass;
    paymentData.studentRegNo    = student.regNo;
    paymentData.section         = student.section || (getSectionByClass(student.currentClass)||{id:"primary"}).id;
    paymentData._pendingUpload  = true;

    data.payments.unshift(paymentData);
    this.recalculateAllStudentBalances(data);
    const updatedStudent = (data.students || []).find(s => s.id === student.id);
    if (updatedStudent) updatedStudent._pendingUpload = true;

    const log = this._buildLog(
      "RECORD_PAYMENT",
      `\u20a6${totalAmount.toLocaleString()} for ${paymentData.studentName} (${paymentData.receiptNumber})`
    );
    log.entity = "payments";
    log.entityId = paymentData.id;
    if (paymentData.recordedBy) log.performedBy = paymentData.recordedBy;
    if (!data.auditLogs) data.auditLogs = [];
    data.auditLogs.unshift(log);
    if (data.auditLogs.length > 500) data.auditLogs.pop();

    this.save(data, false);

    // Non-blocking background Firestore Cloud Persistence (Admin sees immediately)
    setTimeout(() => {
      const fb = (typeof window !== "undefined") ? (window.OJSchoolsFirebase || window.RichVineFirebase) : null;
      if (fb) {
        if (typeof fb.savePayment === "function") fb.savePayment(paymentData);
        if (updatedStudent && typeof fb.saveStudent === "function") fb.saveStudent(updatedStudent);
        if (typeof fb.saveLog === "function") fb.saveLog(log);
      }
    }, 0);
    return paymentData;
  }

  static updatePayment(id, fields) {
    const db = this.get();
    const idx = (db.payments || []).findIndex(p => p.id === id);
    if (idx === -1) return null;
    const prev = db.payments[idx];
    const allowed = ["amount", "category", "categoryName", "method", "paymentMethod", "date", "reference", "notes", "term", "description", "items"];
    allowed.forEach(k => {
      if (Object.prototype.hasOwnProperty.call(fields, k)) prev[k] = fields[k];
    });
    if (fields.paymentMethod && !fields.method) prev.method = fields.paymentMethod;
    if (fields.method && !fields.paymentMethod) prev.paymentMethod = fields.method;
    prev.amount = Math.round((Number(prev.amount) || 0) * 100) / 100;

    let arrearsDeducted = 0, termFeePaid = 0, otherFeesPaid = 0;
    if (Array.isArray(prev.items) && prev.items.length > 0) {
      prev.items.forEach(item => {
        const amt = Number(item.amount) || 0;
        if (item.id === "arrears" || item.category === "arrears") arrearsDeducted += amt;
        else if (this.isTuitionCategory(item.id || item.category, item.name || item.categoryName)) termFeePaid += amt;
        else otherFeesPaid += amt;
      });
    } else if (this.isTuitionCategory(prev.category, prev.categoryName)) {
      const stu = (db.students || []).find(s => s.id === prev.studentId);
      const otherPaidArrears = (db.payments || []).filter(p => p.id !== prev.id && p.studentId === prev.studentId).reduce((s, p) => s + (Number(p.arrearsDeducted) || 0), 0);
      const remArr = Math.max(0, (Number(stu?.arrears) || 0) - otherPaidArrears);
      arrearsDeducted = Math.min(prev.amount, remArr);
      termFeePaid = Math.max(0, prev.amount - arrearsDeducted);
    } else {
      otherFeesPaid = prev.amount;
    }

    prev.arrearsDeducted = Math.round(arrearsDeducted * 100) / 100;
    prev.termFeePaid     = Math.round(termFeePaid * 100) / 100;
    prev.otherFeesPaid   = Math.round(otherFeesPaid * 100) / 100;
    prev.updatedAt       = new Date().toISOString();
    prev._pendingUpload  = true;
    db.payments[idx] = prev;

    this.recalculateAllStudentBalances(db);
    const updatedStudent = (db.students || []).find(s => s.id === prev.studentId);
    const log = this._buildLog("PAYMENT_UPDATED", `Updated receipt #${prev.receiptNumber || prev.receiptNo} for ${prev.studentName}: ₦${prev.amount.toLocaleString()}`);
    log.entity = "payments";
    log.entityId = prev.id;
    if (!db.auditLogs) db.auditLogs = [];
    db.auditLogs.unshift(log);
    this.save(db, false);

    setTimeout(() => {
      const fb = (typeof window !== "undefined") ? (window.OJSchoolsFirebase || window.RichVineFirebase) : null;
      if (fb) {
        if (typeof fb.savePayment === "function") fb.savePayment(prev);
        if (updatedStudent && typeof fb.saveStudent === "function") fb.saveStudent(updatedStudent);
        if (typeof fb.saveLog === "function") fb.saveLog(log);
      }
    }, 0);
    return prev;
  }

  static deletePayment(paymentId) {
    const data = this.get();
    const idx = (data.payments || []).findIndex(p => p.id === paymentId);
    if (idx === -1) return false;
    const payment = data.payments[idx];
    const studentId = payment.studentId;

    data.payments.splice(idx, 1);

    if (!data._pendingDeletes) data._pendingDeletes = [];
    if (!data._tombstones) data._tombstones = {};
    data._pendingDeletes.push({ col: "payments", id: paymentId });
    data._tombstones[paymentId] = Date.now();

    // Rebalance student balance
    if (typeof this.recalculateAllStudentBalances === "function") {
      this.recalculateAllStudentBalances(data);
    }

    const log = this._buildLog(
      "PAYMENT_DELETED",
      `Voided payment receipt #${payment.receiptNumber || payment.receiptNo || paymentId} for ${payment.studentName || "learner"}: ₦${Number(payment.amount || 0).toLocaleString()}`
    );
    if (!data.auditLogs) data.auditLogs = [];
    data.auditLogs.unshift(log);
    this.save(data);

    // Direct Firestore Cloud Backend Deletion
    const fb = (typeof window !== "undefined") ? (window.OJSchoolsFirebase || window.RichVineFirebase) : null;
    if (fb) {
      if (typeof fb.deletePayment === "function") fb.deletePayment(paymentId);
      const updatedStudent = (data.students || []).find(s => s.id === studentId);
      if (updatedStudent && typeof fb.saveStudent === "function") fb.saveStudent(updatedStudent);
      if (typeof fb.saveLog === "function") fb.saveLog(log);
    }
    return true;
  }

  // ── Expenses ──
  static getExpenses() { return this.get().expenses; }

  static saveExpense(expenseData) {
    const data = this.get();
    if (!expenseData.id)         expenseData.id         = "EXP-" + Date.now().toString(36).toUpperCase() + Math.random().toString(36).substring(2,5).toUpperCase();
    if (!expenseData.date)       expenseData.date       = new Date().toISOString().split("T")[0];
    if (!expenseData.account)    expenseData.account    = "general";
    if (!expenseData.section)    expenseData.section    = expenseData.account;
    if (!expenseData.category)   expenseData.category   = expenseData.title || "General";
    if (!expenseData.period)     expenseData.period     = "monthly";
    if (!expenseData.recordedBy) expenseData.recordedBy = "Bursar";
    expenseData.amount = Number(expenseData.amount) || 0;
    expenseData.updatedAt = new Date().toISOString();
    expenseData._pendingUpload = true;

    const idx = data.expenses.findIndex(e => e.id === expenseData.id);
    let savedExp = null;
    let action = "LOG_EXPENSE";
    let details = `Logged: ${expenseData.title} (\u20a6${expenseData.amount.toLocaleString()}) under ${expenseData.section}`;
    if (idx >= 0) {
      data.expenses[idx] = { ...data.expenses[idx], ...expenseData };
      savedExp = data.expenses[idx];
      action = "UPDATE_EXPENSE";
      details = `Updated expense: ${savedExp.title}`;
    } else {
      if (!expenseData.createdAt) expenseData.createdAt = new Date().toISOString();
      data.expenses.unshift(expenseData);
      savedExp = expenseData;
    }

    const log = this._buildLog(action, details);
    log.entity = "expenses";
    log.entityId = savedExp.id;
    if (!data.auditLogs) data.auditLogs = [];
    data.auditLogs.unshift(log);
    if (data.auditLogs.length > 500) data.auditLogs.pop();

    this.save(data, false);

    setTimeout(() => {
      const fb = (typeof window !== "undefined") ? (window.OJSchoolsFirebase || window.RichVineFirebase) : null;
      if (fb) {
        if (typeof fb.saveExpense === "function") fb.saveExpense(savedExp);
        if (typeof fb.saveLog === "function") fb.saveLog(log);
      }
    }, 0);
    return savedExp;
  }

  static addExpenses(expensesList) {
    if (!Array.isArray(expensesList) || !expensesList.length) return [];
    const saved = [];
    expensesList.forEach(exp => {
      saved.push(this.saveExpense({ ...exp }));
    });
    return saved;
  }

  static updateExpense(id, fields) {
    const db = this.get();
    const idx = (db.expenses || []).findIndex(e => e.id === id);
    if (idx === -1) return null;
    const prev = db.expenses[idx];
    const allowed = ["title", "description", "category", "amount", "period", "section", "account", "date", "term", "method", "paymentMethod", "notes"];
    allowed.forEach(k => {
      if (Object.prototype.hasOwnProperty.call(fields, k)) prev[k] = fields[k];
    });
    if (fields.description && !fields.title) prev.title = fields.description;
    if (fields.title && !fields.description) prev.description = fields.title;
    if (fields.section && !fields.account) prev.account = fields.section;
    if (fields.account && !fields.section) prev.section = fields.account;
    if (fields.paymentMethod && !fields.method) prev.method = fields.paymentMethod;
    if (fields.method && !fields.paymentMethod) prev.paymentMethod = fields.method;
    prev.amount = Math.round((Number(prev.amount) || 0) * 100) / 100;
    prev.updatedAt = new Date().toISOString();
    prev._pendingUpload = true;
    db.expenses[idx] = prev;

    const log = this._buildLog("EXPENSE_UPDATED", `Updated expense ${prev.title || prev.description}: ₦${prev.amount.toLocaleString()}`);
    log.entity = "expenses";
    log.entityId = prev.id;
    if (!db.auditLogs) db.auditLogs = [];
    db.auditLogs.unshift(log);
    this.save(db, false);
    setTimeout(() => {
      const fb = (typeof window !== "undefined") ? (window.OJSchoolsFirebase || window.RichVineFirebase) : null;
      if (fb) {
        if (typeof fb.saveExpense === "function") fb.saveExpense(prev);
        if (typeof fb.saveLog === "function") fb.saveLog(log);
      }
    }, 0);
    return prev;
  }

  static deleteExpense(expenseId) {
    const data = this.get();
    const exp = (data.expenses || []).find(e => e.id === expenseId);
    if (!exp) return false;

    data.expenses = (data.expenses || []).filter(e => e.id !== expenseId);

    if (!data._pendingDeletes) data._pendingDeletes = [];
    if (!data._tombstones) data._tombstones = {};
    data._pendingDeletes.push({ col: "expenses", id: expenseId });
    data._tombstones[expenseId] = Date.now();

    const log = this._buildLog(
      "EXPENSE_DELETED",
      `Deleted expense: ${exp.title || exp.description || "Expense"} — ₦${Number(exp.amount || 0).toLocaleString()} (${exp.category || exp.section || "General"})`
    );
    if (!data.auditLogs) data.auditLogs = [];
    data.auditLogs.unshift(log);
    this.save(data);

    // Direct Firestore Cloud Backend Deletion
    const fb = (typeof window !== "undefined") ? (window.OJSchoolsFirebase || window.RichVineFirebase) : null;
    if (fb) {
      if (typeof fb.deleteExpense === "function") fb.deleteExpense(expenseId);
      if (typeof fb.saveLog === "function") fb.saveLog(log);
    }
    return true;
  }

  // ── Clearance ──
  static toggleClearanceStatus(studentId, forceStatus = null) {
    const data = this.get();
    const stu  = data.students.find(s => s.id === studentId);
    if (!stu) return null;
    stu.clearanceStatus = forceStatus || (stu.clearanceStatus === "Cleared" ? "Pending" : "Cleared");
    stu.updatedAt = new Date().toISOString();
    stu._pendingUpload = true;
    const log = this._buildLog("TOGGLE_CLEARANCE", `${stu.firstName} ${stu.lastName} => ${stu.clearanceStatus}`);
    if (!data.auditLogs) data.auditLogs = [];
    data.auditLogs.unshift(log);
    this.save(data, false);
    setTimeout(() => {
      const fb = (typeof window !== "undefined") ? (window.OJSchoolsFirebase || window.RichVineFirebase) : null;
      if (fb) {
        if (typeof fb.saveStudent === "function") fb.saveStudent(stu);
        if (typeof fb.saveLog === "function") fb.saveLog(log);
      }
    }, 0);
    return stu;
  }

  // ── Debtors ──
  static getDebtors(filterSection = "all") {
    const { students, payments } = this.get();
    const secOf = s => s.section || (getSectionByClass(s.currentClass)||{id:"primary"}).id;
    const filtered = filterSection === "all" ? students : students.filter(s => secOf(s) === filterSection);

    // Pre-index payments in O(P)
    const paysByStudent = new Map();
    const allPays = payments || [];
    for (let i = 0; i < allPays.length; i++) {
      const p = allPays[i];
      if (!p.studentId) continue;
      if (!paysByStudent.has(p.studentId)) paysByStudent.set(p.studentId, []);
      paysByStudent.get(p.studentId).push(p);
    }

    const debtors = [];
    for (let i = 0; i < filtered.length; i++) {
      const student = filtered[i];
      const termFee = Number(student.termFee) || 0;
      const openingArrears = Number(student.arrears) || 0;
      const pays = paysByStudent.get(student.id) || [];

      let totalPaid = 0, arrearsPaid = 0, termFeePaid = 0, otherFeesPaid = 0;
      for (let j = 0; j < pays.length; j++) {
        const p = pays[j];
        totalPaid     += Number(p.amount)          || 0;
        arrearsPaid   += Number(p.arrearsDeducted) || 0;
        termFeePaid   += Number(p.termFeePaid)     || 0;
        otherFeesPaid += Number(p.otherFeesPaid)   || 0;
      }

      const arrearsRemaining = Math.max(0, openingArrears - arrearsPaid);
      const termFeeRemaining = Math.max(0, termFee - (termFeePaid + otherFeesPaid));
      const totalOutstanding = arrearsRemaining + termFeeRemaining;

      if (totalOutstanding > 0 && student.clearanceStatus !== "Cleared") {
        debtors.push({
          student,
          balance: {
            student, termFee, openingArrears,
            arrearsPaid, arrearsRemaining,
            termFeePaid, termFeeRemaining,
            otherFeesPaid, totalPaid, totalOutstanding,
            isCleared: false
          }
        });
      }
    }

    return debtors.sort((a, b) => b.balance.totalOutstanding - a.balance.totalOutstanding);
  }

  // ── Financial Summary (Blazing Fast O(N+P) Computation) ──
  static getFinancialSummary(filterSection = "all") {
    const { students, payments, expenses } = this.get();

    const secOf = s => s.section || (getSectionByClass(s.currentClass)||{id:"primary"}).id;
    const filteredStudents = filterSection === "all" ? (students || []) : (students || []).filter(s => secOf(s) === filterSection);
    const filteredPayments = filterSection === "all" ? (payments || []) : (payments || []).filter(p => p.section === filterSection);
    const filteredExpenses = filterSection === "all" ? (expenses || []) : (expenses || []).filter(e => e.account === filterSection || e.account === "general");

    let totalRevenue = 0, totalTermFeesPaid = 0, totalArrearsRecovered = 0, totalOtherFeesPaid = 0;
    for (let i = 0; i < filteredPayments.length; i++) {
      const p = filteredPayments[i];
      totalRevenue          += Number(p.amount)          || 0;
      totalArrearsRecovered += Number(p.arrearsDeducted) || 0;
      totalTermFeesPaid     += Number(p.termFeePaid)     || 0;
      totalOtherFeesPaid    += Number(p.otherFeesPaid)   || 0;
    }

    let totalExpenses = 0;
    for (let i = 0; i < filteredExpenses.length; i++) {
      totalExpenses += Number(filteredExpenses[i].amount) || 0;
    }

    // Stock Sales Revenue
    const allStockSales = this.get().stockSales || [];
    const filteredStockSales = filterSection === "all" ? allStockSales : allStockSales.filter(s => s.section === filterSection || !s.section);
    let totalStockSalesRevenue = 0;
    for (let i = 0; i < filteredStockSales.length; i++) {
      totalStockSalesRevenue += Number(filteredStockSales[i].totalAmount) || 0;
    }

    const allPays = (payments || []);
    const allExps = (expenses || []);
    const allTutPays = this.getTutorialPayments ? this.getTutorialPayments() : [];
    const tutorialRevenue = filterSection === "all" || filterSection === "tutorial"
      ? allTutPays.reduce((s, p) => s + (Number(p.amount) || 0), 0)
      : 0;

    // Total operating income = School fee receipts + Stock sales + Stakeholders Tutorial receipts
    const totalOperatingIncome = totalRevenue + totalStockSalesRevenue + tutorialRevenue;
    const netSurplus = totalOperatingIncome - totalExpenses;
    const surplusMarginPct = totalOperatingIncome > 0 ? (netSurplus / totalOperatingIncome) * 100 : 0;

    // Pre-index payments by studentId in O(P)
    const paysByStudent = new Map();
    for (let i = 0; i < filteredPayments.length; i++) {
      const p = filteredPayments[i];
      if (!p.studentId) continue;
      if (!paysByStudent.has(p.studentId)) paysByStudent.set(p.studentId, []);
      paysByStudent.get(p.studentId).push(p);
    }

    let totalOutstandingArrears = 0, totalUnpaidTermFees = 0, totalDebtorsCount = 0;
    for (let i = 0; i < filteredStudents.length; i++) {
      const stu = filteredStudents[i];
      const termFee = Number(stu.termFee) || 0;
      const openingArrears = Number(stu.arrears) || 0;
      const pays = paysByStudent.get(stu.id);

      let arrearsPaid = 0, termFeePaid = 0, otherFeesPaid = 0;
      if (pays) {
        for (let j = 0; j < pays.length; j++) {
          const p = pays[j];
          arrearsPaid   += Number(p.arrearsDeducted) || 0;
          termFeePaid   += Number(p.termFeePaid)     || 0;
          otherFeesPaid += Number(p.otherFeesPaid)   || 0;
        }
      }

      const arrearsRemaining = Math.max(0, openingArrears - arrearsPaid);
      const termFeeRemaining = Math.max(0, termFee - (termFeePaid + otherFeesPaid));
      const totalOutstanding = arrearsRemaining + termFeeRemaining;

      totalOutstandingArrears += arrearsRemaining;
      totalUnpaidTermFees     += termFeeRemaining;
      if (totalOutstanding > 0 && stu.clearanceStatus !== "Cleared") {
        totalDebtorsCount++;
      }
    }

    return {
      totalStudents: filteredStudents.length,
      totalRevenue,
      totalStockSalesRevenue,
      tutorialRevenue,
      totalOperatingIncome,
      totalExpenses,
      netProfit: netSurplus,
      netSurplus,
      surplusMarginPct: Math.round(surplusMarginPct * 10) / 10,
      totalTermFeesPaid, totalArrearsRecovered, totalOtherFeesPaid,
      totalOutstandingArrears, totalUnpaidTermFees,
      totalOutstandingDebt: totalOutstandingArrears + totalUnpaidTermFees,
      totalDebtorsCount
    };
  }

  static getSectionBreakdown() {
    const breakdown = {};
    ["primary","junior","senior","tutorial"].forEach(secId => {
      const secDef = SCHOOL_SECTIONS[secId];
      breakdown[secId] = { name: secDef.name, color: secDef.color, icon: secDef.icon, ...this.getFinancialSummary(secId) };
    });
    const centralExpenses = this.getExpenses().filter(e => e.account === "general").reduce((a, e) => a + (Number(e.amount)||0), 0);
    return { sections: breakdown, centralExpenses };
  }

  // ── Audit Logs ──
  static getAuditLogs() { return this.get().auditLogs; }

  static logAction(action, user, details) {
    const data = this.get();
    if (!data.auditLogs) data.auditLogs = [];
    data.auditLogs.unshift({
      id:          "LOG-" + Date.now().toString(36).toUpperCase() + Math.random().toString(36).substring(2,5).toUpperCase(),
      timestamp:   Date.now(),
      date:        new Date().toLocaleString("en-GB"),
      action,
      entity:      "system",
      performedBy: user || "System",
      user:        user || "System",
      details
    });
    if (data.auditLogs.length > 500) data.auditLogs.pop();
    this.save(data, false);
  }

  static _buildLog(action, details) {
    const authUser = (typeof window !== "undefined" && window.OJSchoolsAuth && window.OJSchoolsAuth.getUser)
      ? window.OJSchoolsAuth.getUser()
      : null;
    return {
      id: "LOG-" + Date.now().toString(36).toUpperCase() + Math.random().toString(36).substring(2, 6).toUpperCase(),
      timestamp: Date.now(),
      date: new Date().toLocaleString("en-GB"),
      action: action || "GENERAL_ACTION",
      entity: "system",
      performedBy: (authUser && authUser.name) ? authUser.name : "Admin",
      user: (authUser && authUser.name) ? authUser.name : "Admin",
      details: details || ""
    };
  }


  // ── Deduplication & Student Balance Rebalancing ──
  static cleanDuplicatePayments(db) {
    if (!db || !Array.isArray(db.payments)) return { removedCount: 0 };
    const seen = new Set();
    const initialLen = db.payments.length;
    const cleanList = [];
    for (const p of db.payments) {
      if (!p || !p.id) continue;
      const key = p.id;
      if (seen.has(key)) continue;
      seen.add(key);
      cleanList.push(p);
    }
    db.payments = cleanList;
    return { removedCount: initialLen - cleanList.length };
  }

  static recalculateAllStudentBalances(db) {
    if (!db || !Array.isArray(db.students)) return;
    const payments = Array.isArray(db.payments) ? db.payments : [];
    const totalsByStudent = new Map();
    for (let i = 0; i < payments.length; i++) {
      const p = payments[i];
      if (!p || !p.studentId) continue;
      totalsByStudent.set(p.studentId, (totalsByStudent.get(p.studentId) || 0) + (Number(p.amount) || 0));
    }
    for (let i = 0; i < db.students.length; i++) {
      const s = db.students[i];
      const totalPaid = totalsByStudent.get(s.id) || 0;
      const termFee = Number(s.termFee) || 0;
      const arrears = Number(s.arrears) || 0;
      const totalExpected = termFee + arrears;
      s.totalPaid = totalPaid;
      s.balance = Math.max(0, totalExpected - totalPaid);
      s.clearanceStatus = (s.balance === 0 && totalExpected > 0) ? "Cleared" : "Pending";
    }
  }

  // ── Staff Registry & Salary Payroll ──
  static getStaff(filter = {}) {
    const db = this.get();
    let staff = [...(db.staff || [])];
    if (filter.section && filter.section !== "All") {
      staff = staff.filter(s => s.section === filter.section);
    }
    if (filter.search) {
      const q = filter.search.toLowerCase();
      staff = staff.filter(s => (s.name && s.name.toLowerCase().includes(q)) || (s.role && s.role.toLowerCase().includes(q)));
    }
    return staff.sort((a, b) => (a.name || "").localeCompare(b.name || ""));
  }

  static getStaffById(id) {
    const db = this.get();
    return (db.staff || []).find(s => s.id === id) || null;
  }

  static addStaff(fields) {
    const db = this.get();
    if (!db.staff) db.staff = [];
    const now = Date.now();
    const staff = {
      id: `STF-${now}-${Math.floor(Math.random() * 9999)}`,
      name: (fields.name || "").trim(),
      section: fields.section || "general",
      role: (fields.role || "").trim(),
      baseSalary: Math.round((Number(fields.baseSalary) || 0) * 100) / 100,
      bank: (fields.bank || "").trim(),
      accountNo: (fields.accountNo || "").trim(),
      phone: (fields.phone || "").trim(),
      loanBalance: Math.round((Number(fields.loanBalance) || 0) * 100) / 100,
      totalLoanTaken: Math.round((Number(fields.totalLoanTaken) || 0) * 100) / 100,
      totalLoanRepaid: Math.round((Number(fields.totalLoanRepaid) || 0) * 100) / 100,
      createdAt: new Date().toISOString()
    };
    db.staff.push(staff);

    const log = this._buildLog("STAFF_ADDED", `Added staff: ${staff.name} (${staff.role} — ${staff.section})`);
    if (!db.auditLogs) db.auditLogs = [];
    db.auditLogs.unshift(log);
    this.save(db);

    const fb = (typeof window !== "undefined") ? (window.OJSchoolsFirebase || window.RichVineFirebase) : null;
    if (fb && typeof fb.saveStaff === "function") fb.saveStaff(staff);
    return staff;
  }

  static updateStaff(id, fields) {
    const db = this.get();
    const idx = (db.staff || []).findIndex(s => s.id === id);
    if (idx === -1) return null;

    db.staff[idx] = {
      ...db.staff[idx],
      name: (fields.name || db.staff[idx].name).trim(),
      section: fields.section || db.staff[idx].section,
      role: (fields.role || db.staff[idx].role).trim(),
      baseSalary: fields.baseSalary !== undefined ? Math.round(Number(fields.baseSalary) * 100) / 100 : db.staff[idx].baseSalary,
      bank: fields.bank !== undefined ? fields.bank.trim() : db.staff[idx].bank,
      accountNo: fields.accountNo !== undefined ? fields.accountNo.trim() : db.staff[idx].accountNo,
      phone: fields.phone !== undefined ? fields.phone.trim() : db.staff[idx].phone,
      loanBalance: fields.loanBalance !== undefined ? Math.round(Number(fields.loanBalance) * 100) / 100 : (db.staff[idx].loanBalance || 0),
      totalLoanTaken: fields.totalLoanTaken !== undefined ? Math.round(Number(fields.totalLoanTaken) * 100) / 100 : (db.staff[idx].totalLoanTaken || 0),
      totalLoanRepaid: fields.totalLoanRepaid !== undefined ? Math.round(Number(fields.totalLoanRepaid) * 100) / 100 : (db.staff[idx].totalLoanRepaid || 0),
      updatedAt: new Date().toISOString()
    };

    const log = this._buildLog("STAFF_UPDATED", `Updated staff details: ${db.staff[idx].name}`);
    if (!db.auditLogs) db.auditLogs = [];
    db.auditLogs.unshift(log);
    this.save(db);

    const fb = (typeof window !== "undefined") ? (window.OJSchoolsFirebase || window.RichVineFirebase) : null;
    if (fb && typeof fb.saveStaff === "function") fb.saveStaff(db.staff[idx]);
    return db.staff[idx];
  }

  static deleteStaff(id) {
    const db = this.get();
    const stf = (db.staff || []).find(s => s.id === id);
    if (!stf) return false;
    db.staff = db.staff.filter(s => s.id !== id);

    if (!db._pendingDeletes) db._pendingDeletes = [];
    if (!db._tombstones) db._tombstones = {};
    db._pendingDeletes.push({ col: "staff", id });
    db._tombstones[id] = Date.now();

    const log = this._buildLog("STAFF_DELETED", `Deleted staff: ${stf.name} (${stf.section})`);
    if (!db.auditLogs) db.auditLogs = [];
    db.auditLogs.unshift(log);
    this.save(db);

    const fb = (typeof window !== "undefined") ? (window.OJSchoolsFirebase || window.RichVineFirebase) : null;
    if (fb && typeof fb.deleteStaff === "function") fb.deleteStaff(id);
    return true;
  }

  static getSalaryPayments(filter = {}) {
    const db = this.get();
    let salaries = [...(db.salaries || [])];

    if (filter.month && filter.month !== "All") {
      salaries = salaries.filter(s => String(s.month) === String(filter.month));
    }
    if (filter.year && filter.year !== "All") {
      salaries = salaries.filter(s => String(s.year) === String(filter.year));
    }
    if (filter.section && filter.section !== "All") {
      salaries = salaries.filter(s => s.section === filter.section);
    }
    if (filter.staffId) {
      salaries = salaries.filter(s => s.staffId === filter.staffId);
    }
    if (filter.search) {
      const q = filter.search.toLowerCase();
      salaries = salaries.filter(s =>
        (s.staffName && s.staffName.toLowerCase().includes(q)) ||
        (s.paymentRef && s.paymentRef.toLowerCase().includes(q))
      );
    }

    return salaries.sort((a, b) => new Date(b.paidAt || b.date) - new Date(a.paidAt || a.date));
  }

  static addSalaryPayment(fields) {
    const db = this.get();
    if (!db.salaries) db.salaries = [];
    if (!db.expenses) db.expenses = [];

    const now = Date.now();
    const staff = this.getStaffById(fields.staffId);
    const staffName = staff ? staff.name : (fields.staffName || "Staff Member");
    const section = staff ? staff.section : (fields.section || "general");
    const amount = Math.round((Number(fields.amount) || 0) * 100) / 100;
    const bonus = Math.round((Number(fields.bonus) || 0) * 100) / 100;
    const deductions = Math.round((Number(fields.deductions) || 0) * 100) / 100;
    const loanDeduction = Math.round((Number(fields.loanDeduction) || 0) * 100) / 100;
    const netAmount = Math.max(0, amount + bonus - deductions - loanDeduction);
    const dateStr = fields.date || new Date().toISOString().split("T")[0];

    const monthNames = ["", "January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    const monthNum = Number(fields.month) || (new Date().getMonth() + 1);
    const monthName = monthNames[monthNum] || `Month ${monthNum}`;
    const year = Number(fields.year) || new Date().getFullYear();

    const paymentRef = fields.paymentRef || `SAL-${year}-${String(monthNum).padStart(2, "0")}-${Math.floor(Math.random() * 9000 + 1000)}`;

    // 1. Auto-generate corresponding Expense entry so P&L remains 100% accurate!
    const expenseId = `EXP-SAL-${now}-${Math.floor(Math.random() * 9999)}`;
    const expDesc = `Staff Salary: ${staffName} (${monthName} ${year})`;
    const expenseEntry = {
      id: expenseId,
      title: expDesc,
      description: expDesc,
      amount: netAmount,
      category: "Staff Salary",
      account: section,
      section: section,
      period: "monthly",
      date: dateStr,
      recordedBy: fields.paidBy || "Bursar",
      paymentMethod: fields.method || "Bank Transfer",
      salaryRef: paymentRef,
      createdAt: new Date().toISOString()
    };
    db.expenses.unshift(expenseEntry);

    // 2. Create Salary Ledger Record
    const salary = {
      id: `SAL-${now}-${Math.floor(Math.random() * 9999)}`,
      paymentRef,
      expenseId,
      staffId: fields.staffId || null,
      staffName,
      section,
      role: staff ? staff.role : "",
      month: monthNum,
      monthName,
      year,
      baseAmount: amount,
      bonus,
      deductions,
      loanDeduction,
      amount: netAmount,
      method: fields.method || "Bank Transfer",
      bank: fields.bank || (staff ? staff.bank : ""),
      accountNo: fields.accountNo || (staff ? staff.accountNo : ""),
      notes: (fields.notes || "").trim(),
      paidBy: fields.paidBy || "Bursar",
      paidAt: new Date().toISOString(),
      date: dateStr
    };
    db.salaries.unshift(salary);

    const log = this._buildLog("SALARY_PAID", `Paid salary to ${staffName} for ${monthName} ${year}: ₦${netAmount.toLocaleString()}${loanDeduction > 0 ? ` (Loan deduction: ₦${loanDeduction.toLocaleString()})` : ""}`);
    if (!db.auditLogs) db.auditLogs = [];
    db.auditLogs.unshift(log);
    this.save(db);

    // 3. Automatically record loan repayment if loan deduction was applied
    if (loanDeduction > 0 && fields.staffId) {
      try {
        this.logStaffLoanRepayment({
          staffId: fields.staffId,
          amount: loanDeduction,
          date: dateStr,
          method: "Salary Auto-Deduction",
          notes: `Auto-deducted from ${monthName} ${year} salary (${paymentRef})`,
          recordedBy: fields.paidBy || "Bursar",
          salaryRef: paymentRef
        });
      } catch (err) {
        console.warn("[BursarIQ] Error auto-recording loan repayment:", err);
      }
    }

    const fb = (typeof window !== "undefined") ? (window.OJSchoolsFirebase || window.RichVineFirebase) : null;
    if (fb) {
      if (typeof fb.saveSalary === "function") fb.saveSalary(salary);
      if (typeof fb.saveExpense === "function") fb.saveExpense(expenseEntry);
    }
    return salary;
  }

  static deleteSalaryPayment(id) {
    const db = this.get();
    const sal = (db.salaries || []).find(s => s.id === id);
    if (!sal) return false;

    db.salaries = db.salaries.filter(s => s.id !== id);

    if (!db._pendingDeletes) db._pendingDeletes = [];
    if (!db._tombstones) db._tombstones = {};
    db._pendingDeletes.push({ col: "salaries", id });
    db._tombstones[id] = Date.now();

    // Also remove the linked expense record
    if (sal.expenseId) {
      db.expenses = (db.expenses || []).filter(e => e.id !== sal.expenseId);
      db._pendingDeletes.push({ col: "expenses", id: sal.expenseId });
      db._tombstones[sal.expenseId] = Date.now();
    }

    const log = this._buildLog("SALARY_DELETED", `Deleted salary payment: ${sal.staffName} (${sal.monthName} ${sal.year}) — ₦${Number(sal.amount).toLocaleString()}`);
    if (!db.auditLogs) db.auditLogs = [];
    db.auditLogs.unshift(log);
    this.save(db);

    const fb = (typeof window !== "undefined") ? (window.OJSchoolsFirebase || window.RichVineFirebase) : null;
    if (fb) {
      if (typeof fb.deleteSalary === "function") fb.deleteSalary(id);
      if (sal.expenseId && typeof fb.deleteExpense === "function") fb.deleteExpense(sal.expenseId);
    }
    return true;
  }

  // ─── Staff Loans & Advances Subsystem (BursarIQ) ───────────────────────────
  static getStaffLoans(staffId = null) {
    const db = this.get();
    let loans = [...(db.staffLoans || [])];
    if (staffId) {
      loans = loans.filter(l => l.staffId === staffId);
    }
    return loans.sort((a, b) => new Date(b.date || b.createdAt) - new Date(a.date || a.createdAt));
  }

  static getStaffLoanSummary(staffId = null) {
    const loans = this.getStaffLoans(staffId);
    const db = this.get();
    const staffList = db.staff || [];
    if (staffId) {
      const stf = staffList.find(s => s.id === staffId);
      const disbursed = Math.round(loans.filter(l => l.type === "disbursement").reduce((s, l) => s + (Number(l.amount) || 0), 0) * 100) / 100;
      const repaid = Math.round(loans.filter(l => l.type === "repayment").reduce((s, l) => s + (Number(l.amount) || 0), 0) * 100) / 100;
      const balance = stf ? (Number(stf.loanBalance) || 0) : Math.max(0, disbursed - repaid);
      return { totalDisbursed: disbursed, totalRepaid: repaid, loanBalance: balance, transactionsCount: loans.length };
    }
    const totalDisbursed = Math.round(loans.filter(l => l.type === "disbursement").reduce((s, l) => s + (Number(l.amount) || 0), 0) * 100) / 100;
    const totalRepaid = Math.round(loans.filter(l => l.type === "repayment").reduce((s, l) => s + (Number(l.amount) || 0), 0) * 100) / 100;
    const totalOutstanding = Math.round(staffList.reduce((s, stf) => s + (Number(stf.loanBalance) || 0), 0) * 100) / 100;
    const activeBorrowers = staffList.filter(stf => (Number(stf.loanBalance) || 0) > 0).length;
    return { totalDisbursed, totalRepaid, totalOutstanding, activeBorrowers, transactionsCount: loans.length };
  }

  static disburseStaffLoan({ staffId, amount, date, notes, disbursedBy }) {
    const db = this.get();
    if (!db.staffLoans) db.staffLoans = [];
    if (!db.expenses) db.expenses = [];

    const staff = this.getStaffById(staffId);
    if (!staff) throw new Error("Staff member not found.");

    const loanAmount = Math.round(Number(amount) * 100) / 100;
    if (loanAmount <= 0) throw new Error("Loan amount must be greater than zero.");

    const dateStr = date || new Date().toISOString().split("T")[0];
    const now = Date.now();

    // 1. Update Staff loan balance
    staff.loanBalance = Math.round(((staff.loanBalance || 0) + loanAmount) * 100) / 100;
    staff.totalLoanTaken = Math.round(((staff.totalLoanTaken || 0) + loanAmount) * 100) / 100;
    staff.updatedAt = new Date().toISOString();

    // 2. Create staffLoans record
    const loanRecord = {
      id: `LOAN-DISB-${now}-${Math.floor(Math.random() * 9000 + 1000)}`,
      type: "disbursement",
      staffId: staff.id,
      staffName: staff.name,
      section: staff.section || "general",
      amount: loanAmount,
      balanceAfter: staff.loanBalance,
      date: dateStr,
      notes: (notes || "").trim(),
      recordedBy: disbursedBy || "Bursar",
      createdAt: new Date().toISOString()
    };
    db.staffLoans.unshift(loanRecord);

    // 3. Post an expense entry so cash outflow is reflected in Income & Expenditure statement
    const expenseEntry = {
      id: `EXP-LOAN-${now}-${Math.floor(Math.random() * 9999)}`,
      title: `Staff Loan: ${staff.name}`,
      description: `Staff Loan Disbursement: ${staff.name} (${notes || "Staff Advance"})`,
      amount: loanAmount,
      category: "Staff Loan",
      account: "general",
      section: staff.section || "general",
      period: "one_time",
      date: dateStr,
      recordedBy: disbursedBy || "Bursar",
      paymentMethod: "Bank Transfer",
      loanRef: loanRecord.id,
      createdAt: new Date().toISOString()
    };
    db.expenses.unshift(expenseEntry);

    const log = this._buildLog("STAFF_LOAN_DISBURSED", `Disbursed loan of ₦${loanAmount.toLocaleString()} to ${staff.name}. New loan balance: ₦${staff.loanBalance.toLocaleString()}`);
    if (!db.auditLogs) db.auditLogs = [];
    db.auditLogs.unshift(log);

    this.save(db);

    const fb = (typeof window !== "undefined") ? (window.OJSchoolsFirebase || window.RichVineFirebase) : null;
    if (fb) {
      if (typeof fb.saveStaff === "function") fb.saveStaff(staff);
      if (typeof fb.saveExpense === "function") fb.saveExpense(expenseEntry);
      if (typeof fb.saveStaffLoan === "function") fb.saveStaffLoan(loanRecord);
    }
    return loanRecord;
  }

  static logStaffLoanRepayment({ staffId, amount, date, method, notes, recordedBy, salaryRef = null }) {
    const db = this.get();
    if (!db.staffLoans) db.staffLoans = [];

    const staff = this.getStaffById(staffId);
    if (!staff) throw new Error("Staff member not found.");

    const repayAmount = Math.round(Number(amount) * 100) / 100;
    if (repayAmount <= 0) return null;

    const dateStr = date || new Date().toISOString().split("T")[0];
    const now = Date.now();

    // 1. Decrement Staff loan balance
    staff.loanBalance = Math.max(0, Math.round(((staff.loanBalance || 0) - repayAmount) * 100) / 100);
    staff.totalLoanRepaid = Math.round(((staff.totalLoanRepaid || 0) + repayAmount) * 100) / 100;
    staff.updatedAt = new Date().toISOString();

    // 2. Create staffLoans repayment transaction
    const repayRecord = {
      id: `LOAN-REPAY-${now}-${Math.floor(Math.random() * 9000 + 1000)}`,
      type: "repayment",
      staffId: staff.id,
      staffName: staff.name,
      section: staff.section || "general",
      amount: repayAmount,
      balanceAfter: staff.loanBalance,
      method: method || "Salary Deduction",
      salaryRef: salaryRef || null,
      date: dateStr,
      notes: (notes || "").trim(),
      recordedBy: recordedBy || "Bursar",
      createdAt: new Date().toISOString()
    };
    db.staffLoans.unshift(repayRecord);

    const log = this._buildLog("STAFF_LOAN_REPAID", `Loan repayment of ₦${repayAmount.toLocaleString()} recorded for ${staff.name}. Remaining balance: ₦${staff.loanBalance.toLocaleString()}`);
    if (!db.auditLogs) db.auditLogs = [];
    db.auditLogs.unshift(log);

    this.save(db);

    const fb = (typeof window !== "undefined") ? (window.OJSchoolsFirebase || window.RichVineFirebase) : null;
    if (fb) {
      if (typeof fb.saveStaff === "function") fb.saveStaff(staff);
      if (typeof fb.saveStaffLoan === "function") fb.saveStaffLoan(repayRecord);
    }
    return repayRecord;
  }

  static deleteStaffLoan(id) {
    const db = this.get();
    const loan = (db.staffLoans || []).find(l => l.id === id);
    if (!loan) return false;

    db.staffLoans = db.staffLoans.filter(l => l.id !== id);

    if (!db._pendingDeletes) db._pendingDeletes = [];
    if (!db._tombstones) db._tombstones = {};
    db._pendingDeletes.push({ col: "staffLoans", id });
    db._tombstones[id] = Date.now();

    // Revert staff balance
    const staff = this.getStaffById(loan.staffId);
    if (staff) {
      if (loan.type === "disbursement") {
        staff.loanBalance = Math.max(0, Math.round(((staff.loanBalance || 0) - loan.amount) * 100) / 100);
        staff.totalLoanTaken = Math.max(0, Math.round(((staff.totalLoanTaken || 0) - loan.amount) * 100) / 100);
      } else if (loan.type === "repayment") {
        staff.loanBalance = Math.round(((staff.loanBalance || 0) + loan.amount) * 100) / 100;
        staff.totalLoanRepaid = Math.max(0, Math.round(((staff.totalLoanRepaid || 0) - loan.amount) * 100) / 100);
      }
    }

    const log = this._buildLog("STAFF_LOAN_DELETED", `Deleted staff loan transaction: ${loan.staffName} (${loan.type}) — ₦${Number(loan.amount).toLocaleString()}`);
    if (!db.auditLogs) db.auditLogs = [];
    db.auditLogs.unshift(log);
    this.save(db);

    const fb = (typeof window !== "undefined") ? (window.OJSchoolsFirebase || window.RichVineFirebase) : null;
    if (fb && typeof fb.deleteStaffLoan === "function") fb.deleteStaffLoan(id);
    return true;
  }

  static getSalarySummary(filter = {}) {
    const salaries = this.getSalaryPayments(filter);
    const totalPaid = salaries.reduce((s, p) => s + (Number(p.amount) || 0), 0);
    const count = salaries.length;
    const staffList = this.getStaff(filter);
    const totalStaff = staffList.length;
    const totalPayrollBudget = staffList.reduce((s, st) => s + (Number(st.baseSalary) || 0), 0);

    return {
      totalPaid,
      count,
      totalStaff,
      totalPayrollBudget,
      coveragePercent: totalPayrollBudget > 0 ? Math.min(100, Math.round((totalPaid / totalPayrollBudget) * 100)) : 0
    };
  }

  // ── Inventory / Stocks Management Engine ──
  static getStocks(filter = {}) {
    const db = this.get();
    let stocks = [...(db.stocks || [])];
    if (filter.category && filter.category !== "All") {
      stocks = stocks.filter(s => s.category === filter.category);
    }
    if (filter.status && filter.status !== "All") {
      if (filter.status === "out") {
        stocks = stocks.filter(s => Number(s.quantityLeft ?? s.quantity ?? 0) <= 0);
      } else if (filter.status === "low") {
        stocks = stocks.filter(s => Number(s.quantityLeft ?? s.quantity ?? 0) > 0 && Number(s.quantityLeft ?? s.quantity ?? 0) <= Number(s.lowStockThreshold || s.reorderLevel || 5));
      } else if (filter.status === "healthy" || filter.status === "active") {
        stocks = stocks.filter(s => (s.status || "active") === "active");
      } else if (filter.status === "inactive") {
        stocks = stocks.filter(s => s.status === "inactive");
      }
    }
    if (filter.search) {
      const q = filter.search.toLowerCase();
      stocks = stocks.filter(s =>
        (s.name && s.name.toLowerCase().includes(q)) ||
        (s.sku && s.sku.toLowerCase().includes(q)) ||
        (s.category && s.category.toLowerCase().includes(q))
      );
    }
    return stocks.sort((a, b) => (Number(b.timestamp) || 0) - (Number(a.timestamp) || 0));
  }

  static getStockById(id) {
    const db = this.get();
    return (db.stocks || []).find(s => s.id === id) || null;
  }

  static recalculateStockQuantities(db = null) {
    if (!db) db = this.get();
    if (!db || !Array.isArray(db.stocks)) return db;
    const sales = Array.isArray(db.stockSales) ? db.stockSales : [];
    const restocks = Array.isArray(db.stockRestocks) ? db.stockRestocks : [];

    db.stocks.forEach(item => {
      const openingQty = Number(item.openingQty ?? item.initialQuantity ?? item.initialQty ?? item.quantity ?? 0) || 0;
      const totalRestocked = restocks.filter(r => r.stockId === item.id).reduce((sum, r) => sum + (Number(r.quantity) || 0), 0);
      const totalSold = sales.filter(s => s.stockId === item.id).reduce((sum, s) => sum + (Number(s.quantity) || 0), 0);
      item.openingQty = openingQty;
      item.sellingPrice = Number(item.sellingPrice ?? item.unitPrice ?? 0) || 0;
      item.unitPrice = item.sellingPrice;
      item.costPrice = Number(item.costPrice ?? 0) || 0;
      item.status = item.status || "active";
      item.totalReceived = openingQty + totalRestocked;
      item.quantityRestocked = totalRestocked;
      item.quantitySold = totalSold;
      item.quantityLeft = Math.max(0, item.totalReceived - totalSold);
      item.quantity = item.quantityLeft;
      item.lowStockThreshold = Math.ceil(item.totalReceived * 0.2);
      if (item.quantityLeft === 0) item.stockStatus = "out_of_stock";
      else if (item.quantityLeft <= item.lowStockThreshold) item.stockStatus = "low_stock";
      else item.stockStatus = "in_stock";
    });
    return db;
  }

  static addStockItem(fields) {
    const db = this.get();
    if (!db.stocks) db.stocks = [];
    const now = Date.now();
    const openingQty = Math.max(0, parseInt(fields.openingQty ?? fields.quantity, 10) || 0);
    const sellingPrice = Math.round((Number(fields.sellingPrice ?? fields.unitPrice) || 0) * 100) / 100;
    const costPrice = Math.round((Number(fields.costPrice) || 0) * 100) / 100;
    const item = {
      id: `STK-${now}-${Math.floor(Math.random() * 9999)}`,
      sku: (fields.sku || `SKU-${Math.floor(Math.random() * 90000 + 10000)}`).trim().toUpperCase(),
      name: (fields.name || "").trim(),
      category: fields.category || "Others",
      unit: fields.unit || "piece",
      openingQty,
      initialQuantity: openingQty,
      totalReceived: openingQty,
      quantityRestocked: 0,
      quantitySold: 0,
      quantityLeft: openingQty,
      quantity: openingQty,
      sellingPrice,
      unitPrice: sellingPrice,
      costPrice,
      lowStockThreshold: Math.ceil(openingQty * 0.2),
      reorderLevel: parseInt(fields.reorderLevel, 10) || Math.ceil(openingQty * 0.2) || 5,
      status: fields.status || "active",
      supplier: (fields.supplier || "").trim(),
      description: (fields.description || "").trim(),
      timestamp: now,
      createdAt: new Date().toISOString()
    };
    db.stocks.unshift(item);
    this.recalculateStockQuantities(db);

    const log = this._buildLog("STOCK_ITEM_ADDED", `Added stock item: ${item.name} (${openingQty} ${item.unit} @ ₦${sellingPrice.toLocaleString()})`);
    if (!db.auditLogs) db.auditLogs = [];
    db.auditLogs.unshift(log);
    this.save(db, false);

    setTimeout(() => {
      const fb = (typeof window !== "undefined") ? (window.OJSchoolsFirebase || window.RichVineFirebase) : null;
      if (fb) {
        if (typeof fb.saveStockItem === "function") fb.saveStockItem(item);
        if (typeof fb.saveLog === "function") fb.saveLog(log);
      }
    }, 0);
    return item;
  }

  static updateStockItem(id, fields) {
    const db = this.get();
    const idx = (db.stocks || []).findIndex(s => s.id === id);
    if (idx === -1) return null;
    const prev = db.stocks[idx];
    const sellingPrice = fields.sellingPrice !== undefined || fields.unitPrice !== undefined
      ? Math.round((Number(fields.sellingPrice ?? fields.unitPrice) || 0) * 100) / 100
      : (prev.sellingPrice ?? prev.unitPrice ?? 0);
    const openingQty = fields.openingQty !== undefined
      ? Math.max(0, parseInt(fields.openingQty, 10) || 0)
      : (prev.openingQty ?? prev.initialQuantity ?? 0);

    db.stocks[idx] = {
      ...prev,
      name: (fields.name || prev.name).trim(),
      sku: fields.sku ? fields.sku.trim().toUpperCase() : prev.sku,
      category: fields.category || prev.category,
      unit: fields.unit || prev.unit,
      sellingPrice,
      unitPrice: sellingPrice,
      costPrice: fields.costPrice !== undefined ? Math.round((Number(fields.costPrice) || 0) * 100) / 100 : (prev.costPrice || 0),
      openingQty,
      initialQuantity: openingQty,
      status: fields.status || prev.status || "active",
      reorderLevel: fields.reorderLevel !== undefined ? parseInt(fields.reorderLevel, 10) : (prev.reorderLevel || 5),
      supplier: fields.supplier !== undefined ? fields.supplier.trim() : (prev.supplier || ""),
      description: fields.description !== undefined ? fields.description.trim() : (prev.description || ""),
      updatedAt: new Date().toISOString()
    };
    this.recalculateStockQuantities(db);

    const log = this._buildLog("STOCK_ITEM_UPDATED", `Updated stock item: ${db.stocks[idx].name}`);
    if (!db.auditLogs) db.auditLogs = [];
    db.auditLogs.unshift(log);
    this.save(db, false);

    setTimeout(() => {
      const fb = (typeof window !== "undefined") ? (window.OJSchoolsFirebase || window.RichVineFirebase) : null;
      if (fb) {
        if (typeof fb.saveStockItem === "function") fb.saveStockItem(db.stocks[idx]);
        if (typeof fb.saveLog === "function") fb.saveLog(log);
      }
    }, 0);
    return db.stocks[idx];
  }

  static deleteStockItem(id) {
    const db = this.get();
    const item = (db.stocks || []).find(s => s.id === id);
    if (!item) return false;

    db.stocks = db.stocks.filter(s => s.id !== id);
    db.stockSales = (db.stockSales || []).filter(s => s.stockId !== id);
    db.stockRestocks = (db.stockRestocks || []).filter(r => r.stockId !== id);

    if (!db._pendingDeletes) db._pendingDeletes = [];
    if (!db._tombstones) db._tombstones = {};
    db._pendingDeletes.push({ col: "stocks", id });
    db._tombstones[id] = Date.now();

    const log = this._buildLog("STOCK_DELETED", `Deleted stock item: ${item.name}`);
    if (!db.auditLogs) db.auditLogs = [];
    db.auditLogs.unshift(log);
    this.save(db, false);

    setTimeout(() => {
      const fb = (typeof window !== "undefined") ? (window.OJSchoolsFirebase || window.RichVineFirebase) : null;
      if (fb && typeof fb.deleteStockItem === "function") fb.deleteStockItem(id);
    }, 0);
    return true;
  }

  static recordStockSale(fields) {
    const db = this.get();
    if (!db.stockSales) db.stockSales = [];
    this.recalculateStockQuantities(db);
    const item = this.getStockById(fields.stockId);
    if (!item) return { success: false, error: "Stock item not found" };

    const qtySold = Math.max(1, parseInt(fields.quantity, 10) || 1);
    const available = Number(item.quantityLeft ?? item.quantity ?? 0);
    if (available < qtySold) return { success: false, error: `Insufficient stock (Available: ${available})` };

    const sellingPrice = fields.sellingPrice !== undefined ? Number(fields.sellingPrice) : (fields.unitPrice !== undefined ? Number(fields.unitPrice) : (item.sellingPrice ?? item.unitPrice ?? 0));
    const costPrice = Number(fields.costPrice !== undefined ? fields.costPrice : item.costPrice) || 0;
    const totalRevenue = Math.round(qtySold * sellingPrice * 100) / 100;
    const totalCost = Math.round(qtySold * costPrice * 100) / 100;
    const now = Date.now();

    const sale = {
      id: `STKSALE-${now}-${Math.floor(Math.random() * 9999)}`,
      stockId: item.id,
      stockName: item.name,
      category: item.category,
      unit: item.unit || "piece",
      quantity: qtySold,
      sellingPrice,
      unitPrice: sellingPrice,
      costPrice,
      totalCost,
      totalRevenue,
      totalAmount: totalRevenue,
      profit: Math.round((totalRevenue - totalCost) * 100) / 100,
      buyerName: (fields.studentName || fields.buyerName || "Walk-in Customer").trim(),
      studentName: (fields.studentName || fields.buyerName || "Walk-in Customer").trim(),
      studentId: fields.studentId || "",
      studentClass: fields.studentClass || "",
      buyerType: fields.buyerType || "Student",
      paymentMethod: fields.paymentMethod || "Cash",
      notes: fields.notes || "",
      isPaymentLinked: Boolean(fields.isPaymentLinked),
      paymentId: fields.paymentId || "",
      soldBy: fields.soldBy || "Bursar",
      date: fields.date || new Date().toISOString().split("T")[0],
      timestamp: now,
      createdAt: new Date().toISOString()
    };
    db.stockSales.unshift(sale);
    this.recalculateStockQuantities(db);

    const log = this._buildLog("STOCK_SALE", `Sold ${qtySold}x ${item.name} to ${sale.buyerName} (₦${totalRevenue.toLocaleString()})`);
    if (!db.auditLogs) db.auditLogs = [];
    db.auditLogs.unshift(log);
    this.save(db, false);

    setTimeout(() => {
      const fb = (typeof window !== "undefined") ? (window.OJSchoolsFirebase || window.RichVineFirebase) : null;
      if (fb) {
        if (typeof fb.saveStockItem === "function") fb.saveStockItem(item);
        if (typeof fb.saveStockSale === "function") fb.saveStockSale(sale);
        if (typeof fb.saveLog === "function") fb.saveLog(log);
      }
    }, 0);
    return { success: true, sale, totalRevenue, remaining: item.quantityLeft };
  }

  static restockItem(stockIdOrFields, maybeFields = null) {
    const db = this.get();
    if (!db.stockRestocks) db.stockRestocks = [];
    const fields = (typeof stockIdOrFields === "object" && stockIdOrFields !== null)
      ? stockIdOrFields
      : { ...(maybeFields || {}), stockId: stockIdOrFields };
    const item = this.getStockById(fields.stockId);
    if (!item) return { success: false, error: "Stock item not found" };

    const qtyRestocked = Math.max(1, parseInt(fields.quantity, 10) || 0);
    if (qtyRestocked <= 0) return { success: false, error: "Quantity must be greater than 0" };

    const costPrice = fields.costPrice !== undefined ? Number(fields.costPrice) : (item.costPrice || 0);
    const totalCost = Math.round(qtyRestocked * costPrice * 100) / 100;
    const now = Date.now();
    if (costPrice > 0) item.costPrice = costPrice;

    const restock = {
      id: `STKRESTOCK-${now}-${Math.floor(Math.random() * 9999)}`,
      stockId: item.id,
      stockName: item.name,
      quantity: qtyRestocked,
      costPrice,
      totalCost,
      supplier: (fields.supplier || item.supplier || "Supplier").trim(),
      invoiceNo: (fields.invoiceNo || "").trim(),
      receivedBy: fields.receivedBy || "Bursar",
      date: fields.date || new Date().toISOString().split("T")[0],
      timestamp: now,
      createdAt: new Date().toISOString()
    };
    db.stockRestocks.unshift(restock);
    this.recalculateStockQuantities(db);

    const log = this._buildLog("STOCK_RESTOCK", `Restocked ${qtyRestocked}x ${item.name} (₦${totalCost.toLocaleString()})`);
    if (!db.auditLogs) db.auditLogs = [];
    db.auditLogs.unshift(log);
    this.save(db, false);

    setTimeout(() => {
      const fb = (typeof window !== "undefined") ? (window.OJSchoolsFirebase || window.RichVineFirebase) : null;
      if (fb) {
        if (typeof fb.saveStockItem === "function") fb.saveStockItem(item);
        if (typeof fb.saveStockRestock === "function") fb.saveStockRestock(restock);
        if (typeof fb.saveLog === "function") fb.saveLog(log);
      }
    }, 0);
    return { success: true, restock, totalCost, totalQuantity: item.quantityLeft };
  }

  static getStockSales(filter = {}) {
    const db = this.get();
    let sales = [...(db.stockSales || [])];
    if (filter.stockId) sales = sales.filter(s => s.stockId === filter.stockId);
    if (filter.search) {
      const q = filter.search.toLowerCase();
      sales = sales.filter(s => (s.stockName && s.stockName.toLowerCase().includes(q)) || (s.buyerName && s.buyerName.toLowerCase().includes(q)));
    }
    return sales.sort((a, b) => new Date(b.date || b.createdAt) - new Date(a.date || a.createdAt));
  }

  static getStockRestocks(filter = {}) {
    const db = this.get();
    let restocks = [...(db.stockRestocks || [])];
    if (filter.stockId) restocks = restocks.filter(r => r.stockId === filter.stockId);
    return restocks.sort((a, b) => new Date(b.date || b.createdAt) - new Date(a.date || a.createdAt));
  }

  static getStockAlerts() {
    const db = this.get();
    this.recalculateStockQuantities(db);
    const stocks = db.stocks || [];
    const active = stocks.filter(s => (s.status || "active") === "active");
    const outOfStock = active.filter(s => Number(s.quantityLeft ?? s.quantity ?? 0) <= 0);
    const lowStock = active.filter(s => {
      const q = Number(s.quantityLeft ?? s.quantity ?? 0);
      const thr = Number(s.lowStockThreshold || s.reorderLevel || 5);
      return q > 0 && q <= thr;
    });
    return { outOfStock, lowStock, totalAlerts: outOfStock.length + lowStock.length };
  }

  static getStockSummary(filter = {}) {
    const db = this.get();
    this.recalculateStockQuantities(db);
    const sales = this.getStockSales(filter);
    const restocks = this.getStockRestocks(filter);
    const stocks = (db.stocks || []).filter(s => (s.status || "active") === "active");
    const totalSaleRevenue = Math.round(sales.reduce((s, sl) => s + (Number(sl.totalRevenue ?? sl.totalAmount) || 0), 0) * 100) / 100;
    const totalSaleCost = Math.round(sales.reduce((s, sl) => s + (Number(sl.totalCost) || 0), 0) * 100) / 100;
    const totalRestockCost = Math.round(restocks.reduce((s, r) => s + (Number(r.totalCost) || 0), 0) * 100) / 100;
    const totalStockValuation = Math.round(stocks.reduce((s, it) => s + ((Number(it.quantityLeft ?? it.quantity) || 0) * (Number(it.costPrice) || 0)), 0) * 100) / 100;
    const totalQuantity = stocks.reduce((sum, s) => sum + (Number(s.quantityLeft ?? s.quantity) || 0), 0);
    const alerts = this.getStockAlerts();

    return {
      totalItems: stocks.length,
      totalQuantity,
      totalSaleRevenue,
      totalSaleCost,
      totalRestockCost,
      totalStockValuation,
      totalInventoryValue: totalStockValuation,
      grossProfit: Math.round((totalSaleRevenue - totalSaleCost) * 100) / 100,
      totalItemsSold: sales.reduce((s, sl) => s + (Number(sl.quantity) || 0), 0),
      outOfStockCount: alerts.outOfStock.length,
      lowStockCount: alerts.lowStock.length
    };
  }

  // ── TUTORIAL & STAKEHOLDERS DIVISION ENGINE ──────────────────────────────
  static getTutorialClasses() { return TUTORIAL_CLASSES; }
  static getTutorialMonths() { return TUTORIAL_MONTHS; }
  static getTutorialFeeCategories() { return TUTORIAL_FEE_CATEGORIES; }

  static getTutorialStudents(filter = {}) {
    const db = this.get();
    let list = Array.isArray(db.tutorialStudents) ? [...db.tutorialStudents] : [];
    if (filter.class && filter.class !== "All") list = list.filter(s => s.tutorialClass === filter.class);
    if (filter.status && filter.status !== "All") list = list.filter(s => s.status === filter.status);
    if (filter.search && String(filter.search).trim() !== "") {
      const q = String(filter.search).toLowerCase().trim();
      list = list.filter(s =>
        (s.firstName && s.firstName.toLowerCase().includes(q)) ||
        (s.lastName && s.lastName.toLowerCase().includes(q)) ||
        (s.regNo && s.regNo.toLowerCase().includes(q)) ||
        (s.phone && s.phone.includes(q)) ||
        (s.parentPhone && s.parentPhone.includes(q))
      );
    }
    return list;
  }

  static getTutorialStudentById(id) {
    if (!id) return null;
    const list = this.get().tutorialStudents || [];
    return list.find(s => s.id === id || s.regNo === id) || null;
  }

  static addTutorialStudent(data) {
    const db = this.get();
    if (!Array.isArray(db.tutorialStudents)) db.tutorialStudents = [];
    const num = db.tutorialStudents.length + 1;
    const pad = String(num).padStart(3, "0");
    const id = "OJS-TUT-" + Date.now().toString(36).toUpperCase() + "-" + pad;
    const regNo = data.regNo || ("TUT/2026/" + pad);
    const tutClass = data.tutorialClass === "SS 3" ? "SS 3" : "JSS 3";
    const defaultFee = tutClass === "SS 3" ? 15000 : 10000;

    const student = {
      id,
      regNo,
      firstName: String(data.firstName || "").trim(),
      lastName: String(data.lastName || "").trim(),
      gender: data.gender || "Male",
      tutorialClass: tutClass,
      className: tutClass === "SS 3" ? "SS 3 (WAEC Exam)" : "JSS 3 (BECE Exam)",
      monthlyFee: Number(data.monthlyFee) > 0 ? Number(data.monthlyFee) : defaultFee,
      startMonth: data.startMonth || "october",
      phone: String(data.phone || "").trim(),
      parentName: String(data.parentName || "").trim(),
      parentPhone: String(data.parentPhone || "").trim(),
      parentEmail: String(data.parentEmail || "").trim(),
      schoolAttended: String(data.schoolAttended || "").trim(),
      status: data.status || "Active",
      enrolledDate: data.enrolledDate || new Date().toISOString().slice(0, 10),
      notes: String(data.notes || "").trim(),
      createdAt: Date.now(),
      _pendingUpload: true
    };
    db.tutorialStudents.unshift(student);
    const log = this._buildLog("ENROL_TUTORIAL_STUDENT", `Enrolled tutorial learner ${student.firstName} ${student.lastName} (${student.className}) — ₦${student.monthlyFee.toLocaleString()}/mo`);
    log.entity = "tutorialStudents";
    log.entityId = student.id;
    if (!Array.isArray(db.auditLogs)) db.auditLogs = [];
    db.auditLogs.unshift(log);
    this.save(db, false);
    setTimeout(() => {
      const fb = (typeof window !== "undefined") ? (window.OJSchoolsFirebase || window.RichVineFirebase) : null;
      if (fb) {
        if (typeof fb.saveTutorialStudent === "function") fb.saveTutorialStudent(student);
        if (typeof fb.saveLog === "function") fb.saveLog(log);
      }
    }, 0);
    return student;
  }

  static updateTutorialStudent(id, updates) {
    const db = this.get();
    if (!Array.isArray(db.tutorialStudents)) return null;
    const idx = db.tutorialStudents.findIndex(s => s.id === id);
    if (idx === -1) return null;
    const current = db.tutorialStudents[idx];
    const updated = {
      ...current,
      ...updates,
      id: current.id,
      monthlyFee: Number(updates.monthlyFee) > 0 ? Number(updates.monthlyFee) : current.monthlyFee,
      updatedAt: Date.now(),
      _pendingUpload: true
    };
    if (updates.tutorialClass) {
      updated.className = updates.tutorialClass === "SS 3" ? "SS 3 (WAEC Exam)" : "JSS 3 (BECE Exam)";
    }
    db.tutorialStudents[idx] = updated;
    const log = this._buildLog("UPDATE_TUTORIAL_STUDENT", `Updated tutorial learner ${updated.firstName} ${updated.lastName} (${updated.className})`);
    if (!Array.isArray(db.auditLogs)) db.auditLogs = [];
    db.auditLogs.unshift(log);
    this.save(db, false);
    setTimeout(() => {
      const fb = (typeof window !== "undefined") ? (window.OJSchoolsFirebase || window.RichVineFirebase) : null;
      if (fb && typeof fb.saveTutorialStudent === "function") fb.saveTutorialStudent(updated);
    }, 0);
    return updated;
  }

  static deleteTutorialStudent(id) {
    const db = this.get();
    if (!Array.isArray(db.tutorialStudents)) return false;
    const student = db.tutorialStudents.find(s => s.id === id);
    if (!student) return false;
    const linkedPayIds = (db.tutorialPayments || []).filter(p => p.studentId === id).map(p => p.id);
    db.tutorialStudents = db.tutorialStudents.filter(s => s.id !== id);
    if (Array.isArray(db.tutorialPayments)) {
      db.tutorialPayments = db.tutorialPayments.filter(p => p.studentId !== id);
    }
    if (!db._pendingDeletes) db._pendingDeletes = [];
    if (!db._tombstones) db._tombstones = {};
    db._pendingDeletes.push({ col: "tutorialStudents", id });
    db._tombstones[id] = Date.now();
    linkedPayIds.forEach(pId => {
      db._pendingDeletes.push({ col: "tutorialPayments", id: pId });
      db._tombstones[pId] = Date.now();
    });
    const log = this._buildLog("DELETE_TUTORIAL_STUDENT", `Deleted tutorial learner ${student.firstName} ${student.lastName} (${student.regNo})`);
    if (!Array.isArray(db.auditLogs)) db.auditLogs = [];
    db.auditLogs.unshift(log);
    this.save(db, false);
    setTimeout(() => {
      const fb = (typeof window !== "undefined") ? (window.OJSchoolsFirebase || window.RichVineFirebase) : null;
      if (fb) {
        if (typeof fb.deleteTutorialStudent === "function") fb.deleteTutorialStudent(id);
        linkedPayIds.forEach(pId => fb.deleteTutorialPayment && fb.deleteTutorialPayment(pId));
      }
    }, 0);
    return true;
  }

  static getTutorialPayments(filter = {}) {
    const db = this.get();
    let list = Array.isArray(db.tutorialPayments) ? [...db.tutorialPayments] : [];
    if (filter.studentId) list = list.filter(p => p.studentId === filter.studentId);
    if (filter.tutorialClass && filter.tutorialClass !== "All") list = list.filter(p => p.tutorialClass === filter.tutorialClass);
    if (filter.category && filter.category !== "All") list = list.filter(p => p.category === filter.category);
    if (filter.month && filter.month !== "All") list = list.filter(p => p.month === filter.month || (Array.isArray(p.monthsCovered) && p.monthsCovered.includes(filter.month)));
    if (filter.startDate) list = list.filter(p => p.date >= filter.startDate);
    if (filter.endDate) list = list.filter(p => p.date <= filter.endDate);
    if (filter.search && String(filter.search).trim() !== "") {
      const q = String(filter.search).toLowerCase().trim();
      list = list.filter(p =>
        (p.studentName && p.studentName.toLowerCase().includes(q)) ||
        (p.receiptNo && p.receiptNo.toLowerCase().includes(q)) ||
        (p.reference && p.reference.toLowerCase().includes(q)) ||
        (p.categoryName && p.categoryName.toLowerCase().includes(q))
      );
    }
    list.sort((a, b) => (b.date > a.date ? 1 : b.date < a.date ? -1 : (b.createdAt || 0) - (a.createdAt || 0)));
    return list;
  }

  static getTutorialPaymentById(id) {
    if (!id) return null;
    const list = this.get().tutorialPayments || [];
    return list.find(p => p.id === id || p.receiptNo === id) || null;
  }

  static addTutorialPayment(data) {
    const db = this.get();
    if (!Array.isArray(db.tutorialPayments)) db.tutorialPayments = [];
    const num = db.tutorialPayments.length + 1;
    const pad = String(num).padStart(4, "0");
    const id = "PAY-TUT-" + Date.now().toString(36).toUpperCase() + "-" + pad;
    const receiptNo = "TUT-" + new Date().getFullYear() + "-" + pad;
    const amount = Number(data.amount) || 0;
    const payment = {
      id,
      receiptNo: data.receiptNo || receiptNo,
      receiptNumber: data.receiptNo || receiptNo,
      studentId: data.studentId,
      studentName: String(data.studentName || "").trim(),
      tutorialClass: data.tutorialClass || "SS 3",
      className: data.tutorialClass === "SS 3" ? "SS 3 (WAEC Exam)" : "JSS 3 (BECE Exam)",
      category: data.category || "monthly_tuition",
      categoryName: String(data.categoryName || "Monthly Tutorial Fee").trim(),
      month: data.month || (data.category === "monthly_tuition" ? "october" : null),
      monthLabel: data.monthLabel || null,
      monthsCovered: Array.isArray(data.monthsCovered) && data.monthsCovered.length > 0 ? data.monthsCovered : (data.month ? [data.month] : []),
      amount,
      paymentMethod: data.paymentMethod || "Bank Transfer",
      method: data.paymentMethod || "Bank Transfer",
      reference: String(data.reference || "").trim(),
      date: data.date || new Date().toISOString().slice(0, 10),
      recordedBy: data.recordedBy || sessionStorage.getItem("oj_schools_admin_name") || "Super Admin",
      notes: String(data.notes || "").trim(),
      createdAt: Date.now(),
      _pendingUpload: true
    };
    db.tutorialPayments.unshift(payment);
    const log = this._buildLog("RECORD_TUTORIAL_PAYMENT", `Recorded tutorial payment of ₦${payment.amount.toLocaleString()} for ${payment.studentName} (${payment.categoryName})`);
    log.entity = "tutorialPayments";
    log.entityId = payment.id;
    if (!Array.isArray(db.auditLogs)) db.auditLogs = [];
    db.auditLogs.unshift(log);
    this.save(db, false);
    setTimeout(() => {
      const fb = (typeof window !== "undefined") ? (window.OJSchoolsFirebase || window.RichVineFirebase) : null;
      if (fb) {
        if (typeof fb.saveTutorialPayment === "function") fb.saveTutorialPayment(payment);
        if (typeof fb.saveLog === "function") fb.saveLog(log);
      }
    }, 0);
    return payment;
  }

  static deleteTutorialPayment(id) {
    const db = this.get();
    if (!Array.isArray(db.tutorialPayments)) return false;
    const payment = db.tutorialPayments.find(p => p.id === id);
    if (!payment) return false;
    db.tutorialPayments = db.tutorialPayments.filter(p => p.id !== id);
    if (!db._pendingDeletes) db._pendingDeletes = [];
    if (!db._tombstones) db._tombstones = {};
    db._pendingDeletes.push({ col: "tutorialPayments", id });
    db._tombstones[id] = Date.now();
    const log = this._buildLog("DELETE_TUTORIAL_PAYMENT", `Deleted tutorial payment ${payment.receiptNo} of ₦${payment.amount} for ${payment.studentName}`);
    if (!Array.isArray(db.auditLogs)) db.auditLogs = [];
    db.auditLogs.unshift(log);
    this.save(db, false);
    setTimeout(() => {
      const fb = (typeof window !== "undefined") ? (window.OJSchoolsFirebase || window.RichVineFirebase) : null;
      if (fb && typeof fb.deleteTutorialPayment === "function") fb.deleteTutorialPayment(id);
    }, 0);
    return true;
  }

  static getTutorialStudentBalance(studentId) {
    const student = typeof studentId === "object" ? studentId : this.getTutorialStudentById(studentId);
    if (!student) return null;
    const payments = this.getTutorialPayments({ studentId: student.id });
    const allMonths = TUTORIAL_MONTHS;
    const startMonthObj = allMonths.find(m => m.id === student.startMonth) || allMonths[0];
    const startIndex = Math.max(0, allMonths.findIndex(m => m.id === startMonthObj.id));
    const now = new Date();
    const curYear = now.getFullYear();
    const curMonthIndex = now.getMonth();
    let activeUpToIndex = startIndex;
    for (let i = startIndex; i < allMonths.length; i++) {
      const m = allMonths[i];
      if (curYear > m.year || (curYear === m.year && curMonthIndex >= m.monthIndex)) activeUpToIndex = i;
    }
    if (activeUpToIndex < startIndex) activeUpToIndex = startIndex;
    const monthsExpected = allMonths.slice(startIndex, activeUpToIndex + 1);
    const paidMonthIds = new Set();
    let monthlyTuitionPaid = 0, examFeesPaid = 0, optionalFeesPaid = 0;

    payments.forEach(p => {
      const amt = Number(p.amount) || 0;
      if (p.category === "monthly_tuition") {
        monthlyTuitionPaid += amt;
        if (p.month) paidMonthIds.add(p.month);
        if (Array.isArray(p.monthsCovered)) p.monthsCovered.forEach(m => paidMonthIds.add(m));
      } else if (p.category === "exam_fee" || (p.categoryName && p.categoryName.toLowerCase().includes("exam"))) {
        examFeesPaid += amt;
      } else {
        optionalFeesPaid += amt;
      }
    });

    const monthlyFee = Number(student.monthlyFee) || (student.tutorialClass === "SS 3" ? 15000 : 10000);
    const totalMonthlyBilled = monthsExpected.length * monthlyFee;
    const monthsPaidList = monthsExpected.filter(m => paidMonthIds.has(m.id));
    const monthsUnpaidList = monthsExpected.filter(m => !paidMonthIds.has(m.id));
    const totalMonthlyDue = Math.max(0, totalMonthlyBilled - monthlyTuitionPaid);
    const totalPaid = monthlyTuitionPaid + examFeesPaid + optionalFeesPaid;

    return {
      student,
      monthlyFee,
      monthsExpected,
      monthsPaid: monthsPaidList,
      monthsUnpaid: monthsUnpaidList,
      paidMonthIds: Array.from(paidMonthIds),
      totalMonthlyBilled,
      totalMonthlyPaid: monthlyTuitionPaid,
      totalMonthlyDue,
      examFeesPaid,
      optionalFeesPaid,
      totalPaid,
      totalOutstanding: totalMonthlyDue,
      isFullyPaid: monthsUnpaidList.length === 0,
      paymentsCount: payments.length
    };
  }

  static getTutorialSummary(filter = {}) {
    const allStudents = this.getTutorialStudents();
    const payments = this.getTutorialPayments(filter);
    let totalStakeholdersRevenue = 0, monthlyTuitionRevenue = 0, examFeesRevenue = 0, optionalFeesRevenue = 0, jss3Revenue = 0, ss3Revenue = 0;
    const byMonthRevenue = {};
    TUTORIAL_MONTHS.forEach(m => { byMonthRevenue[m.id] = 0; });

    payments.forEach(p => {
      const amt = Number(p.amount) || 0;
      totalStakeholdersRevenue += amt;
      if (p.tutorialClass === "JSS 3") jss3Revenue += amt;
      else ss3Revenue += amt;
      if (p.category === "monthly_tuition") {
        monthlyTuitionRevenue += amt;
        if (p.month && byMonthRevenue[p.month] !== undefined) byMonthRevenue[p.month] += amt;
      } else if (p.category === "exam_fee" || (p.categoryName && p.categoryName.toLowerCase().includes("exam"))) {
        examFeesRevenue += amt;
      } else {
        optionalFeesRevenue += amt;
      }
    });

    let totalUnpaidMonthlyDues = 0, fullyPaidStudentsCount = 0, owingStudentsCount = 0;
    allStudents.forEach(s => {
      const bal = this.getTutorialStudentBalance(s.id);
      if (bal) {
        totalUnpaidMonthlyDues += bal.totalMonthlyDue;
        if (bal.totalMonthlyDue === 0) fullyPaidStudentsCount++;
        else owingStudentsCount++;
      }
    });

    return {
      totalStakeholdersRevenue: Math.round(totalStakeholdersRevenue * 100) / 100,
      monthlyTuitionRevenue: Math.round(monthlyTuitionRevenue * 100) / 100,
      examFeesRevenue: Math.round(examFeesRevenue * 100) / 100,
      optionalFeesRevenue: Math.round(optionalFeesRevenue * 100) / 100,
      jss3Revenue: Math.round(jss3Revenue * 100) / 100,
      ss3Revenue: Math.round(ss3Revenue * 100) / 100,
      byMonthRevenue,
      totalStudents: allStudents.length,
      jss3Count: allStudents.filter(s => s.tutorialClass === "JSS 3").length,
      ss3Count: allStudents.filter(s => s.tutorialClass === "SS 3").length,
      totalUnpaidMonthlyDues: Math.round(totalUnpaidMonthlyDues * 100) / 100,
      fullyPaidStudentsCount,
      owingStudentsCount,
      paymentsCount: payments.length
    };
  }

}

if (typeof window !== "undefined") {
  window.OJSchoolsDB = OJSchoolsDB;
  window.RichVineDB = OJSchoolsDB; // Interoperability alias

  
  
}

