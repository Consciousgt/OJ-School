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
  stocks:        [],
  stockSales:    [],
  stockRestocks: [],
  _pendingDeletes: [],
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
      if (!data.stocks)        data.stocks        = [];
      if (!data.stockSales)    data.stockSales    = [];
      if (!data.stockRestocks) data.stockRestocks = [];
      if (!data.auditLogs)     data.auditLogs     = [];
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

    const totalOperatingIncome = totalRevenue + totalStockSalesRevenue;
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
        stocks = stocks.filter(s => Number(s.quantity) <= 0);
      } else if (filter.status === "low") {
        stocks = stocks.filter(s => Number(s.quantity) > 0 && Number(s.quantity) <= Number(s.reorderLevel || 5));
      } else if (filter.status === "healthy") {
        stocks = stocks.filter(s => Number(s.quantity) > Number(s.reorderLevel || 5));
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
    return stocks.sort((a, b) => (a.name || "").localeCompare(b.name || ""));
  }

  static getStockById(id) {
    const db = this.get();
    return (db.stocks || []).find(s => s.id === id) || null;
  }

  static recalculateStockQuantities(db) {
    if (!db || !Array.isArray(db.stocks)) return;
    const sales = Array.isArray(db.stockSales) ? db.stockSales : [];
    const restocks = Array.isArray(db.stockRestocks) ? db.stockRestocks : [];

    db.stocks.forEach(item => {
      const initial = Number(item.initialQuantity || item.initialQty) || 0;
      const totalRestocked = restocks.filter(r => r.stockId === item.id).reduce((sum, r) => sum + (Number(r.quantity) || 0), 0);
      const totalSold = sales.filter(s => s.stockId === item.id).reduce((sum, s) => sum + (Number(s.quantity) || 0), 0);
      item.quantity = Math.max(0, initial + totalRestocked - totalSold);
    });
  }

  static addStockItem(fields) {
    const db = this.get();
    if (!db.stocks) db.stocks = [];
    const now = Date.now();
    const qty = Math.max(0, parseInt(fields.quantity, 10) || 0);
    const item = {
      id: `STK-${now}-${Math.floor(Math.random() * 9999)}`,
      sku: (fields.sku || `SKU-${Math.floor(Math.random() * 90000 + 10000)}`).trim().toUpperCase(),
      name: (fields.name || "").trim(),
      category: fields.category || "General",
      unit: fields.unit || "pcs",
      initialQuantity: qty,
      quantity: qty,
      unitPrice: Math.round((Number(fields.unitPrice) || 0) * 100) / 100,
      costPrice: Math.round((Number(fields.costPrice) || 0) * 100) / 100,
      reorderLevel: parseInt(fields.reorderLevel, 10) || 5,
      supplier: (fields.supplier || "").trim(),
      description: (fields.description || "").trim(),
      createdAt: new Date().toISOString()
    };
    db.stocks.push(item);

    const log = this._buildLog("STOCK_ITEM_ADDED", `Added stock item: ${item.name} (${qty} ${item.unit} @ ₦${item.unitPrice})`);
    if (!db.auditLogs) db.auditLogs = [];
    db.auditLogs.unshift(log);
    this.save(db);

    const fb = (typeof window !== "undefined") ? (window.OJSchoolsFirebase || window.RichVineFirebase) : null;
    if (fb && typeof fb.saveStockItem === "function") fb.saveStockItem(item);
    return item;
  }

  static updateStockItem(id, fields) {
    const db = this.get();
    const idx = (db.stocks || []).findIndex(s => s.id === id);
    if (idx === -1) return null;

    db.stocks[idx] = {
      ...db.stocks[idx],
      name: (fields.name || db.stocks[idx].name).trim(),
      sku: fields.sku ? fields.sku.trim().toUpperCase() : db.stocks[idx].sku,
      category: fields.category || db.stocks[idx].category,
      unit: fields.unit || db.stocks[idx].unit,
      unitPrice: fields.unitPrice !== undefined ? Math.round(Number(fields.unitPrice) * 100) / 100 : db.stocks[idx].unitPrice,
      costPrice: fields.costPrice !== undefined ? Math.round(Number(fields.costPrice) * 100) / 100 : db.stocks[idx].costPrice,
      reorderLevel: fields.reorderLevel !== undefined ? parseInt(fields.reorderLevel, 10) : db.stocks[idx].reorderLevel,
      supplier: fields.supplier !== undefined ? fields.supplier.trim() : db.stocks[idx].supplier,
      description: fields.description !== undefined ? fields.description.trim() : db.stocks[idx].description,
      updatedAt: new Date().toISOString()
    };

    const log = this._buildLog("STOCK_ITEM_UPDATED", `Updated stock item: ${db.stocks[idx].name}`);
    if (!db.auditLogs) db.auditLogs = [];
    db.auditLogs.unshift(log);
    this.save(db);

    const fb = (typeof window !== "undefined") ? (window.OJSchoolsFirebase || window.RichVineFirebase) : null;
    if (fb && typeof fb.saveStockItem === "function") fb.saveStockItem(db.stocks[idx]);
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
    this.save(db);

    const fb = (typeof window !== "undefined") ? (window.OJSchoolsFirebase || window.RichVineFirebase) : null;
    if (fb && typeof fb.deleteStockItem === "function") fb.deleteStockItem(id);
    return true;
  }

  static recordStockSale(fields) {
    const db = this.get();
    if (!db.stockSales) db.stockSales = [];
    const item = this.getStockById(fields.stockId);
    if (!item) return { success: false, error: "Stock item not found" };

    const qtySold = parseInt(fields.quantity, 10) || 0;
    if (qtySold <= 0) return { success: false, error: "Quantity must be greater than 0" };
    if (item.quantity < qtySold) return { success: false, error: `Insufficient stock (Available: ${item.quantity})` };

    const unitPrice = fields.unitPrice !== undefined ? Number(fields.unitPrice) : item.unitPrice;
    const totalAmount = Math.round(qtySold * unitPrice * 100) / 100;
    const now = Date.now();

    // 1. Deduct quantity
    item.quantity = Math.max(0, item.quantity - qtySold);

    // 2. Create Stock Sale Record
    const sale = {
      id: `SALE-${now}-${Math.floor(Math.random() * 9999)}`,
      stockId: item.id,
      stockName: item.name,
      category: item.category,
      quantity: qtySold,
      unitPrice,
      totalAmount,
      buyerName: (fields.buyerName || "Walk-in Buyer").trim(),
      buyerType: fields.buyerType || "Student",
      paymentMethod: fields.paymentMethod || "Cash",
      soldBy: fields.soldBy || "Bursar",
      date: fields.date || new Date().toISOString().split("T")[0],
      createdAt: new Date().toISOString()
    };
    db.stockSales.unshift(sale);

    const log = this._buildLog("STOCK_SALE", `Sold ${qtySold}x ${item.name} to ${sale.buyerName} (₦${totalAmount.toLocaleString()})`);
    if (!db.auditLogs) db.auditLogs = [];
    db.auditLogs.unshift(log);
    this.save(db);

    const fb = (typeof window !== "undefined") ? (window.OJSchoolsFirebase || window.RichVineFirebase) : null;
    if (fb) {
      if (typeof fb.saveStockItem === "function") fb.saveStockItem(item);
      if (typeof fb.saveStockSale === "function") fb.saveStockSale(sale);
    }
    return { success: true, sale, remaining: item.quantity };
  }

  static restockItem(fields) {
    const db = this.get();
    if (!db.stockRestocks) db.stockRestocks = [];
    const item = this.getStockById(fields.stockId);
    if (!item) return { success: false, error: "Stock item not found" };

    const qtyRestocked = parseInt(fields.quantity, 10) || 0;
    if (qtyRestocked <= 0) return { success: false, error: "Quantity must be greater than 0" };

    const costPrice = fields.costPrice !== undefined ? Number(fields.costPrice) : (item.costPrice || 0);
    const totalCost = Math.round(qtyRestocked * costPrice * 100) / 100;
    const now = Date.now();

    // 1. Add quantity
    item.quantity = (Number(item.quantity) || 0) + qtyRestocked;
    if (costPrice > 0) item.costPrice = costPrice;

    // 2. Create Restock Record
    const restock = {
      id: `RESTOCK-${now}-${Math.floor(Math.random() * 9999)}`,
      stockId: item.id,
      stockName: item.name,
      quantity: qtyRestocked,
      costPrice,
      totalCost,
      supplier: (fields.supplier || item.supplier || "Supplier").trim(),
      invoiceNo: (fields.invoiceNo || "").trim(),
      receivedBy: fields.receivedBy || "Bursar",
      date: fields.date || new Date().toISOString().split("T")[0],
      createdAt: new Date().toISOString()
    };
    db.stockRestocks.unshift(restock);

    const log = this._buildLog("STOCK_RESTOCK", `Restocked ${qtyRestocked}x ${item.name} (₦${totalCost.toLocaleString()})`);
    if (!db.auditLogs) db.auditLogs = [];
    db.auditLogs.unshift(log);
    this.save(db);

    const fb = (typeof window !== "undefined") ? (window.OJSchoolsFirebase || window.RichVineFirebase) : null;
    if (fb) {
      if (typeof fb.saveStockItem === "function") fb.saveStockItem(item);
      if (typeof fb.saveStockRestock === "function") fb.saveStockRestock(restock);
    }
    return { success: true, restock, totalQuantity: item.quantity };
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
    const stocks = this.getStocks();
    const outOfStock = stocks.filter(s => Number(s.quantity) <= 0);
    const lowStock = stocks.filter(s => Number(s.quantity) > 0 && Number(s.quantity) <= Number(s.reorderLevel || 5));
    return {
      outOfStock,
      lowStock,
      totalAlerts: outOfStock.length + lowStock.length
    };
  }

  static getStockSummary() {
    const stocks = this.getStocks();
    const totalItems = stocks.length;
    const totalQuantity = stocks.reduce((sum, s) => sum + (Number(s.quantity) || 0), 0);
    const totalInventoryValue = stocks.reduce((sum, s) => sum + ((Number(s.quantity) || 0) * (Number(s.unitPrice) || 0)), 0);
    const alerts = this.getStockAlerts();

    return {
      totalItems,
      totalQuantity,
      totalInventoryValue,
      outOfStockCount: alerts.outOfStock.length,
      lowStockCount: alerts.lowStock.length
    };
  }

}

if (typeof window !== "undefined") {
  window.OJSchoolsDB = OJSchoolsDB;
  window.RichVineDB = OJSchoolsDB; // Interoperability alias

  
  
}

