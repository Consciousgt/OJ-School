/**
 * OJ SCHOOLS — Reports, Receipts & CSV Export Module v2
 * Handles: multi-item payment receipts, CSV exports, P&L reports, clearance passes, debtors reports
 */

const OJSchoolsReports = (() => {
  function getCfg() {
    if (typeof OJSchoolsDB !== "undefined" && typeof OJSchoolsDB.getConfig === "function") {
      return OJSchoolsDB.getConfig();
    }
    return {
      schoolName:     "OJ SCHOOLS",
      motto:          "Knowledge, Diligence & Distinction",
      address:        "OJ Schools Educational Complex, Lagos / Ogun State, Nigeria",
      contactEmail:   "info@oj-schools.firebaseapp.com",
      phone:          "08031234567",
      currentSession: "2026/2027",
      currentTerm:    "1st Term",
      currency:       "\u20a6"
    };
  }

  function fmt(n) {
    return Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function fmtDate(dateStr) {
    if (!dateStr) return "—";
    try {
      return new Date(dateStr).toLocaleDateString("en-GB", { day: "2-digit", month: "long", year: "numeric" });
    } catch { return dateStr; }
  }

  // ── Print via Blob URL (popup-blocker-safe) ──────────────────────────────────
  function printHtmlDocument(html, title = "OJ Schools Document") {
    try {
      const blob   = new Blob([html], { type: "text/html;charset=utf-8" });
      const blobUrl = URL.createObjectURL(blob);
      const win    = window.open(blobUrl, "_blank");
      if (win) {
        win.focus();
        setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
        return;
      }
      URL.revokeObjectURL(blobUrl);
    } catch (e) {
      console.warn("Blob URL print failed:", e);
    }
    // Fallback: hidden iframe
    try {
      let iframe = document.getElementById("oj-print-frame");
      if (iframe) iframe.remove();
      iframe = document.createElement("iframe");
      iframe.id = "oj-print-frame";
      iframe.style.cssText = "position:fixed;width:1px;height:1px;border:none;left:-9999px;top:-9999px;opacity:0";
      document.body.appendChild(iframe);
      const doc = iframe.contentDocument || iframe.contentWindow.document;
      doc.open("text/html", "replace");
      doc.write(html);
      doc.close();
      setTimeout(() => {
        try { iframe.contentWindow.focus(); iframe.contentWindow.print(); }
        catch (err) { alert("Please allow popups to print."); }
      }, 500);
    } catch (e2) {
      alert("Print failed. Please allow popups for this site.");
    }
  }

  // ── Receipt Branding Styles ──────────────────────────────────────────────────
  const receiptCSS = `
    <style>
      @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;600;700;800&display=swap');
      * { box-sizing: border-box; margin: 0; padding: 0; }
      body { font-family: 'Plus Jakarta Sans', sans-serif; background: #f8fafc; color: #0f172a; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
      .receipt-page { max-width: 640px; margin: 30px auto; background: #fff; border-radius: 16px; overflow: hidden; box-shadow: 0 20px 60px rgba(0,0,0,.1); border: 1px solid #e2e8f0; }
      .receipt-header { background: linear-gradient(135deg, #0a192f 0%, #0f2744 60%, #1e4a7a 100%); color: white; padding: 28px 32px; display: flex; justify-content: space-between; align-items: flex-start; }
      .receipt-logo { width: 50px; height: 50px; border-radius: 14px; background: rgba(255,255,255,.15); display: flex; align-items: center; justify-content: center; font-size: 24px; font-weight: 900; color: #fbbf24; border: 2px solid rgba(255,255,255,.2); margin-bottom: 10px; }
      .receipt-school-name { font-size: 22px; font-weight: 900; letter-spacing: -0.5px; }
      .receipt-school-sub  { font-size: 11px; color: rgba(255,255,255,.75); letter-spacing: 1px; text-transform: uppercase; margin-top: 3px; }
      .receipt-school-addr { font-size: 10px; color: rgba(255,255,255,.6); margin-top: 8px; line-height: 1.5; }
      .receipt-badge-area  { text-align: right; }
      .receipt-badge       { background: #fbbf24; color: #0a192f; font-size: 11px; font-weight: 800; padding: 6px 14px; border-radius: 9999px; letter-spacing: 1px; text-transform: uppercase; display: inline-block; }
      .receipt-no-label    { font-size: 10px; color: rgba(255,255,255,.6); margin-top: 10px; text-transform: uppercase; letter-spacing: 1px; }
      .receipt-no-value    { font-size: 16px; font-weight: 800; color: #fff; font-family: monospace; }
      .receipt-body        { padding: 26px 32px; }
      .receipt-student-bar { display: flex; gap: 14px; align-items: center; background: #f8fafc; border-radius: 12px; padding: 14px 18px; margin-bottom: 20px; border: 1px solid #e2e8f0; }
      .receipt-avatar      { width: 44px; height: 44px; border-radius: 50%; background: linear-gradient(135deg, #0a192f, #1e4a7a); display: flex; align-items: center; justify-content: center; font-size: 16px; font-weight: 800; color: #fbbf24; flex-shrink: 0; }
      .receipt-student-name{ font-size: 16px; font-weight: 700; color: #0f172a; }
      .receipt-student-meta{ font-size: 12px; color: #64748b; margin-top: 2px; }
      .receipt-section-badge { display: inline-block; font-size: 10px; font-weight: 700; padding: 2px 10px; border-radius: 9999px; margin-top: 4px; }
      .section-primary  { background: #d1fae5; color: #047857; }
      .section-junior   { background: #dbeafe; color: #1d4ed8; }
      .section-senior   { background: #ede9fe; color: #6d28d9; }
      .section-tutorial { background: #ffedd5; color: #c2410c; }
      .receipt-label    { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .8px; color: #64748b; margin-bottom: 10px; }
      .receipt-table    { width: 100%; border-collapse: collapse; font-size: 13px; margin-bottom: 12px; }
      .receipt-table th { background: #f1f5f9; color: #475569; font-weight: 700; text-transform: uppercase; font-size: 10px; letter-spacing: .5px; padding: 8px 12px; text-align: left; }
      .receipt-table td { padding: 9px 12px; border-bottom: 1px solid #f1f5f9; color: #1e293b; }
      .receipt-table tr:last-child td { border-bottom: none; }
      .arrears-row td   { background: #fffbeb; color: #b45309; font-weight: 700; }
      .receipt-total-bar { display: flex; justify-content: space-between; align-items: center; background: linear-gradient(135deg, #0a192f, #1e4a7a); color: white; border-radius: 12px; padding: 14px 20px; margin-top: 14px; }
      .receipt-total-label { font-size: 12px; opacity: .85; }
      .receipt-total-amount { font-size: 24px; font-weight: 900; color: #fbbf24; }
      .balance-grid     { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 14px; }
      .balance-item     { background: #f8fafc; border-radius: 10px; padding: 10px 14px; border: 1px solid #e2e8f0; }
      .balance-item-label{ font-size: 10px; text-transform: uppercase; letter-spacing: .6px; color: #64748b; margin-bottom: 3px; font-weight: 700; }
      .balance-item-value{ font-size: 15px; font-weight: 800; }
      .receipt-footer   { background: #f8fafc; padding: 16px 32px; border-top: 1px solid #e2e8f0; display: flex; justify-content: space-between; align-items: center; }
      .receipt-footer-note { font-size: 10px; color: #64748b; max-width: 300px; line-height: 1.5; }
      .receipt-footer-stamp { text-align: right; }
      .stamp-label      { font-size: 10px; text-transform: uppercase; letter-spacing: .8px; color: #94a3b8; }
      .stamp-name       { font-size: 12px; font-weight: 700; color: #0a192f; margin-top: 4px; }
      @media print {
        body { background: white; }
        .receipt-page { box-shadow: none; border-radius: 0; margin: 0; max-width: 100%; border: none; }
        @page { size: A5 portrait; margin: 8mm; }
      }
    </style>
  `;

  // ── Print Payment Receipt (Multi-Item Aware) ──────────────────────────────────
  function printReceipt(paymentId) {
    const payment = OJSchoolsDB.getPayments().find(p => p.id === paymentId);
    if (!payment) return alert("Payment record not found.");

    const cfg     = getCfg();
    const student = OJSchoolsDB.getStudentById(payment.studentId);
    const bal     = student ? OJSchoolsDB.getStudentBalance(student.id) : null;

    const arrearsDeducted = Number(payment.arrearsDeducted) || 0;
    const termFeePaid     = Number(payment.termFeePaid)     || 0;
    const otherFeesPaid   = Number(payment.otherFeesPaid)   || 0;
    const totalPaid       = Number(payment.amount)          || 0;
    const currency        = cfg.currency || "\u20a6";

    const sec = student ? getSectionByClass(student.currentClass) : null;
    const secName  = sec ? sec.name : (payment.section || "");
    const secClass = sec ? `section-${sec.id}` : "";
    const initials = student
      ? `${(student.firstName || "?")[0]}${(student.lastName || "?")[0]}`
      : "OJ";

    let itemsTableRows = "";

    // If multi-item list exists on payment
    if (Array.isArray(payment.items) && payment.items.length > 0) {
      itemsTableRows = payment.items.map(it => `
        <tr>
          <td>
            <strong>${it.name || it.category?.replace(/_/g, " ") || it.id}</strong>
            ${it.description ? `<br><small style="color:#64748b">${it.description}</small>` : ""}
          </td>
          <td style="text-align:right;font-weight:600">${currency}${fmt(it.amount)}</td>
        </tr>
      `).join("");
    } else {
      // Single-item fallback
      if (arrearsDeducted > 0) {
        itemsTableRows += `
          <tr class="arrears-row">
            <td>⚠️ Priority Arrears Deducted</td>
            <td style="text-align:right;font-weight:700">${currency}${fmt(arrearsDeducted)}</td>
          </tr>
        `;
      }
      if (termFeePaid > 0) {
        itemsTableRows += `
          <tr>
            <td>${payment.category?.replace(/_/g, " ") || "School Fees / Tuition"}</td>
            <td style="text-align:right">${currency}${fmt(termFeePaid)}</td>
          </tr>
        `;
      }
      if (otherFeesPaid > 0) {
        itemsTableRows += `
          <tr>
            <td>Other Fees / Miscellaneous</td>
            <td style="text-align:right">${currency}${fmt(otherFeesPaid)}</td>
          </tr>
        `;
      }
      if (!itemsTableRows) {
        itemsTableRows = `
          <tr>
            <td>${payment.description || payment.category?.replace(/_/g, " ") || "Fee Payment"}</td>
            <td style="text-align:right;font-weight:700">${currency}${fmt(totalPaid)}</td>
          </tr>
        `;
      }
    }

    const outstandingAfter = bal ? bal.totalOutstanding : 0;

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>OJ Schools Receipt - ${payment.receiptNumber}</title>
  ${receiptCSS}
</head>
<body>
<div class="receipt-page">
  <div class="receipt-header">
    <div>
      <div class="receipt-logo">OJ</div>
      <div class="receipt-school-name">${cfg.schoolName}</div>
      <div class="receipt-school-sub">${cfg.motto || "Knowledge, Diligence & Distinction"}</div>
      <div class="receipt-school-addr">${cfg.address}<br>${cfg.phone} &bull; ${cfg.contactEmail}</div>
    </div>
    <div class="receipt-badge-area">
      <div class="receipt-badge">✓ Official Receipt</div>
      <div style="margin-top:10px">
        <div class="receipt-no-label">Receipt No.</div>
        <div class="receipt-no-value">${payment.receiptNumber || payment.id}</div>
      </div>
      <div style="margin-top:6px">
        <div class="receipt-no-label">Session / Term</div>
        <div style="font-size:11px;color:#fff;font-weight:600">${cfg.currentSession} — ${cfg.currentTerm}</div>
      </div>
      <div style="margin-top:6px">
        <div class="receipt-no-label">Date</div>
        <div style="font-size:11px;color:#fff;font-weight:600">${fmtDate(payment.date)}</div>
      </div>
    </div>
  </div>

  <div class="receipt-body">
    ${student ? `
    <div class="receipt-student-bar">
      <div class="receipt-avatar">${initials}</div>
      <div>
        <div class="receipt-student-name">${student.firstName} ${student.lastName}</div>
        <div class="receipt-student-meta">Reg No: <strong>${student.regNo}</strong> &bull; Class: <strong>${student.currentClass}</strong></div>
        <span class="receipt-section-badge ${secClass}">${secName}</span>
      </div>
    </div>` : `
    <div class="receipt-student-bar">
      <div>
        <div class="receipt-student-name">${payment.studentName}</div>
        <div class="receipt-student-meta">Class: ${payment.studentClass || "—"} &bull; Reg: ${payment.studentRegNo || "—"}</div>
      </div>
    </div>`}

    <div class="receipt-label">Payment Breakdown</div>
    <table class="receipt-table">
      <thead>
        <tr>
          <th>Description</th>
          <th style="text-align:right">Amount</th>
        </tr>
      </thead>
      <tbody>
        ${itemsTableRows}
      </tbody>
    </table>

    <div class="receipt-total-bar">
      <div>
        <div class="receipt-total-label">Total Amount Paid</div>
        <div style="font-size:11px;opacity:.75;margin-top:2px">${payment.method || "Cash"} &bull; ${fmtDate(payment.date)}</div>
      </div>
      <div class="receipt-total-amount">${currency}${fmt(totalPaid)}</div>
    </div>

    ${bal ? `
    <div class="balance-grid">
      <div class="balance-item">
        <div class="balance-item-label">Arrears Remaining</div>
        <div class="balance-item-value" style="color:${bal.arrearsRemaining > 0 ? "#dc2626" : "#059669"}">${currency}${fmt(bal.arrearsRemaining)}</div>
      </div>
      <div class="balance-item">
        <div class="balance-item-label">Term Fee Balance</div>
        <div class="balance-item-value" style="color:${bal.termFeeRemaining > 0 ? "#dc2626" : "#059669"}">${currency}${fmt(bal.termFeeRemaining)}</div>
      </div>
      <div class="balance-item" style="grid-column:1/-1">
        <div class="balance-item-label">Total Outstanding Balance</div>
        <div class="balance-item-value" style="color:${outstandingAfter > 0 ? "#dc2626" : "#059669"}">
          ${outstandingAfter > 0 ? currency + fmt(outstandingAfter) : "✓ FULLY SETTLED / NO OUTSTANDING"}
        </div>
      </div>
    </div>` : ""}

    ${payment.notes ? `
    <div style="margin-top:14px;font-size:12px;color:#64748b;background:#f8fafc;padding:10px 14px;border-radius:8px;border:1px solid #e2e8f0">
      <strong>Remarks:</strong> ${payment.notes}
    </div>` : ""}
  </div>

  <div class="receipt-footer">
    <div class="receipt-footer-note">
      This is an authentic computer-generated receipt from ${cfg.schoolName}. Please retain for record and examination clearance verification.
    </div>
    <div class="receipt-footer-stamp">
      <div class="stamp-label">Recorded By</div>
      <div class="stamp-name">${payment.recordedBy || "Bursar"}</div>
      <div style="margin-top:4px;font-size:10px;color:#94a3b8">Bursary Dept.</div>
    </div>
  </div>
</div>

<div style="text-align:center;margin:18px 0;font-size:11px;color:#94a3b8">
  Printed on ${new Date().toLocaleString("en-GB")} &bull; ${cfg.schoolName} Bursary System
</div>
<script>window.onload = () => { window.print(); };<\/script>
</body>
</html>`;

    printHtmlDocument(html, `OJ Schools Receipt - ${payment.receiptNumber}`);
  }

  // ── Print Examination Clearance Pass ─────────────────────────────────────────
  function printClearancePass(studentId) {
    const stu = OJSchoolsDB.getStudentById(studentId);
    if (!stu) return alert("Student not found.");
    if (stu.clearanceStatus !== "Cleared") return alert("This learner has not been cleared yet. Outstanding balance must be settled or clearance granted by admin.");

    const cfg = getCfg();
    const bal = OJSchoolsDB.getStudentBalance(studentId);
    const sec = getSectionByClass(stu.currentClass) || SCHOOL_SECTIONS.primary;
    const initials = `${(stu.firstName || "?")[0]}${(stu.lastName || "?")[0]}`;

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Clearance Pass - ${stu.firstName} ${stu.lastName}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800;900&family=Outfit:wght@700;800;900&display=swap');
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Plus Jakarta Sans', sans-serif; background: #f8fafc; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
    .pass-card { max-width: 480px; margin: 40px auto; background: white; border-radius: 18px; overflow: hidden; box-shadow: 0 14px 40px rgba(0,0,0,.12); border: 2px solid #0a192f; }
    .pass-header { background: linear-gradient(135deg, #0a192f, #1e4a7a); color: white; padding: 22px 26px; display: flex; justify-content: space-between; align-items: center; }
    .pass-logo   { width: 44px; height: 44px; border-radius: 12px; background: rgba(255,255,255,.15); display: flex; align-items: center; justify-content: center; font-size: 20px; font-weight: 900; color: #fbbf24; font-family: 'Outfit'; }
    .pass-school-name { font-size: 18px; font-weight: 900; font-family: 'Outfit'; }
    .pass-school-sub  { font-size: 10px; color: rgba(255,255,255,.7); letter-spacing: 1px; text-transform: uppercase; }
    .pass-badge  { background: #059669; color: white; font-size: 10px; font-weight: 800; padding: 5px 12px; border-radius: 9999px; text-transform: uppercase; letter-spacing: .5px; }
    .pass-body   { padding: 24px 26px; }
    .pass-student-box { display: flex; align-items: center; gap: 14px; margin-bottom: 20px; background: #f8fafc; border-radius: 12px; padding: 14px 16px; border: 1px solid #e2e8f0; }
    .pass-avatar { width: 52px; height: 52px; border-radius: 50%; background: #0a192f; color: #fbbf24; display: flex; align-items: center; justify-content: center; font-size: 18px; font-weight: 900; font-family: 'Outfit'; flex-shrink: 0; }
    .pass-name   { font-size: 16px; font-weight: 800; color: #0f172a; }
    .pass-reg    { font-size: 12px; color: #64748b; font-weight: 600; margin-top: 2px; }
    .pass-info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 18px; }
    .pass-info-item { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 9px; padding: 9px 12px; }
    .pass-info-label { font-size: 10px; text-transform: uppercase; color: #64748b; font-weight: 700; margin-bottom: 2px; }
    .pass-info-value { font-size: 13px; font-weight: 700; color: #0f172a; }
    .pass-cleared-bar { background: #ecfdf5; border: 2px solid #059669; border-radius: 12px; padding: 14px 16px; text-align: center; }
    .pass-cleared-icon { font-size: 24px; color: #059669; }
    .pass-cleared-text { font-size: 13px; font-weight: 900; color: #065f46; letter-spacing: .5px; margin-top: 4px; }
    .pass-cleared-sub  { font-size: 11px; color: #047857; margin-top: 2px; }
    .pass-footer { background: #f8fafc; border-top: 1px solid #e2e8f0; padding: 12px 26px; display: flex; justify-content: space-between; font-size: 10px; color: #64748b; }
    @media print {
      body { background: white; }
      .pass-card { box-shadow: none; margin: 0 auto; max-width: 100%; border: 1.5px solid #0a192f; }
      @page { size: A5 landscape; margin: 10mm; }
    }
  </style>
</head>
<body>
<div class="pass-card">
  <div class="pass-header">
    <div>
      <div class="pass-logo">OJ</div>
      <div class="pass-school-name">${cfg.schoolName}</div>
      <div class="pass-school-sub">Academic Clearance Pass</div>
    </div>
    <div class="pass-badge">✓ CLEARED</div>
  </div>

  <div class="pass-body">
    <div class="pass-student-box">
      <div class="pass-avatar">${initials}</div>
      <div>
        <div class="pass-name">${stu.firstName} ${stu.lastName}</div>
        <div class="pass-reg">Reg No: ${stu.regNo}</div>
      </div>
    </div>

    <div class="pass-info-grid">
      <div class="pass-info-item">
        <div class="pass-info-label">Class</div>
        <div class="pass-info-value">${stu.currentClass}</div>
      </div>
      <div class="pass-info-item">
        <div class="pass-info-label">Section</div>
        <div class="pass-info-value">${sec.name}</div>
      </div>
      <div class="pass-info-item">
        <div class="pass-info-label">Session / Term</div>
        <div class="pass-info-value">${cfg.currentSession} — ${cfg.currentTerm}</div>
      </div>
      <div class="pass-info-item">
        <div class="pass-info-label">Outstanding Balance</div>
        <div class="pass-info-value" style="color:#059669">${bal && bal.totalOutstanding <= 0 ? "₦0.00 — Settled" : "₦" + fmt(bal.totalOutstanding)}</div>
      </div>
    </div>

    <div class="pass-cleared-bar">
      <div class="pass-cleared-icon">✓</div>
      <div class="pass-cleared-text">EXAMINATION CLEARANCE CERTIFICATE</div>
      <div class="pass-cleared-sub">The above learner has fulfilled all financial obligations and is officially cleared for all term assessments.</div>
    </div>
  </div>

  <div class="pass-footer">
    <span>${cfg.address}</span>
    <span>Issued: ${new Date().toLocaleDateString("en-GB")}</span>
  </div>
</div>
<script>window.onload = () => { window.print(); };<\/script>
</body>
</html>`;

    printHtmlDocument(html, `Clearance Pass - ${stu.firstName} ${stu.lastName}`);
  }

  // ── Print 5-Per-A4 Examination Clearance Passes (BursarIQ) ─────────────────
  function print5PerA4ClearancePasses(filterSection = "", filterClass = "") {
    const cfg = getCfg();
    let students = OJSchoolsDB.getStudents().filter(s => s.clearanceStatus === "Cleared");

    if (filterSection && filterSection !== "all" && filterSection !== "") {
      students = students.filter(s => {
        const sec = s.section || (getSectionByClass(s.currentClass) || { id: "primary" }).id;
        return sec === filterSection;
      });
    }

    if (filterClass && filterClass !== "All" && filterClass !== "") {
      students = students.filter(s => s.currentClass === filterClass);
    }

    if (students.length === 0) {
      return alert("No cleared students found matching the selected filter criteria.");
    }

    // Sort by class then last name
    students.sort((a, b) => (a.currentClass || "").localeCompare(b.currentClass || "") || (a.lastName || "").localeCompare(b.lastName || ""));

    // Group into pages of 5 slips per page
    const pageSize = 5;
    const pages = [];
    for (let i = 0; i < students.length; i += pageSize) {
      pages.push(students.slice(i, i + pageSize));
    }

    let pagesHtml = "";
    pages.forEach((pageStudents, pageIdx) => {
      const slipsHtml = pageStudents.map((stu) => {
        const sec = getSectionByClass(stu.currentClass) || SCHOOL_SECTIONS.primary;
        return `
          <div class="a4-pass-slip">
            <div class="a4-slip-left">
              <div class="a4-slip-logo">OJ</div>
              <div class="a4-slip-brand">
                <div class="a4-slip-title">${cfg.schoolName}</div>
                <div class="a4-slip-subtitle">EXAMINATION ADMISSION PASS</div>
                <div class="a4-slip-motto">"${cfg.motto}"</div>
              </div>
            </div>

            <div class="a4-slip-mid">
              <div class="a4-student-name">${stu.firstName} ${stu.lastName}</div>
              <div class="a4-details-grid">
                <div><span>Reg No:</span> <strong>${stu.regNo}</strong></div>
                <div><span>Class:</span> <strong>${stu.currentClass}</strong></div>
                <div><span>Section:</span> <strong>${sec.name}</strong></div>
                <div><span>Session:</span> <strong>${cfg.currentSession} (${cfg.currentTerm})</strong></div>
              </div>
              <div class="a4-status-tag">STATUS: 100% CLEARED FOR ALL EXAMINATIONS</div>
            </div>

            <div class="a4-slip-right">
              <div class="a4-passport-box">AFFIX<br>PHOTO</div>
              <div class="a4-stamp-seal">
                <div class="a4-seal-text">VERIFIED</div>
                <div class="a4-seal-sub">BURSARY CLEARED</div>
              </div>
              <div class="a4-sign-line">Bursar Sign &bull; Date</div>
            </div>
          </div>
        `;
      }).join("");

      pagesHtml += `
        <div class="a4-page ${pageIdx < pages.length - 1 ? 'page-break' : ''}">
          <div class="a4-page-header">
            <span>${cfg.schoolName} &bull; Official Examination Clearance Sheets (5 Passes Per A4)</span>
            <span>Page ${pageIdx + 1} of ${pages.length} &bull; Generated: ${new Date().toLocaleDateString("en-GB")}</span>
          </div>
          ${slipsHtml}
        </div>
      `;
    });

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>5-Per-A4 Examination Clearance Passes - ${cfg.schoolName}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800;900&family=Outfit:wght@700;800;900&display=swap');
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Plus Jakarta Sans', sans-serif; background: #e2e8f0; color: #0f172a; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .a4-page { width: 210mm; min-height: 297mm; padding: 8mm 10mm; margin: 15mm auto; background: white; box-shadow: 0 10px 30px rgba(0,0,0,0.15); }
    .a4-page-header { font-size: 8px; color: #64748b; display: flex; justify-content: space-between; padding-bottom: 4px; margin-bottom: 6px; border-bottom: 1px solid #e2e8f0; text-transform: uppercase; font-weight: 700; }
    .a4-pass-slip { height: 53mm; border: 1.5px dashed #94a3b8; border-radius: 8px; padding: 6px 10px; margin-bottom: 5mm; display: flex; align-items: center; justify-content: space-between; gap: 10px; background: #ffffff; position: relative; }
    .a4-pass-slip:last-child { margin-bottom: 0; }
    .a4-slip-left { display: flex; align-items: center; gap: 8px; width: 32%; border-right: 1px solid #e2e8f0; padding-right: 8px; }
    .a4-slip-logo { width: 38px; height: 38px; border-radius: 10px; background: #0a192f; color: #fbbf24; font-family: 'Outfit'; font-size: 16px; font-weight: 900; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
    .a4-slip-brand { overflow: hidden; }
    .a4-slip-title { font-size: 11px; font-weight: 900; font-family: 'Outfit'; color: #0a192f; line-height: 1.1; white-space: nowrap; }
    .a4-slip-subtitle { font-size: 8px; font-weight: 800; color: #059669; letter-spacing: .5px; margin-top: 2px; }
    .a4-slip-motto { font-size: 7px; color: #64748b; font-style: italic; margin-top: 2px; }
    .a4-slip-mid { flex: 1; padding: 0 8px; }
    .a4-student-name { font-size: 13px; font-weight: 800; color: #0f172a; font-family: 'Outfit'; }
    .a4-details-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 2px 8px; font-size: 9px; margin-top: 3px; color: #334155; }
    .a4-details-grid span { color: #64748b; }
    .a4-status-tag { display: inline-block; font-size: 8px; font-weight: 800; color: #047857; background: #d1fae5; border: 1px solid #a7f3d0; padding: 2px 6px; border-radius: 4px; margin-top: 4px; }
    .a4-slip-right { width: 22%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; border-left: 1px solid #e2e8f0; padding-left: 8px; }
    .a4-passport-box { width: 34px; height: 38px; border: 1px dashed #cbd5e1; background: #f8fafc; font-size: 7px; text-align: center; color: #94a3b8; display: flex; align-items: center; justify-content: center; font-weight: 700; line-height: 1.1; }
    .a4-stamp-seal { border: 1.5px solid #059669; border-radius: 4px; padding: 1px 6px; text-align: center; }
    .a4-seal-text { font-size: 8px; font-weight: 900; color: #059669; letter-spacing: 1px; }
    .a4-seal-sub { font-size: 6px; font-weight: 800; color: #065f46; }
    .a4-sign-line { font-size: 7px; color: #64748b; border-top: 1px solid #cbd5e1; width: 100%; text-align: center; margin-top: 2px; padding-top: 1px; }
    @media print {
      body { background: white; }
      .a4-page { width: 100%; height: auto; box-shadow: none; margin: 0; padding: 6mm 8mm; }
      .page-break { page-break-after: always; }
      @page { size: A4 portrait; margin: 0; }
    }
  </style>
</head>
<body>
  ${pagesHtml}
  <script>window.onload = () => { window.print(); };<\/script>
</body>
</html>`;

    printHtmlDocument(html, `5-Per-A4 Clearance Passes - ${cfg.schoolName}`);
  }

  // ── Print Individual School Fees Reminder Notice (BursarIQ) ────────────────
  function printReminderNotice(studentId) {
    const stu = OJSchoolsDB.getStudentById(studentId);
    if (!stu) return alert("Student not found.");
    const bal = OJSchoolsDB.getStudentBalance(studentId);
    if (!bal || bal.totalOutstanding <= 0) {
      return alert("This student has no outstanding balance.");
    }
    const cfg = getCfg();
    const curr = cfg.currency || "₦";
    const sec = getSectionByClass(stu.currentClass) || SCHOOL_SECTIONS.primary;

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>School Fees Reminder Notice - ${stu.firstName} ${stu.lastName}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800;900&family=Outfit:wght@700;800;900&display=swap');
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Plus Jakarta Sans', sans-serif; background: #f8fafc; color: #0f172a; padding: 30px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .notice-container { max-width: 720px; margin: 0 auto; background: white; border: 2px solid #0a192f; border-radius: 16px; padding: 32px 38px; box-shadow: 0 10px 30px rgba(0,0,0,0.08); position: relative; }
    .notice-header { border-bottom: 2px solid #0a192f; padding-bottom: 16px; margin-bottom: 20px; display: flex; align-items: center; justify-content: space-between; }
    .brand-box { display: flex; align-items: center; gap: 12px; }
    .brand-logo { width: 50px; height: 50px; border-radius: 14px; background: #0a192f; color: #fbbf24; font-family: 'Outfit'; font-size: 22px; font-weight: 900; display: flex; align-items: center; justify-content: center; }
    .brand-text h1 { font-size: 20px; font-weight: 900; font-family: 'Outfit'; color: #0a192f; }
    .brand-text p { font-size: 10px; color: #64748b; font-weight: 600; text-transform: uppercase; letter-spacing: .5px; }
    .notice-meta { text-align: right; font-size: 11px; color: #64748b; }
    .notice-badge { display: inline-block; background: #fee2e2; color: #dc2626; border: 1px solid #fecaca; font-size: 11px; font-weight: 800; padding: 4px 10px; border-radius: 6px; margin-top: 4px; text-transform: uppercase; }
    .notice-title-bar { text-align: center; margin: 20px 0; }
    .notice-title-bar h2 { font-size: 17px; font-weight: 900; color: #dc2626; font-family: 'Outfit'; letter-spacing: .5px; text-transform: uppercase; text-decoration: underline; }
    .notice-body { font-size: 13px; line-height: 1.6; color: #334155; }
    .salutation { font-weight: 700; margin-bottom: 14px; color: #0f172a; }
    .student-card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px 18px; margin: 16px 0; display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px 16px; font-size: 12px; }
    .student-card div span { color: #64748b; font-size: 11px; text-transform: uppercase; display: block; font-weight: 700; }
    .student-card div strong { color: #0f172a; font-size: 13px; }
    .bill-table { width: 100%; border-collapse: collapse; margin: 20px 0; font-size: 12px; }
    .bill-table th { background: #0a192f; color: white; padding: 10px 14px; text-align: left; font-size: 11px; text-transform: uppercase; letter-spacing: .5px; }
    .bill-table td { padding: 10px 14px; border-bottom: 1px solid #e2e8f0; }
    .bill-table tfoot td { font-weight: 900; background: #fff1f2; color: #dc2626; font-size: 13px; border-top: 2px solid #dc2626; }
    .bank-box { background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 10px; padding: 14px 18px; margin: 20px 0; }
    .bank-box h4 { font-size: 12px; font-weight: 800; color: #1e40af; margin-bottom: 6px; text-transform: uppercase; }
    .bank-box p { font-size: 12px; color: #1e3a8a; margin: 2px 0; }
    .notice-footer { margin-top: 30px; display: flex; justify-content: space-between; align-items: flex-end; padding-top: 20px; border-top: 1px solid #e2e8f0; }
    .sign-box { text-align: center; font-size: 11px; color: #64748b; }
    .sign-line { width: 180px; border-bottom: 1.5px solid #0a192f; margin-bottom: 6px; }
    .stamp-box { border: 2px dashed #059669; border-radius: 8px; padding: 8px 16px; text-align: center; color: #059669; font-weight: 800; font-size: 10px; text-transform: uppercase; }
    @media print {
      body { background: white; padding: 0; }
      .notice-container { box-shadow: none; border: 1.5px solid #0a192f; max-width: 100%; border-radius: 0; }
      @page { size: A4 portrait; margin: 12mm; }
    }
  </style>
</head>
<body>
  <div class="notice-container">
    <div class="notice-header">
      <div class="brand-box">
        <div class="brand-logo">OJ</div>
        <div class="brand-text">
          <h1>${cfg.schoolName}</h1>
          <p>${cfg.motto} &bull; ${cfg.address}</p>
        </div>
      </div>
      <div class="notice-meta">
        <div>Date: <strong>${new Date().toLocaleDateString("en-GB")}</strong></div>
        <div>Session: <strong>${cfg.currentSession}</strong></div>
        <div class="notice-badge">URGENT REMINDER</div>
      </div>
    </div>

    <div class="notice-title-bar">
      <h2>OFFICIAL NOTICE OF OUTSTANDING SCHOOL FEES</h2>
    </div>

    <div class="notice-body">
      <div class="salutation">
        Dear Parent / Guardian of <strong>${stu.firstName} ${stu.lastName}</strong>,
      </div>
      <p>
        This is a formal communication from the Bursary Department of <strong>${cfg.schoolName}</strong> to kindly remind you of the outstanding financial obligations for your child/ward for the <strong>${cfg.currentTerm} (${cfg.currentSession} Session)</strong>.
      </p>

      <div class="student-card">
        <div><span>Learner Full Name</span><strong>${stu.firstName} ${stu.lastName}</strong></div>
        <div><span>Admission / Reg. No</span><strong>${stu.regNo}</strong></div>
        <div><span>Current Class</span><strong>${stu.currentClass}</strong></div>
        <div><span>Academic Section</span><strong>${sec.name}</strong></div>
      </div>

      <table class="bill-table">
        <thead>
          <tr>
            <th>Description of Financial Obligation</th>
            <th style="text-align:right">Total Billed</th>
            <th style="text-align:right">Amount Settled</th>
            <th style="text-align:right">Outstanding Due</th>
          </tr>
        </thead>
        <tbody>
          ${bal.arrears > 0 ? `
          <tr>
            <td><strong>Previous Unpaid Arrears Brought Forward</strong></td>
            <td style="text-align:right">${curr}${fmt(bal.arrears)}</td>
            <td style="text-align:right;color:#059669">${curr}${fmt(bal.arrearsPaid)}</td>
            <td style="text-align:right;font-weight:700;color:#dc2626">${curr}${fmt(bal.arrearsRemaining)}</td>
          </tr>` : ""}
          <tr>
            <td><strong>Current Term Tuition / School Fees (${cfg.currentTerm})</strong></td>
            <td style="text-align:right">${curr}${fmt(bal.termFee)}</td>
            <td style="text-align:right;color:#059669">${curr}${fmt(bal.termFeePaid)}</td>
            <td style="text-align:right;font-weight:700;color:#dc2626">${curr}${fmt(bal.termFeeRemaining)}</td>
          </tr>
          ${bal.otherFeesPaid > 0 ? `
          <tr>
            <td>Other Incidental Levies &amp; Materials</td>
            <td style="text-align:right">${curr}${fmt(bal.otherFeesPaid)}</td>
            <td style="text-align:right;color:#059669">${curr}${fmt(bal.otherFeesPaid)}</td>
            <td style="text-align:right;color:#059669">${curr}0.00</td>
          </tr>` : ""}
        </tbody>
        <tfoot>
          <tr>
            <td colspan="3" style="text-align:right">TOTAL BALANCE DUE &amp; PAYABLE:</td>
            <td style="text-align:right">${curr}${fmt(bal.totalOutstanding)}</td>
          </tr>
        </tfoot>
      </table>

      <div class="bank-box">
        <h4><i class="fas fa-university"></i> Official School Remittance Bank Accounts:</h4>
        <p><strong>Bank:</strong> Zenith Bank Plc &nbsp;|&nbsp; <strong>Account Name:</strong> ${cfg.schoolName} Operations</p>
        <p><strong>Account Number:</strong> 1012345678 &nbsp;|&nbsp; <strong>Reference:</strong> ${stu.regNo} (${stu.lastName})</p>
      </div>

      <p style="font-size:11px;color:#64748b">
        Please ensure payment is effected promptly or evidence of transfer forwarded to the Bursary Office to secure your child's continuous examination clearance and access to learning resources.
      </p>
    </div>

    <div class="notice-footer">
      <div class="stamp-box">
        <div>BURSARY DEPARTMENT</div>
        <div style="font-size:8px;margin-top:2px">OFFICIAL DEMAND NOTICE</div>
      </div>
      <div class="sign-box">
        <div class="sign-line"></div>
        <div><strong>Chief Bursary Officer</strong></div>
        <div style="font-size:9px">${cfg.schoolName}</div>
      </div>
    </div>
  </div>
  <script>window.onload = () => { window.print(); };<\/script>
</body>
</html>`;

    printHtmlDocument(html, `Fees Reminder Notice - ${stu.firstName} ${stu.lastName}`);
  }

  // ── Print Batch School Fees Reminder Notices ──────────────────────────────
  function printBatchReminderNotices(filterClass = "") {
    const debtors = OJSchoolsDB.getDebtors();
    let target = debtors.filter(d => d.balance && d.balance.totalOutstanding > 0);
    if (filterClass && filterClass !== "All" && filterClass !== "") {
      target = target.filter(d => d.student.currentClass === filterClass);
    }

    if (target.length === 0) {
      return alert("No debtors found matching the selected class filter.");
    }

    const cfg = getCfg();
    const curr = cfg.currency || "₦";

    const noticesHtml = target.map((d, i) => {
      const stu = d.student;
      const bal = d.balance;
      const sec = getSectionByClass(stu.currentClass) || SCHOOL_SECTIONS.primary;

      return `
        <div class="notice-container ${i < target.length - 1 ? 'page-break' : ''}">
          <div class="notice-header">
            <div class="brand-box">
              <div class="brand-logo">OJ</div>
              <div class="brand-text">
                <h1>${cfg.schoolName}</h1>
                <p>${cfg.motto} &bull; ${cfg.address}</p>
              </div>
            </div>
            <div class="notice-meta">
              <div>Date: <strong>${new Date().toLocaleDateString("en-GB")}</strong></div>
              <div>Session: <strong>${cfg.currentSession}</strong></div>
              <div class="notice-badge">URGENT REMINDER</div>
            </div>
          </div>

          <div class="notice-title-bar">
            <h2>OFFICIAL NOTICE OF OUTSTANDING SCHOOL FEES</h2>
          </div>

          <div class="notice-body">
            <div class="salutation">
              Dear Parent / Guardian of <strong>${stu.firstName} ${stu.lastName}</strong>,
            </div>
            <p>
              This is a formal communication from the Bursary Department of <strong>${cfg.schoolName}</strong> to kindly remind you of the outstanding financial obligations for your child/ward for the <strong>${cfg.currentTerm} (${cfg.currentSession} Session)</strong>.
            </p>

            <div class="student-card">
              <div><span>Learner Full Name</span><strong>${stu.firstName} ${stu.lastName}</strong></div>
              <div><span>Admission / Reg. No</span><strong>${stu.regNo}</strong></div>
              <div><span>Current Class</span><strong>${stu.currentClass}</strong></div>
              <div><span>Academic Section</span><strong>${sec.name}</strong></div>
            </div>

            <table class="bill-table">
              <thead>
                <tr>
                  <th>Description of Financial Obligation</th>
                  <th style="text-align:right">Total Billed</th>
                  <th style="text-align:right">Amount Settled</th>
                  <th style="text-align:right">Outstanding Due</th>
                </tr>
              </thead>
              <tbody>
                ${bal.arrears > 0 ? `
                <tr>
                  <td><strong>Previous Unpaid Arrears Brought Forward</strong></td>
                  <td style="text-align:right">${curr}${fmt(bal.arrears)}</td>
                  <td style="text-align:right;color:#059669">${curr}${fmt(bal.arrearsPaid)}</td>
                  <td style="text-align:right;font-weight:700;color:#dc2626">${curr}${fmt(bal.arrearsRemaining)}</td>
                </tr>` : ""}
                <tr>
                  <td><strong>Current Term Tuition / School Fees (${cfg.currentTerm})</strong></td>
                  <td style="text-align:right">${curr}${fmt(bal.termFee)}</td>
                  <td style="text-align:right;color:#059669">${curr}${fmt(bal.termFeePaid)}</td>
                  <td style="text-align:right;font-weight:700;color:#dc2626">${curr}${fmt(bal.termFeeRemaining)}</td>
                </tr>
              </tbody>
              <tfoot>
                <tr>
                  <td colspan="3" style="text-align:right">TOTAL BALANCE DUE &amp; PAYABLE:</td>
                  <td style="text-align:right">${curr}${fmt(bal.totalOutstanding)}</td>
                </tr>
              </tfoot>
            </table>

            <div class="bank-box">
              <h4>Official School Remittance Bank Accounts:</h4>
              <p><strong>Bank:</strong> Zenith Bank Plc &nbsp;|&nbsp; <strong>Account Name:</strong> ${cfg.schoolName} Operations</p>
              <p><strong>Account Number:</strong> 1012345678 &nbsp;|&nbsp; <strong>Reference:</strong> ${stu.regNo} (${stu.lastName})</p>
            </div>
          </div>

          <div class="notice-footer">
            <div class="stamp-box">
              <div>BURSARY DEPARTMENT</div>
              <div style="font-size:8px;margin-top:2px">OFFICIAL DEMAND NOTICE</div>
            </div>
            <div class="sign-box">
              <div class="sign-line"></div>
              <div><strong>Chief Bursary Officer</strong></div>
              <div style="font-size:9px">${cfg.schoolName}</div>
            </div>
          </div>
        </div>
      `;
    }).join("");

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Batch Fees Reminder Notices - ${cfg.schoolName}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800;900&family=Outfit:wght@700;800;900&display=swap');
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Plus Jakarta Sans', sans-serif; background: #e2e8f0; color: #0f172a; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .notice-container { width: 210mm; min-height: 297mm; margin: 15mm auto; background: white; border: 2px solid #0a192f; border-radius: 12px; padding: 18mm 20mm; box-shadow: 0 10px 30px rgba(0,0,0,0.15); }
    .notice-header { border-bottom: 2px solid #0a192f; padding-bottom: 14px; margin-bottom: 18px; display: flex; align-items: center; justify-content: space-between; }
    .brand-box { display: flex; align-items: center; gap: 10px; }
    .brand-logo { width: 44px; height: 44px; border-radius: 12px; background: #0a192f; color: #fbbf24; font-family: 'Outfit'; font-size: 18px; font-weight: 900; display: flex; align-items: center; justify-content: center; }
    .brand-text h1 { font-size: 18px; font-weight: 900; font-family: 'Outfit'; color: #0a192f; }
    .brand-text p { font-size: 9px; color: #64748b; font-weight: 600; text-transform: uppercase; }
    .notice-meta { text-align: right; font-size: 10px; color: #64748b; }
    .notice-badge { display: inline-block; background: #fee2e2; color: #dc2626; border: 1px solid #fecaca; font-size: 9px; font-weight: 800; padding: 3px 8px; border-radius: 4px; margin-top: 2px; text-transform: uppercase; }
    .notice-title-bar { text-align: center; margin: 14px 0; }
    .notice-title-bar h2 { font-size: 15px; font-weight: 900; color: #dc2626; font-family: 'Outfit'; letter-spacing: .5px; text-transform: uppercase; text-decoration: underline; }
    .notice-body { font-size: 11.5px; line-height: 1.5; color: #334155; }
    .salutation { font-weight: 700; margin-bottom: 10px; color: #0f172a; }
    .student-card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px 14px; margin: 12px 0; display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px 14px; font-size: 11px; }
    .student-card div span { color: #64748b; font-size: 9px; text-transform: uppercase; display: block; font-weight: 700; }
    .student-card div strong { color: #0f172a; font-size: 12px; }
    .bill-table { width: 100%; border-collapse: collapse; margin: 14px 0; font-size: 11px; }
    .bill-table th { background: #0a192f; color: white; padding: 8px 12px; text-align: left; font-size: 10px; text-transform: uppercase; }
    .bill-table td { padding: 8px 12px; border-bottom: 1px solid #e2e8f0; }
    .bill-table tfoot td { font-weight: 900; background: #fff1f2; color: #dc2626; font-size: 11.5px; border-top: 2px solid #dc2626; }
    .bank-box { background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 8px; padding: 10px 14px; margin: 14px 0; }
    .bank-box h4 { font-size: 11px; font-weight: 800; color: #1e40af; margin-bottom: 4px; text-transform: uppercase; }
    .bank-box p { font-size: 11px; color: #1e3a8a; margin: 2px 0; }
    .notice-footer { margin-top: 24px; display: flex; justify-content: space-between; align-items: flex-end; padding-top: 16px; border-top: 1px solid #e2e8f0; }
    .sign-box { text-align: center; font-size: 10px; color: #64748b; }
    .sign-line { width: 150px; border-bottom: 1.5px solid #0a192f; margin-bottom: 4px; }
    .stamp-box { border: 2px dashed #059669; border-radius: 6px; padding: 6px 12px; text-align: center; color: #059669; font-weight: 800; font-size: 9px; }
    @media print {
      body { background: white; padding: 0; }
      .notice-container { box-shadow: none; border: 1.5px solid #0a192f; width: 100%; height: auto; margin: 0; padding: 14mm 16mm; border-radius: 0; }
      .page-break { page-break-after: always; }
      @page { size: A4 portrait; margin: 0; }
    }
  </style>
</head>
<body>
  ${noticesHtml}
  <script>window.onload = () => { window.print(); };<\/script>
</body>
</html>`;

    printHtmlDocument(html, `Batch Reminder Notices - ${cfg.schoolName}`);
  }

  // ── Print Debtors Report ─────────────────────────────────────────────────────
  function printDebtorsReport(filterSection = "all") {
    const cfg     = getCfg();
    const debtors = OJSchoolsDB.getDebtors(filterSection);
    const summary = OJSchoolsDB.getFinancialSummary(filterSection);
    const curr    = cfg.currency || "\u20a6";

    const rows = debtors.map((d, i) => `
      <tr>
        <td>${i + 1}</td>
        <td><strong>${d.student.firstName} ${d.student.lastName}</strong></td>
        <td>${d.student.regNo}</td>
        <td>${d.student.currentClass}</td>
        <td>${d.student.parentPhone || "—"}</td>
        <td style="text-align:right">${curr}${fmt(d.balance.termFee)}</td>
        <td style="text-align:right;color:#b45309">${curr}${fmt(d.balance.arrearsRemaining)}</td>
        <td style="text-align:right;color:#059669">${curr}${fmt(d.balance.totalPaid)}</td>
        <td style="text-align:right;font-weight:800;color:#dc2626">${curr}${fmt(d.balance.totalOutstanding)}</td>
      </tr>
    `).join("");

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>OJ Schools — Debtors Schedule</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap');
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Plus Jakarta Sans', sans-serif; padding: 24px; color: #0f172a; }
    .header { border-bottom: 2px solid #0a192f; padding-bottom: 14px; margin-bottom: 16px; display: flex; justify-content: space-between; align-items: flex-end; }
    .title { font-size: 20px; font-weight: 800; color: #0a192f; }
    .subtitle { font-size: 11px; color: #64748b; margin-top: 3px; }
    .summary-bar { display: flex; gap: 16px; background: #fff1f2; border: 1px solid #fecdd3; border-radius: 10px; padding: 12px 18px; margin-bottom: 18px; }
    .sum-item { flex: 1; }
    .sum-label { font-size: 10px; text-transform: uppercase; color: #9f1239; font-weight: 700; }
    .sum-val   { font-size: 16px; font-weight: 800; color: #e11d48; margin-top: 2px; }
    table { width: 100%; border-collapse: collapse; font-size: 11px; }
    th { background: #0a192f; color: white; padding: 8px 10px; text-align: left; font-size: 10px; text-transform: uppercase; }
    td { padding: 8px 10px; border-bottom: 1px solid #e2e8f0; }
    tr:nth-child(even) td { background: #f8fafc; }
    .footer { margin-top: 24px; font-size: 10px; color: #94a3b8; text-align: center; border-top: 1px solid #e2e8f0; padding-top: 10px; }
    @media print {
      body { padding: 0; }
      @page { size: A4 landscape; margin: 8mm; }
    }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="title">${cfg.schoolName} — Outstanding Debtors Schedule</div>
      <div class="subtitle">Session: ${cfg.currentSession} &bull; Term: ${cfg.currentTerm} &bull; Filter: ${filterSection.toUpperCase()}</div>
    </div>
    <div style="text-align:right;font-size:11px;color:#64748b">
      Date: ${new Date().toLocaleDateString("en-GB")}
    </div>
  </div>

  <div class="summary-bar">
    <div class="sum-item">
      <div class="sum-label">Total Debtors</div>
      <div class="sum-val">${debtors.length} Learners</div>
    </div>
    <div class="sum-item">
      <div class="sum-label">Total Unrecovered Arrears</div>
      <div class="sum-val">${curr}${fmt(summary.totalOutstandingArrears)}</div>
    </div>
    <div class="sum-item">
      <div class="sum-label">Total Unpaid Term Fees</div>
      <div class="sum-val">${curr}${fmt(summary.totalUnpaidTermFees)}</div>
    </div>
    <div class="sum-item">
      <div class="sum-label">Grand Total Outstanding</div>
      <div class="sum-val">${curr}${fmt(summary.totalOutstandingDebt)}</div>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th>#</th>
        <th>Learner Name</th>
        <th>Reg No.</th>
        <th>Class</th>
        <th>Parent Phone</th>
        <th style="text-align:right">Term Fee</th>
        <th style="text-align:right">Arrears</th>
        <th style="text-align:right">Paid</th>
        <th style="text-align:right">Outstanding Balance</th>
      </tr>
    </thead>
    <tbody>
      ${rows || '<tr><td colspan="9" style="text-align:center;padding:20px;color:#059669;font-weight:700">✓ No outstanding debtors found!</td></tr>'}
    </tbody>
  </table>

  <div class="footer">
    ${cfg.schoolName} &bull; ${cfg.address} &bull; ${cfg.phone} &bull; Generated on ${new Date().toLocaleString("en-GB")}
  </div>
  <script>window.onload = () => { window.print(); };<\/script>
</body>
</html>`;

    printHtmlDocument(html, "Debtors Report");
  }

  // ── CSV Export: Debtors ──────────────────────────────────────────────────────
  function exportDebtorsCSV(filterSection = "all") {
    const debtors = OJSchoolsDB.getDebtors(filterSection);
    if (!debtors.length) return alert("No debtors found.");

    const headers = [
      "Reg No", "First Name", "Last Name", "Class", "Section",
      "Term Fee", "Arrears Remaining", "Total Paid", "Total Outstanding",
      "Parent Name", "Parent Phone"
    ];

    const rows = debtors.map(d => {
      const s = d.student;
      const b = d.balance;
      const sec = getSectionByClass(s.currentClass);
      return [
        s.regNo, s.firstName, s.lastName, s.currentClass, sec ? sec.name : "—",
        b.termFee, b.arrearsRemaining, b.totalPaid, b.totalOutstanding,
        s.parentName, s.parentPhone
      ].map(v => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",");
    });

    downloadCSV([headers.join(","), ...rows].join("\n"), "OJ_Schools_Debtors_" + new Date().toISOString().split("T")[0] + ".csv");
  }

  // ── CSV Export: Learners ──────────────────────────────────────────────────────
  function exportLearnersCSV() {
    const students = OJSchoolsDB.getStudents();
    if (!students.length) return alert("No learners to export.");

    const headers = ["Reg No","First Name","Last Name","Gender","Class","Section","Status","Term Fee","Opening Arrears","Total Paid","Outstanding","Parent/Guardian","Phone","Email","Enrolled Date"];
    const rows    = students.map(s => {
      const bal = OJSchoolsDB.getStudentBalance(s.id);
      const sec = getSectionByClass(s.currentClass);
      return [
        s.regNo, s.firstName, s.lastName, s.gender, s.currentClass,
        sec ? sec.name : "—",
        s.status || "Active",
        bal ? bal.termFee : 0,
        bal ? bal.openingArrears : 0,
        bal ? bal.totalPaid : 0,
        bal ? bal.totalOutstanding : 0,
        s.parentName, s.parentPhone, s.parentEmail, s.enrolledDate
      ].map(v => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",");
    });

    downloadCSV([headers.join(","), ...rows].join("\n"), "OJ_Schools_Learners_" + new Date().toISOString().split("T")[0] + ".csv");
  }

  // ── CSV Export: Payments ──────────────────────────────────────────────────────
  function exportPaymentsCSV() {
    let payments = OJSchoolsDB.getPayments();
    if (!payments.length) return alert("No payment records to export.");

    const headers = ["Receipt No","Student Name","Reg No","Class","Section","Date","Amount","Arrears Deducted","Term Fee Paid","Other Fees","Payment Method","Recorded By","Notes"];
    const rows    = payments.map(p => [
      p.receiptNumber, p.studentName, p.studentRegNo, p.studentClass, p.section,
      p.date, p.amount, p.arrearsDeducted || 0, p.termFeePaid || 0, p.otherFeesPaid || 0,
      p.method, p.recordedBy, p.notes
    ].map(v => `"${String(v ?? "").replace(/"/g, '""')}"`).join(","));

    downloadCSV([headers.join(","), ...rows].join("\n"), "OJ_Schools_Payments_" + new Date().toISOString().split("T")[0] + ".csv");
  }

  // ── CSV Export: Expenses ──────────────────────────────────────────────────────
  function exportExpensesCSV() {
    const expenses = OJSchoolsDB.getExpenses();
    if (!expenses.length) return alert("No expenses to export.");

    const headers = ["Expense ID","Date","Title","Account","Period","Amount","Payment Method","Notes"];
    const rows    = expenses.map(e => [
      e.id, e.date, e.title, e.account, e.period, e.amount, e.method, e.notes
    ].map(v => `"${String(v ?? "").replace(/"/g, '""')}"`).join(","));

    downloadCSV([headers.join(","), ...rows].join("\n"), "OJ_Schools_Expenses_" + new Date().toISOString().split("T")[0] + ".csv");
  }

  // ── Print P&L Financial Statement ────────────────────────────────────────────
  function printPLStatement() {
    const cfg       = getCfg();
    const summary   = OJSchoolsDB.getFinancialSummary();
    const breakdown = OJSchoolsDB.getSectionBreakdown();
    const curr      = cfg.currency || "\u20a6";

    const sectionColors = {
      primary:  "#059669",
      junior:   "#2563eb",
      senior:   "#7c3aed",
      tutorial: "#ea580c"
    };

    const sectionRows = Object.entries(breakdown.sections).map(([secId, d]) => {
      const net = d.totalRevenue - d.totalExpenses;
      const col = sectionColors[secId] || "#0a192f";
      return `
        <tr>
          <td><span style="display:inline-block;width:10px;height:10px;background:${col};border-radius:50%;margin-right:6px"></span><strong>${d.name}</strong></td>
          <td style="text-align:right">${d.totalStudents}</td>
          <td style="text-align:right;color:#059669">${curr}${fmt(d.totalRevenue)}</td>
          <td style="text-align:right;color:#dc2626">${curr}${fmt(d.totalExpenses)}</td>
          <td style="text-align:right;font-weight:700;color:${net >= 0 ? "#059669" : "#dc2626"}">${curr}${fmt(net)}</td>
          <td style="text-align:right">${d.totalDebtorsCount}</td>
          <td style="text-align:right;color:#b45309">${curr}${fmt(d.totalOutstandingDebt)}</td>
        </tr>
      `;
    }).join("");

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>P&L Statement - ${cfg.schoolName}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap');
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Plus Jakarta Sans', sans-serif; padding: 28px; color: #0f172a; }
    .header { border-bottom: 2px solid #0a192f; padding-bottom: 14px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: flex-end; }
    .title { font-size: 22px; font-weight: 800; color: #0a192f; }
    .subtitle { font-size: 11px; color: #64748b; margin-top: 3px; }
    .cards-row { display: flex; gap: 14px; margin-bottom: 22px; }
    .card { flex: 1; border-radius: 12px; padding: 14px 18px; border: 1px solid #e2e8f0; text-align: center; background: #f8fafc; }
    .card-label { font-size: 10px; text-transform: uppercase; color: #64748b; font-weight: 700; margin-bottom: 4px; }
    .card-val { font-size: 20px; font-weight: 900; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 14px; }
    th { background: #0a192f; color: white; padding: 10px 12px; text-align: left; font-size: 10px; text-transform: uppercase; }
    td { padding: 10px 12px; border-bottom: 1px solid #e2e8f0; }
    tfoot td { font-weight: 800; background: #f1f5f9; border-top: 2px solid #0a192f; }
    .footer { margin-top: 28px; font-size: 10px; color: #94a3b8; text-align: center; border-top: 1px solid #e2e8f0; padding-top: 12px; }
    @media print {
      body { padding: 0; }
      @page { size: A4 landscape; margin: 8mm; }
    }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="title">${cfg.schoolName} — Profit & Loss Statement</div>
      <div class="subtitle">Academic Session: ${cfg.currentSession} &bull; Term: ${cfg.currentTerm}</div>
    </div>
    <div style="text-align:right;font-size:11px;color:#64748b">
      Generated: ${new Date().toLocaleDateString("en-GB")}
    </div>
  </div>

  <div class="cards-row">
    <div class="card" style="border-top:3px solid #059669">
      <div class="card-label">Total Revenue</div>
      <div class="card-val" style="color:#059669">${curr}${fmt(summary.totalRevenue)}</div>
    </div>
    <div class="card" style="border-top:3px solid #dc2626">
      <div class="card-label">Total Expenses</div>
      <div class="card-val" style="color:#dc2626">${curr}${fmt(summary.totalExpenses)}</div>
    </div>
    <div class="card" style="border-top:3px solid #2563eb">
      <div class="card-label">Net Profit / Loss</div>
      <div class="card-val" style="color:${summary.netProfit >= 0 ? "#059669" : "#dc2626"}">${curr}${fmt(summary.netProfit)}</div>
    </div>
    <div class="card" style="border-top:3px solid #d97706">
      <div class="card-label">Debtors Outstanding</div>
      <div class="card-val" style="color:#d97706">${curr}${fmt(summary.totalOutstandingDebt)}</div>
    </div>
  </div>

  <h4 style="font-size:14px;font-weight:800;margin-top:16px;margin-bottom:8px">Sectional Ledger Breakdown</h4>
  <table>
    <thead>
      <tr>
        <th>Section</th>
        <th style="text-align:right">Students</th>
        <th style="text-align:right">Revenue</th>
        <th style="text-align:right">Expenses</th>
        <th style="text-align:right">Net P&L</th>
        <th style="text-align:right">Debtors</th>
        <th style="text-align:right">Debt Outstanding</th>
      </tr>
    </thead>
    <tbody>
      ${sectionRows}
    </tbody>
    <tfoot>
      <tr>
        <td>TOTALS</td>
        <td style="text-align:right">${summary.totalStudents}</td>
        <td style="text-align:right;color:#059669">${curr}${fmt(summary.totalRevenue)}</td>
        <td style="text-align:right;color:#dc2626">${curr}${fmt(summary.totalExpenses)}</td>
        <td style="text-align:right;color:${summary.netProfit >= 0 ? "#059669" : "#dc2626"}">${curr}${fmt(summary.netProfit)}</td>
        <td style="text-align:right">${summary.totalDebtorsCount}</td>
        <td style="text-align:right;color:#b45309">${curr}${fmt(summary.totalOutstandingDebt)}</td>
      </tr>
    </tfoot>
  </table>

  <div class="footer">
    ${cfg.schoolName} &bull; ${cfg.address} &bull; ${cfg.phone}<br>
    Generated on ${new Date().toLocaleString("en-GB")} &bull; OJ Schools Bursary Ledger
  </div>
  <script>window.onload = () => { window.print(); };<\/script>
</body>
</html>`;

    printHtmlDocument(html, "P&L Statement");
  }

  // ── Helper ───────────────────────────────────────────────────────────────────
  function downloadCSV(content, filename) {
    const BOM  = "\uFEFF";
    const blob = new Blob([BOM + content], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href  = URL.createObjectURL(blob);
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  }

  function printSalaryReport(filter = {}) {
    const db = OJSchoolsDB.get();
    const targetYear = filter.year && filter.year !== "All" ? Number(filter.year) : (new Date().getFullYear());
    const targetSection = filter.section || "All";

    const allStaff = OJSchoolsDB.getStaff(targetSection !== "All" ? { section: targetSection } : {});
    const allSalaries = OJSchoolsDB.getSalaryPayments({ year: targetYear, section: targetSection !== "All" ? targetSection : "All" });

    const SECTION_LABELS = {
      primary: "Primary School (Deducted from Primary Revenue)",
      junior: "Junior College (Deducted from Junior Revenue)",
      senior: "Senior College (Deducted from Senior Revenue)",
      general: "General / Central Admin (Central Overhead)"
    };

    const SECTION_SHORT = {
      primary: "Primary School",
      junior: "Junior College",
      senior: "Senior College",
      general: "General / Admin"
    };

    const SECTION_COLORS = {
      primary: "#dcfce7",
      junior: "#e0f2fe",
      senior: "#f3e8ff",
      general: "#fef3c7"
    };

    const SECTION_TEXT_COLORS = {
      primary: "#14532d",
      junior: "#0c4a6e",
      senior: "#581c87",
      general: "#78350f"
    };

    // Combine staff from DB + any staff found in salary payments
    const staffMap = new Map();
    allStaff.forEach(s => {
      staffMap.set(s.id || s.name, {
        id: s.id,
        name: s.name,
        section: s.section || "general",
        role: s.role || "Staff Member",
        baseSalary: Number(s.baseSalary) || 0,
        bank: s.bank || "",
        accountNo: s.accountNo || "",
        months: Array(13).fill(0) // 1-indexed (1 to 12)
      });
    });

    allSalaries.forEach(p => {
      const key = p.staffId || p.staffName;
      if (!staffMap.has(key)) {
        staffMap.set(key, {
          id: p.staffId || key,
          name: p.staffName,
          section: p.section || "general",
          role: p.role || "Staff Member",
          baseSalary: 0,
          bank: "",
          accountNo: "",
          months: Array(13).fill(0)
        });
      }
      const entry = staffMap.get(key);
      const m = Number(p.month);
      if (m >= 1 && m <= 12) {
        entry.months[m] += Number(p.amount) || 0;
      }
    });

    const staffList = Array.from(staffMap.values());
    const sectionsToRender = targetSection === "All" ? ["primary", "junior", "senior", "general"] : [targetSection];

    // Calculate section totals & grand totals
    const MONTH_NAMES_SHORT = ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const grandMonthTotals = Array(13).fill(0);
    let grandAnnualTotal = 0;

    const sectionSummaries = {};
    sectionsToRender.forEach(sec => {
      sectionSummaries[sec] = {
        total: 0,
        monthTotals: Array(13).fill(0),
        count: 0
      };
    });

    // Build Excel Table Rows
    let tableHtml = "";
    let globalIndex = 0;

    sectionsToRender.forEach(secKey => {
      const secStaff = staffList.filter(s => s.section === secKey).sort((a, b) => a.name.localeCompare(b.name));
      const summary = sectionSummaries[secKey];

      // Section Header Row
      tableHtml += `
        <tr class="sec-header">
          <td colspan="16">
            <span style="font-weight:900;letter-spacing:0.8px">&bull; ${SECTION_LABELS[secKey] || secKey.toUpperCase()}</span>
            <span style="font-weight:500;font-size:9px;opacity:0.9;margin-left:12px">(${secStaff.length} staff enrolled)</span>
          </td>
        </tr>
      `;

      if (secStaff.length === 0) {
        tableHtml += `
          <tr>
            <td colspan="16" style="text-align:center;padding:10px;color:#94a3b8;font-style:italic">
              No staff members recorded under ${SECTION_SHORT[secKey] || secKey}.
            </td>
          </tr>
        `;
      } else {
        secStaff.forEach(stf => {
          globalIndex++;
          summary.count++;
          let staffRowTotal = 0;

          let monthCells = "";
          for (let m = 1; m <= 12; m++) {
            const amt = stf.months[m];
            staffRowTotal += amt;
            summary.monthTotals[m] += amt;
            grandMonthTotals[m] += amt;

            if (amt > 0) {
              monthCells += `<td class="col-num paid-cell">&#8358;${amt.toLocaleString("en-NG", { maximumFractionDigits: 0 })}</td>`;
            } else {
              monthCells += `<td class="col-num empty-month">&mdash;</td>`;
            }
          }

          summary.total += staffRowTotal;
          grandAnnualTotal += staffRowTotal;

          tableHtml += `
            <tr>
              <td class="col-sn">${globalIndex}</td>
              <td class="col-name" title="${stf.name}">${stf.name}</td>
              <td class="col-role" title="${stf.role}">${stf.role || "&mdash;"}</td>
              ${monthCells}
              <td class="col-num col-total">&#8358;${staffRowTotal.toLocaleString("en-NG", { maximumFractionDigits: 0 })}</td>
            </tr>
          `;
        });
      }

      // Section Subtotal Row
      let subtotalCells = "";
      for (let m = 1; m <= 12; m++) {
        const sAmt = summary.monthTotals[m];
        subtotalCells += `<td class="col-num" style="font-weight:800">${sAmt > 0 ? '&#8358;' + sAmt.toLocaleString("en-NG", { maximumFractionDigits: 0 }) : '&mdash;'}</td>`;
      }

      tableHtml += `
        <tr class="sec-subtotal subtotal-${secKey}">
          <td colspan="3" style="text-align:right;padding-right:10px;text-transform:uppercase;letter-spacing:0.5px">
            ${SECTION_SHORT[secKey] || secKey} Subtotal (Deducted):
          </td>
          ${subtotalCells}
          <td class="col-num" style="font-weight:900;font-size:10px;text-decoration:underline">
            &#8358;${summary.total.toLocaleString("en-NG", { maximumFractionDigits: 0 })}
          </td>
        </tr>
      `;
    });

    // Grand Total Row (across all sections)
    let grandCells = "";
    for (let m = 1; m <= 12; m++) {
      const gAmt = grandMonthTotals[m];
      grandCells += `<td class="col-num amount-cell" style="font-weight:900">${gAmt > 0 ? '&#8358;' + gAmt.toLocaleString("en-NG", { maximumFractionDigits: 0 }) : '&mdash;'}</td>`;
    }

    tableHtml += `
      <tr class="grand-total">
        <td colspan="3" style="text-align:right;padding-right:12px;font-weight:900;letter-spacing:0.8px;font-size:10.5px">
          GRAND TOTAL PAYROLL (ALL SECTIONS):
        </td>
        ${grandCells}
        <td class="col-num amount-cell" style="font-size:11.5px;font-weight:900;text-decoration:underline double">
          &#8358;${grandAnnualTotal.toLocaleString("en-NG", { maximumFractionDigits: 0 })}
        </td>
      </tr>
    `;

    // High-level KPI Card calculations
    const primaryTotal = (sectionSummaries.primary?.total) || 0;
    const juniorTotal  = (sectionSummaries.junior?.total) || 0;
    const seniorTotal  = (sectionSummaries.senior?.total) || 0;
    const generalTotal = (sectionSummaries.general?.total) || 0;

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>OJ Schools College - Annual Staff Salary &amp; Payroll Schedule (${targetYear})</title>
  <style>
    @page {
      size: A4 landscape;
      margin: 8mm 7mm 8mm 7mm;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif;
      font-size: 9.5px;
      color: #0f172a;
      background: #ffffff;
      padding: 0;
      line-height: 1.25;
    }
    .excel-container {
      width: 100%;
      margin: 0 auto;
    }
    /* Ribbon Banner */
    .excel-ribbon {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2.5px solid #107c41;
      padding-bottom: 8px;
      margin-bottom: 8px;
    }
    .excel-title h1 {
      font-size: 17px;
      font-weight: 900;
      color: #107c41;
      letter-spacing: 0.5px;
      text-transform: uppercase;
    }
    .excel-title p {
      font-size: 11px;
      color: #1e293b;
      font-weight: 700;
      margin-top: 2px;
    }
    .excel-title .sub-note {
      font-size: 9.5px;
      color: #0369a1;
      font-weight: 600;
      margin-top: 2px;
    }
    .excel-meta {
      text-align: right;
      font-size: 9px;
      color: #475569;
      line-height: 1.35;
    }
    /* KPI Ribbon */
    .kpi-row {
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      gap: 8px;
      margin-bottom: 10px;
    }
    .kpi-card {
      border: 1px solid #cbd5e1;
      border-radius: 4px;
      padding: 5px 8px;
      background: #f8fafc;
    }
    .kpi-card.kpi-highlight {
      background: #ecfdf5;
      border-color: #107c41;
      border-width: 1.5px;
    }
    .kpi-label {
      font-size: 8px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.3px;
      color: #64748b;
    }
    .kpi-value {
      font-size: 12.5px;
      font-weight: 900;
      color: #0f172a;
      margin-top: 1px;
    }
    .kpi-sub {
      font-size: 8px;
      color: #059669;
      margin-top: 1px;
      font-weight: 600;
    }
    /* Spreadsheet Grid */
    table.excel-table {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
      font-size: 9px;
    }
    table.excel-table th, table.excel-table td {
      border: 1px solid #94a3b8;
      padding: 3.5px 4px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    table.excel-table th {
      background: #107c41;
      color: #ffffff;
      font-weight: 800;
      text-align: center;
      font-size: 8.5px;
      text-transform: uppercase;
      letter-spacing: 0.3px;
    }
    table.excel-table th.col-left { text-align: left; }
    table.excel-table th.col-num { text-align: right; }

    /* Section Header Rows */
    tr.sec-header td {
      background: #1e293b;
      color: #f8fafc;
      font-weight: 800;
      font-size: 9.5px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      padding: 4.5px 6px;
    }
    /* Subtotal Rows */
    tr.sec-subtotal td {
      font-weight: 800;
      font-size: 9px;
      border-top: 1.5px solid #475569;
      border-bottom: 1.5px solid #475569;
    }
    tr.subtotal-primary td { background: #dcfce7; color: #14532d; }
    tr.subtotal-junior td  { background: #e0f2fe; color: #0c4a6e; }
    tr.subtotal-senior td  { background: #f3e8ff; color: #581c87; }
    tr.subtotal-general td { background: #fef3c7; color: #78350f; }

    /* Grand Total */
    tr.grand-total td {
      background: #0f172a;
      color: #f8fafc;
      font-weight: 900;
      font-size: 10px;
      border-top: 2px solid #000000;
      border-bottom: 3px double #000000;
      padding: 5px 4px;
    }
    tr.grand-total td.amount-cell {
      color: #86efac;
      text-align: right;
    }

    /* Column Widths & Alignments */
    td.col-sn { text-align: center; width: 26px; }
    td.col-name { font-weight: 600; width: 135px; }
    td.col-role { color: #475569; width: 105px; font-size: 8.5px; }
    td.col-num { text-align: right; font-variant-numeric: tabular-nums; }
    td.col-total { text-align: right; font-weight: 800; width: 70px; background-color: #f0fdf4; font-variant-numeric: tabular-nums; }
    
    tr:nth-child(even) td.col-num, 
    tr:nth-child(even) td.col-name, 
    tr:nth-child(even) td.col-role, 
    tr:nth-child(even) td.col-sn {
      background-color: #f8fafc;
    }
    td.paid-cell {
      font-weight: 600;
      color: #0f172a;
    }
    td.empty-month {
      color: #cbd5e1;
      text-align: center;
    }

    /* Footer & Print Controls */
    .excel-footer {
      margin-top: 8px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      font-size: 8.5px;
      color: #64748b;
      border-top: 1px solid #cbd5e1;
      padding-top: 5px;
    }
    .print-controls {
      position: fixed;
      top: 12px;
      right: 12px;
      z-index: 9999;
      display: flex;
      gap: 8px;
    }
    .print-btn {
      background: #107c41;
      color: #ffffff;
      border: none;
      padding: 8px 16px;
      border-radius: 6px;
      font-weight: 700;
      font-size: 12px;
      cursor: pointer;
      box-shadow: 0 4px 12px rgba(0,0,0,0.25);
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .print-btn:hover {
      background: #0d6535;
    }
    @media print {
      .no-print { display: none !important; }
      body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    }
  </style>
</head>
<body>
  <div class="print-controls no-print">
    <button class="print-btn" onclick="window.print()">
      🖨 Print / Save as PDF (Landscape)
    </button>
  </div>

  <div class="excel-container">
    <!-- Ribbon Header -->
    <div class="excel-ribbon">
      <div class="excel-title">
        <h1>OJ SCHOOLS &mdash; BURSARY DEPARTMENT</h1>
        <p>STAFF SALARY &amp; PAYROLL SCHEDULE &mdash; ANNUAL DISBURSEMENT LEDGER (${targetYear})</p>
        <div class="sub-note">
          &bull; Accounting Rule: Section staff salaries are directly deducted from section revenue (Primary, Junior, Senior, General)
        </div>
      </div>
      <div class="excel-meta">
        <b>Academic Year:</b> ${targetYear}<br>
        <b>Section Scope:</b> ${targetSection === "All" ? "All School Sections" : (SECTION_SHORT[targetSection] || targetSection)}<br>
        <b>Generated:</b> ${new Date().toLocaleDateString("en-GB", { day: '2-digit', month: 'short', year: 'numeric' })} at ${new Date().toLocaleTimeString("en-GB", { hour: '2-digit', minute: '2-digit' })}<br>
        <b>Prepared by:</b> ${sessionStorage.getItem("oj_admin_username") || "Super Admin"} (Bursar)
      </div>
    </div>

    <!-- KPI Summary Row -->
    <div class="kpi-row">
      <div class="kpi-card">
        <div class="kpi-label">Primary School Payroll</div>
        <div class="kpi-value">&#8358;${primaryTotal.toLocaleString("en-NG", { maximumFractionDigits: 0 })}</div>
        <div class="kpi-sub">&darr; Deducted from Primary</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Junior College Payroll</div>
        <div class="kpi-value">&#8358;${juniorTotal.toLocaleString("en-NG", { maximumFractionDigits: 0 })}</div>
        <div class="kpi-sub">&darr; Deducted from Junior</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Senior College Payroll</div>
        <div class="kpi-value">&#8358;${seniorTotal.toLocaleString("en-NG", { maximumFractionDigits: 0 })}</div>
        <div class="kpi-sub">&darr; Deducted from Senior</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">General &amp; Admin Payroll</div>
        <div class="kpi-value">&#8358;${generalTotal.toLocaleString("en-NG", { maximumFractionDigits: 0 })}</div>
        <div class="kpi-sub">&darr; Central Operations</div>
      </div>
      <div class="kpi-card kpi-highlight">
        <div class="kpi-label" style="color:#065f46">OVERALL TOTAL PAYROLL</div>
        <div class="kpi-value" style="color:#107c41">&#8358;${grandAnnualTotal.toLocaleString("en-NG", { maximumFractionDigits: 0 })}</div>
        <div class="kpi-sub" style="color:#047857">&check; Reconciled Net Total</div>
      </div>
    </div>

    <!-- Excel Spreadsheet Matrix -->
    <table class="excel-table">
      <thead>
        <tr>
          <th style="width:26px">S/N</th>
          <th class="col-left" style="width:135px">Staff Member Name</th>
          <th class="col-left" style="width:105px">Role / Designation</th>
          <th>Jan</th>
          <th>Feb</th>
          <th>Mar</th>
          <th>Apr</th>
          <th>May</th>
          <th>Jun</th>
          <th>Jul</th>
          <th>Aug</th>
          <th>Sep</th>
          <th>Oct</th>
          <th>Nov</th>
          <th>Dec</th>
          <th class="col-num" style="width:70px">Total Paid</th>
        </tr>
      </thead>
      <tbody>
        ${tableHtml}
      </tbody>
    </table>

    <!-- Footer Certification -->
    <div class="excel-footer">
      <div>
        <b>Auditing &amp; Compliance:</b> All salary expenditures verified against bank transaction logs &amp; cash disbursement vouchers.<br>
        ${(getCfg().schoolName || "OJ SCHOOLS")} &bull; ${(getCfg().address || "Lagos / Ogun State, Nigeria")} &bull; Contact: ${(getCfg().phone || "08031234567")}
      </div>
      <div style="text-align:right">
        <b>Bursar Signature:</b> _________________________ &nbsp;&nbsp;&nbsp;
        <b>Director Signature:</b> _________________________
      </div>
    </div>
  </div>
</body>
</html>`;

    printHtmlDocument(html, `OJ_Schools_Salary_Report_${targetYear}`);
  }

  // ── Shared Report Utilities ─────────────────────────────────────────────────
  function getDateRange(timeframe) {
    const now = new Date();
    const today = now.toISOString().split("T")[0];
    let startDate = null, label = "All Time";
    if (timeframe === "daily") {
      startDate = today;
      label = "Today (" + now.toLocaleDateString("en-GB") + ")";
    } else if (timeframe === "weekly") {
      const d = new Date();
      d.setDate(d.getDate() - 6);
      startDate = d.toISOString().split("T")[0];
      label = "This Week (Last 7 Days)";
    } else if (timeframe === "monthly") {
      startDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
      label = now.toLocaleString("default", { month: "long", year: "numeric" });
    } else if (timeframe === "termly") {
      const cfg = getCfg();
      startDate = cfg.termStartDate || "2026-09-01";
      label = `${cfg.currentTerm || "1st Term"} ${cfg.currentSession || "2026/2027"}`;
    } else if (timeframe === "session") {
      const cfg = getCfg();
      startDate = cfg.sessionStartDate || "2026-09-01";
      label = `Full Session ${cfg.currentSession || "2026/2027"}`;
    }
    return { startDate, endDate: today, label };
  }

  function triggerDownload(csvContent, filename) {
    downloadCSV(csvContent, filename);
  }

  function _esc(str) {
    return String(str ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function amountToWords(n) {
    const val = Math.floor(Math.abs(Number(n) || 0));
    if (val === 0) return "Zero Naira Only";
    const ones = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
    const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventh".replace("th", "y"), "Eighty", "Ninety"];
    function conv(x) {
      if (x < 20) return ones[x];
      if (x < 100) return tens[Math.floor(x / 10)] + (x % 10 ? " " + ones[x % 10] : "");
      if (x < 1000) return ones[Math.floor(x / 100)] + " Hundred" + (x % 100 ? " and " + conv(x % 100) : "");
      if (x < 1000000) return conv(Math.floor(x / 1000)) + " Thousand" + (x % 1000 ? " " + conv(x % 1000) : "");
      return conv(Math.floor(x / 1000000)) + " Million" + (x % 1000000 ? " " + conv(x % 1000000) : "");
    }
    return `${conv(val)} Naira Only`;
  }

  // ── 1. Student Financial Statement ─────────────────────────────────────────
  function printStudentStatement(studentId) {
    const bal = OJSchoolsDB.getStudentBalance(studentId);
    if (!bal) return alert("Student record not found.");
    const { student: s } = bal;
    const cfg = getCfg();
    const cur = cfg.currency || "₦";
    const payments = OJSchoolsDB.getPayments({ studentId: s.id });
    const termExpected = bal.termFee ?? bal.termFeeExpected ?? Number(s.termFee || 0);
    const totalPaid = bal.totalPaid ?? bal.totalPaidAll ?? 0;
    const arrearsRem = bal.arrearsRemaining ?? bal.arrearsBalance ?? 0;

    const rows = payments.map((p, i) => `
      <tr style="${i % 2 ? "background:#f8fafc" : ""}">
        <td>${p.date || "—"}</td>
        <td style="font-family:monospace;font-weight:700">${_esc(p.receiptNumber || p.receiptNo || "—")}</td>
        <td>${_esc(p.categoryName || p.category || "School Fees")}</td>
        <td>${_esc(p.method || p.paymentMethod || "Transfer")}</td>
        <td style="font-size:11px;color:#475569">${_esc(p.notes || p.description || "—")}</td>
        <td style="text-align:right;font-weight:700;color:#059669">${cur}${fmt(p.amount)}</td>
      </tr>`).join("");

    const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Financial Statement - ${_esc(s.firstName)} ${_esc(s.lastName)}</title>
      <style>
        *{box-sizing:border-box;margin:0;padding:0}
        body{font-family:'Segoe UI',Arial,sans-serif;background:#f1f5f9;color:#0f172a;padding:18px}
        .page{max-width:850px;margin:0 auto;background:#fff;padding:28px;border-radius:12px;box-shadow:0 4px 20px rgba(0,0,0,.08)}
        .hdr{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #0a192f;padding-bottom:14px;margin-bottom:16px}
        .hdr h1{font-size:20px;color:#0a192f;font-weight:900}
        .hdr p{font-size:11.5px;color:#64748b;margin-top:2px}
        .badge{padding:6px 12px;border-radius:999px;font-size:11px;font-weight:800;text-transform:uppercase}
        .cleared{background:#dcfce7;color:#15803d}.pending{background:#fee2e2;color:#b91c1c}
        .grid{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;background:#f8fafc;border:1px solid #e2e8f0;padding:12px;border-radius:8px;margin-bottom:16px}
        .kpi-lbl{font-size:10px;text-transform:uppercase;color:#64748b;font-weight:700}
        .kpi-val{font-size:15px;font-weight:800;margin-top:2px}
        table{width:100%;border-collapse:collapse;font-size:12px;margin-top:10px}
        th{background:#0a192f;color:#fff;padding:8px;text-align:left;font-size:11px}
        td{padding:8px;border-bottom:1px solid #e2e8f0}
        .btn{margin-top:16px;padding:9px 22px;background:#059669;color:#fff;border:none;border-radius:8px;font-weight:700;cursor:pointer}
        @media print{.no-print{display:none!important}body{padding:0;background:#fff}.page{box-shadow:none}}
      </style></head><body><div class="page">
        <div class="hdr">
          <div><h1>${_esc(cfg.schoolName)} — Student Financial Statement</h1><p>${_esc(cfg.address)} &bull; ${cfg.currentSession || "2026/2027"} (${cfg.currentTerm || "1st Term"})</p></div>
          <span class="badge ${bal.totalOutstanding <= 0 ? "cleared" : "pending"}">${bal.totalOutstanding <= 0 ? "100% Cleared" : "Outstanding Balance"}</span>
        </div>
        <div style="margin-bottom:14px;font-size:13px;line-height:1.6">
          <b>Learner:</b> ${_esc(s.firstName)} ${_esc(s.lastName)} &nbsp;|&nbsp; <b>Reg No:</b> <code>${_esc(s.regNo)}</code> &nbsp;|&nbsp; <b>Class:</b> ${_esc(s.currentClass)} &nbsp;|&nbsp; <b>Guardian:</b> ${_esc(s.parentName || "—")} (${_esc(s.parentPhone || "—")})
        </div>
        <div class="grid">
          <div><div class="kpi-lbl">Term Tuition Expected</div><div class="kpi-val">${cur}${fmt(termExpected)}</div></div>
          <div><div class="kpi-lbl">Arrears Remaining</div><div class="kpi-val" style="color:#b45309">${cur}${fmt(arrearsRem)}</div></div>
          <div><div class="kpi-lbl">Total Paid (All)</div><div class="kpi-val" style="color:#059669">${cur}${fmt(totalPaid)}</div></div>
          <div><div class="kpi-lbl">Total Outstanding</div><div class="kpi-val" style="color:${bal.totalOutstanding > 0 ? "#dc2626" : "#059669"}">${cur}${fmt(bal.totalOutstanding)}</div></div>
        </div>
        <table><thead><tr><th>Date</th><th>Receipt No</th><th>Category</th><th>Method</th><th>Details / Notes</th><th style="text-align:right">Amount</th></tr></thead>
        <tbody>${rows || '<tr><td colspan="6" style="text-align:center;color:#94a3b8;padding:18px">No payments recorded yet.</td></tr>'}</tbody></table>
        <div style="margin-top:18px;font-size:11px;color:#64748b;display:flex;justify-content:space-between">
          <span>Generated on ${new Date().toLocaleString("en-GB")}</span>
          <span>Powered by <b>BursarIQ</b> &bull; ${_esc(cfg.schoolName)}</span>
        </div>
        <button class="btn no-print" onclick="window.print()">Print / Save Statement PDF</button>
      </div></body></html>`;
    printHtmlDocument(html, `Statement_${s.regNo || s.firstName}`);
  }

  // ── 2. Filtered CSV Aliases & Downloads ───────────────────────────────────
  function downloadPaymentsCSV(timeframe, sectionId, classFilter, categoryFilter) {
    const tf = timeframe || document.getElementById("report-timeframe")?.value || "all";
    const { startDate, endDate } = getDateRange(tf);
    const payments = OJSchoolsDB.getPayments({
      ...(startDate ? { startDate, endDate } : {}),
      ...(sectionId && sectionId !== "All" && sectionId !== "all" ? { section: sectionId } : {}),
      ...(classFilter && classFilter !== "All" && classFilter !== "all" ? { class: classFilter } : {}),
      ...(categoryFilter && categoryFilter !== "All" && categoryFilter !== "all" ? { category: categoryFilter } : {})
    });
    if (!payments.length) return alert("No payments match the selected filters.");
    const headers = ["Receipt No", "Date", "Student Name", "Reg No", "Class", "Section", "Category", "Amount", "Method", "Term", "Notes"];
    const rows = [headers, ...payments.map(p => {
      const stu = OJSchoolsDB.getStudentById(p.studentId);
      return [
        p.receiptNumber || p.receiptNo || "",
        p.date || "",
        p.studentName || (stu ? `${stu.firstName} ${stu.lastName}` : ""),
        stu?.regNo || "",
        p.studentClass || stu?.currentClass || "",
        p.section || stu?.section || "",
        p.categoryName || p.category || "",
        p.amount || 0,
        p.method || p.paymentMethod || "",
        p.term || "",
        p.notes || p.description || ""
      ];
    })];
    const csv = rows.map(r => r.map(v => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
    downloadCSV(csv, `OJ_Schools_Payments_${new Date().toISOString().split("T")[0]}.csv`);
  }

  function downloadExpensesCSV(timeframe, period, category, section) {
    const tf = timeframe || document.getElementById("exp-report-timeframe")?.value || "all";
    const { startDate, endDate } = getDateRange(tf);
    const categoryList = Array.isArray(category) ? category : (category && category !== "All" && category !== "all" ? [category] : []);
    let expenses = OJSchoolsDB.getExpenses({
      ...(startDate ? { startDate, endDate } : {}),
      ...(period && period !== "All" && period !== "all" ? { period } : {}),
      ...(section && section !== "All" && section !== "all" ? { section } : {})
    });
    if (categoryList.length > 0) expenses = expenses.filter(e => categoryList.includes(e.category));
    if (!expenses.length) return alert("No expenses match the selected criteria.");
    const rows = [["Date", "Description / Title", "Category", "Account / Section", "Type", "Amount", "Method", "Recorded By"],
      ...expenses.map(e => [e.date || "", e.description || e.title || "", e.category || "", e.accountName || e.section || "", e.period || "", e.amount || 0, e.method || e.paymentMethod || "", e.recordedBy || ""])];
    const csv = rows.map(r => r.map(v => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
    downloadCSV(csv, `OJ_Schools_Expenses_${new Date().toISOString().split("T")[0]}.csv`);
  }

  // ── 3. Printable Ledger Statement & Overview Statement ────────────────────
  function printLedgerStatement(timeframe, sectionId, classFilter, categoryFilter, searchFilter) {
    const { startDate, endDate, label } = getDateRange(timeframe || "all");
    const cfg = getCfg();
    const cur = cfg.currency || "₦";
    const payments = OJSchoolsDB.getPayments({
      ...(startDate ? { startDate, endDate } : {}),
      ...(sectionId && sectionId !== "All" && sectionId !== "all" ? { section: sectionId } : {}),
      ...(classFilter && classFilter !== "All" && classFilter !== "all" ? { class: classFilter } : {}),
      ...(categoryFilter && categoryFilter !== "All" && categoryFilter !== "all" ? { category: categoryFilter } : {}),
      ...(searchFilter ? { search: searchFilter } : {})
    });
    if (!payments.length) return alert("No payment records found for the selected filter criteria.");
    const total = payments.reduce((s, p) => s + Number(p.amount || 0), 0);
    const rows = payments.map((p, i) => `
      <tr style="${i % 2 ? "background:#f8fafc" : ""}">
        <td>${p.date || ""}</td>
        <td style="font-family:monospace;font-weight:700">${_esc(p.receiptNumber || p.receiptNo || "—")}</td>
        <td><b>${_esc(p.studentName || "")}</b></td>
        <td>${_esc(p.studentClass || "")}</td>
        <td>${_esc(p.categoryName || p.category || "")}</td>
        <td>${_esc(p.method || p.paymentMethod || "")}</td>
        <td style="text-align:right;font-weight:700;color:#059669">${cur}${fmt(p.amount)}</td>
      </tr>`).join("");

    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Payment Ledger - ${_esc(label)}</title>
      <style>
        *{box-sizing:border-box;margin:0;padding:0}
        body{font-family:'Segoe UI',Arial,sans-serif;background:#f4f7fb;color:#0f172a;padding:18px}
        .page{max-width:1040px;margin:0 auto;background:#fff;padding:28px;border-radius:12px}
        .hdr{border-bottom:3px solid #059669;padding-bottom:14px;margin-bottom:18px;display:flex;justify-content:space-between;align-items:flex-end}
        table{width:100%;border-collapse:collapse;font-size:12px}
        th{background:#0a192f;color:#fff;padding:9px;text-align:left;font-size:11px}
        td{padding:8px 9px;border-bottom:1px solid #e2e8f0}
        .tot td{background:#0a192f;color:#fff;font-weight:800;font-size:13px;padding:10px 9px}
        .btn{margin-top:16px;padding:9px 22px;background:#0a192f;color:#fff;border:none;border-radius:8px;font-weight:700;cursor:pointer}
        @media print{.no-print{display:none!important}body{padding:0;background:#fff}}
      </style></head><body><div class="page">
        <div class="hdr">
          <div><h1 style="color:#0a192f;font-size:20px">${_esc(cfg.schoolName)} — Payment Ledger Statement</h1><p style="font-size:12px;color:#64748b">${_esc(label)} &bull; ${payments.length} transaction(s)</p></div>
          <div style="text-align:right;font-size:12px"><b>Total Collected:</b> <span style="color:#059669;font-size:16px;font-weight:900">${cur}${fmt(total)}</span></div>
        </div>
        <table><thead><tr><th>Date</th><th>Receipt No</th><th>Learner</th><th>Class</th><th>Category</th><th>Method</th><th style="text-align:right">Amount (${cur})</th></tr></thead>
        <tbody>${rows}</tbody>
        <tfoot><tr class="tot"><td colspan="6">GRAND TOTAL (${payments.length} RECEIPTS)</td><td style="text-align:right;color:#34d399">${cur}${fmt(total)}</td></tr></tfoot></table>
        <button class="btn no-print" onclick="window.print()">Print Ledger Statement</button>
      </div></body></html>`;
    printHtmlDocument(html, `Ledger_Statement_${label}`);
  }

  function printOverviewStatement(timeframe, sectionId) {
    const { startDate, endDate, label } = getDateRange(timeframe || "termly");
    const cfg = getCfg();
    const cur = cfg.currency || "₦";
    const summary = OJSchoolsDB.getFinancialSummary({
      ...(startDate ? { startDate, endDate } : {}),
      ...(sectionId && sectionId !== "All" && sectionId !== "all" ? { section: sectionId } : {})
    });
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Executive Financial Summary</title>
      <style>
        *{box-sizing:border-box;margin:0;padding:0}
        body{font-family:'Segoe UI',Arial,sans-serif;background:#f1f5f9;color:#0f172a;padding:18px}
        .page{max-width:860px;margin:0 auto;background:#fff;padding:28px;border-radius:12px}
        .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin:18px 0}
        .card{border:1px solid #e2e8f0;border-radius:8px;padding:14px;background:#f8fafc}
        .lbl{font-size:11px;text-transform:uppercase;color:#64748b;font-weight:700}
        .val{font-size:19px;font-weight:900;margin-top:4px;color:#0a192f}
        @media print{.no-print{display:none!important}body{padding:0;background:#fff}}
      </style></head><body><div class="page">
        <h1 style="font-size:20px;color:#0a192f">${_esc(cfg.schoolName)} — Executive Overview Statement</h1>
        <p style="font-size:12px;color:#64748b;margin-top:4px">Period: ${_esc(label)} &bull; Generated: ${new Date().toLocaleString("en-GB")}</p>
        <div class="grid">
          <div class="card"><div class="lbl">Fee Revenue Collected</div><div class="val" style="color:#059669">${cur}${fmt(summary.totalIncome || 0)}</div></div>
          <div class="card"><div class="lbl">Total Operating Expenses</div><div class="val" style="color:#dc2626">${cur}${fmt(summary.totalExpenses || 0)}</div></div>
          <div class="card"><div class="lbl">Net Surplus / Position</div><div class="val" style="color:${(summary.netBalance || 0) >= 0 ? "#059669" : "#dc2626"}">${cur}${fmt(summary.netBalance || 0)}</div></div>
          <div class="card"><div class="lbl">Total Arrears / Outstanding</div><div class="val" style="color:#b45309">${cur}${fmt(summary.totalOutstanding || 0)}</div></div>
          <div class="card"><div class="lbl">Cleared Learners</div><div class="val">${summary.clearedCount || 0} / ${summary.totalStudents || 0}</div></div>
          <div class="card"><div class="lbl">Tutorial Division Revenue</div><div class="val" style="color:#0284c7">${cur}${fmt(summary.tutorialRevenue || 0)}</div></div>
        </div>
        <button class="no-print" onclick="window.print()" style="padding:10px 22px;background:#0a192f;color:#fff;border:none;border-radius:8px;font-weight:700;cursor:pointer">Print Statement</button>
      </div></body></html>`;
    printHtmlDocument(html, `Overview_Statement_${label}`);
  }

  // ── 4. Category Bills per Class Matrix Report ────────────────────────────
  function downloadCategoryClassReport(timeframe, classFilter, sectionFilter, categoryFilter, format = "print") {
    const cfg = getCfg();
    const cur = cfg.currency || "₦";
    const { startDate, endDate, label } = getDateRange(timeframe || "all");
    const feeCats = OJSchoolsDB.getFeeCategories ? OJSchoolsDB.getFeeCategories() : [];
    const classesAll = OJSchoolsDB.getClasses ? OJSchoolsDB.getClasses() : [];
    const sections = OJSchoolsDB.getSections ? OJSchoolsDB.getSections() : {};
    const payments = OJSchoolsDB.getPayments({
      ...(startDate ? { startDate, endDate } : {}),
      ...(sectionFilter && sectionFilter !== "All" && sectionFilter !== "all" ? { section: sectionFilter } : {}),
      ...(classFilter && classFilter !== "All" && classFilter !== "all" ? { class: classFilter } : {})
    });

    const cats = (categoryFilter && categoryFilter !== "All" && categoryFilter !== "all")
      ? feeCats.filter(c => c.id === categoryFilter)
      : feeCats;

    const matrix = {};
    classesAll.forEach(c => {
      if (sectionFilter && sectionFilter !== "All" && sectionFilter !== "all" && c.section !== sectionFilter) return;
      if (classFilter && classFilter !== "All" && classFilter !== "all" && c.name !== classFilter) return;
      matrix[c.name] = {};
      cats.forEach(cat => { matrix[c.name][cat.id] = 0; });
    });

    let matchedCount = 0;
    let itemizedRows = "";
    let itemizedTotal = 0;

    payments.forEach(p => {
      const stu = OJSchoolsDB.getStudentById(p.studentId);
      const cls = p.studentClass || stu?.currentClass || "Unassigned";
      const breakdown = OJSchoolsDB.getPaymentBreakdown ? OJSchoolsDB.getPaymentBreakdown(p) : [{ category: p.category, categoryName: p.categoryName, amount: p.amount }];
      if (matrix[cls]) {
        breakdown.forEach(b => {
          const catId = b.category || p.category;
          if (matrix[cls][catId] !== undefined) matrix[cls][catId] += Number(b.amount || 0);
        });
      }
      const matchItem = (categoryFilter && categoryFilter !== "All" && categoryFilter !== "all")
        ? breakdown.find(b => b.category === categoryFilter)
        : null;
      if (categoryFilter && categoryFilter !== "All" && categoryFilter !== "all" && !matchItem) return;

      const amt = matchItem ? Number(matchItem.amount || 0) : Number(p.amount || 0);
      matchedCount++;
      itemizedTotal += amt;
      itemizedRows += `<tr>
        <td style="font-family:monospace;font-weight:700">${_esc(p.receiptNumber || p.receiptNo || "—")}</td>
        <td>${p.date || ""}</td>
        <td><b>${_esc(p.studentName || "")}</b></td>
        <td>${_esc(cls)}</td>
        <td>${_esc(matchItem?.categoryName || p.categoryName || "")}</td>
        <td style="font-size:11px;color:#475569">${_esc(p.notes || p.description || "—")}</td>
        <td style="text-align:right;font-weight:700;color:#059669">${cur}${fmt(amt)}</td>
        <td>${_esc(p.method || p.paymentMethod || "")}</td>
      </tr>`;
    });

    if (format === "csv") {
      const headers = ["Class", ...cats.map(c => c.name), "Class Total"];
      const rows = [headers];
      Object.entries(matrix).forEach(([cls, colMap]) => {
        const vals = cats.map(c => colMap[c.id] || 0);
        const sum = vals.reduce((a, b) => a + b, 0);
        if (sum > 0 || !classFilter || classFilter === "All" || classFilter === cls) rows.push([cls, ...vals, sum]);
      });
      const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
      downloadCSV(csv, `OJ_Category_Class_Report_${new Date().toISOString().split("T")[0]}.csv`);
      return;
    }

    const colTotals = {};
    cats.forEach(c => { colTotals[c.id] = 0; });
    let grandTotal = 0;
    const tableRows = Object.entries(matrix).map(([cls, colMap]) => {
      let rowSum = 0;
      const cells = cats.map(c => {
        const v = colMap[c.id] || 0;
        rowSum += v;
        colTotals[c.id] += v;
        return `<td style="text-align:right">${v > 0 ? cur + fmt(v) : "—"}</td>`;
      }).join("");
      grandTotal += rowSum;
      return `<tr><td><b>${_esc(cls)}</b></td>${cells}<td style="text-align:right;font-weight:800;color:#0a192f">${cur}${fmt(rowSum)}</td></tr>`;
    }).join("");

    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Category Bills per Class - ${_esc(cfg.schoolName)}</title>
      <style>
        *{box-sizing:border-box}
        body{font-family:'Segoe UI',Arial,sans-serif;background:#f4f7fb;color:#0f172a;margin:0;padding:16px}
        .page{max-width:1180px;margin:0 auto;background:#fff;padding:26px;border-radius:12px}
        table{width:100%;border-collapse:collapse;font-size:11.5px;margin-bottom:22px}
        th{background:#0a192f;color:#fff;padding:8px;text-align:left;white-space:nowrap}
        td{padding:7px 8px;border-bottom:1px solid #e2e8f0}
        .tot td{background:#059669;color:#fff;font-weight:800;text-align:right}
        .tot td:first-child{text-align:left}
        @media print{.no-print{display:none!important}body{padding:0;background:#fff}}
      </style></head><body><div class="page">
        <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #0a192f;padding-bottom:12px;margin-bottom:16px">
          <div><h1 style="font-size:20px;color:#0a192f">${_esc(cfg.schoolName)} — Category Bills per Class Matrix</h1><p style="font-size:12px;color:#64748b">Period: ${_esc(label)} &bull; Section: ${_esc(sections[sectionFilter]?.name || sectionFilter || "All")}</p></div>
          <button class="no-print" onclick="window.print()" style="background:#059669;color:#fff;border:none;padding:9px 18px;border-radius:8px;font-weight:700;cursor:pointer">Print Report</button>
        </div>
        <table><thead><tr><th>Class</th>${cats.map(c => `<th style="text-align:right">${_esc(c.name)}</th>`).join("")}<th style="text-align:right">CLASS TOTAL</th></tr></thead>
        <tbody>${tableRows}</tbody>
        <tfoot><tr class="tot"><td>GRAND TOTAL</td>${cats.map(c => `<td>${cur}${fmt(colTotals[c.id] || 0)}</td>`).join("")}<td>${cur}${fmt(grandTotal)}</td></tr></tfoot></table>
        <h3 style="font-size:14px;margin-bottom:8px;color:#0a192f">Detailed Transactions (${matchedCount})</h3>
        <table><thead><tr><th>Receipt No</th><th>Date</th><th>Learner</th><th>Class</th><th>Category</th><th>Notes</th><th style="text-align:right">Amount</th><th>Method</th></tr></thead>
        <tbody>${itemizedRows || '<tr><td colspan="8" style="text-align:center;color:#94a3b8;padding:16px">No matching records.</td></tr>'}</tbody></table>
      </div></body></html>`;
    printHtmlDocument(html, "Category_Bills_per_Class");
  }

  // ── 5. Selected Clearance Passes & Selected Fee Reminders ─────────────────
  function printExamClearancePasses(students, options = {}) {
    if (!students || !students.length) return alert("No eligible cleared learners selected for examination pass printing.");
    const cfg = getCfg();
    const term = options.term || cfg.currentTerm || "1st Term";
    const session = options.session || cfg.currentSession || "2026/2027";
    const issueDate = new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
    const sorted = [...students].sort((a, b) => (a.currentClass || "").localeCompare(b.currentClass || "") || (a.lastName || "").localeCompare(b.lastName || ""));
    const pages = [];
    for (let i = 0; i < sorted.length; i += 4) pages.push(sorted.slice(i, i + 4));

    const pagesHtml = pages.map((slice, pIdx) => `
      <div class="sheet-page">
        <div class="grid-4">${slice.map((s, idx) => `
          <div class="pass-card">
            <div class="p-hdr">
              <div><div class="sch">${_esc(cfg.schoolName)}</div><div class="sub">${_esc(cfg.motto)}</div></div>
              <div class="p-badge">EXAM CLEARANCE PASS<br><small>${_esc(session)} &bull; ${_esc(term)}</small></div>
            </div>
            <div class="p-body">
              <div class="nm">${_esc((s.firstName || "").toUpperCase())} ${_esc((s.lastName || "").toUpperCase())}</div>
              <div class="row"><span><b>REG NO:</b> ${_esc(s.regNo || "—")}</span><span><b>CLASS:</b> ${_esc(s.currentClass || "—")}</span></div>
              <div class="row"><span><b>ISSUED:</b> ${issueDate}</span><span class="ok">100% CLEARED</span></div>
            </div>
            <div class="p-ftr"><span>Serial: OJ-CLR-${s.regNo ? s.regNo.slice(-4) : idx + 1}</span><span>Authorized Bursar Signature: __________</span></div>
          </div>`).join("")}</div>
        <div class="pg-foot">Page ${pIdx + 1} of ${pages.length} &bull; ${_esc(cfg.schoolName)}</div>
      </div>`).join("");

    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Examination Clearance Passes</title>
      <style>
        @page{size:A4 portrait;margin:8mm}*{box-sizing:border-box;margin:0;padding:0}
        body{font-family:'Segoe UI',Arial,sans-serif;background:#e2e8f0;color:#0f172a}
        .sheet-page{width:194mm;min-height:281mm;margin:10px auto;background:#fff;padding:6mm;page-break-after:always;display:flex;flex-direction:column;justify-content:space-between}
        .grid-4{display:grid;grid-template-columns:1fr 1fr;gap:5mm;flex:1}
        .pass-card{border:2px solid #0a192f;border-radius:8px;padding:10px;display:flex;flex-direction:column;justify-content:space-between;background:linear-gradient(180deg,#f8fafc 0%,#fff 45%)}
        .p-hdr{display:flex;justify-content:space-between;gap:8px;border-bottom:2px solid #059669;padding-bottom:6px}
        .sch{font-size:12px;font-weight:900;color:#0a192f}.sub{font-size:8px;color:#64748b}
        .p-badge{background:#059669;color:#fff;font-size:8px;font-weight:800;padding:4px 7px;border-radius:4px;text-align:right;white-space:nowrap}
        .p-body{padding:10px 0;font-size:10.5px;display:flex;flex-direction:column;gap:6px}
        .nm{font-size:13px;font-weight:900;color:#0a192f}
        .row{display:flex;justify-content:space-between;gap:8px}
        .ok{background:#dcfce7;color:#15803d;padding:2px 7px;border-radius:4px;font-weight:800;font-size:9px}
        .p-ftr{border-top:1px dashed #cbd5e1;padding-top:6px;display:flex;justify-content:space-between;font-size:8.5px;color:#475569}
        .pg-foot{text-align:center;font-size:9px;color:#94a3b8;margin-top:4px}
        .bar{background:#0a192f;color:#fff;padding:10px 18px;display:flex;justify-content:space-between;align-items:center}
        @media print{.bar{display:none!important}body{background:#fff}.sheet-page{margin:0}}
      </style></head><body>
      <div class="bar"><b>${students.length} Clearance Pass(es) Ready (4 per A4)</b><button onclick="window.print()" style="background:#059669;color:#fff;border:none;padding:7px 16px;border-radius:6px;font-weight:700;cursor:pointer">Print Passes</button></div>
      ${pagesHtml}</body></html>`;
    printHtmlDocument(html, `Exam_Clearance_Passes_${students.length}`);
  }

  function printFeeReminders(students, options = {}) {
    if (!students || !students.length) return alert("No learners selected for school fees reminder printing.");
    const cfg = getCfg();
    const cur = cfg.currency || "₦";
    const term = options.term || cfg.currentTerm || "1st Term";
    const session = options.session || cfg.currentSession || "2026/2027";
    const sorted = [...students].sort((a, b) => (a.currentClass || "").localeCompare(b.currentClass || "") || (a.lastName || "").localeCompare(b.lastName || ""));
    const pages = [];
    for (let i = 0; i < sorted.length; i += 4) pages.push(sorted.slice(i, i + 4));

    const pagesHtml = pages.map((slice, pIdx) => `
      <div class="sheet-page">
        <div class="grid-4">${slice.map(s => {
          const bal = OJSchoolsDB.getStudentBalance(s.id) || { termFee: Number(s.termFee || 0), totalPaid: 0, totalOutstanding: Number(s.termFee || 0) + Number(s.arrears || 0), arrearsRemaining: Number(s.arrears || 0) };
          return `<div class="slip">
            <div class="s-hdr"><div><div class="sch">${_esc(cfg.schoolName)}</div><div class="sub">${_esc(cfg.address)}</div></div><span class="badge">FEES REMINDER</span></div>
            <div class="s-body">
              <div style="font-weight:900;font-size:12px;color:#0a192f">${_esc((s.firstName || "").toUpperCase())} ${_esc((s.lastName || "").toUpperCase())}</div>
              <div><b>Class:</b> ${_esc(s.currentClass)} &nbsp;|&nbsp; <b>Reg No:</b> ${_esc(s.regNo || "—")}</div>
              <div class="tbl">
                <div><span>Term Fee + Arrears:</span><b>${cur}${fmt((bal.termFee ?? 0) + (bal.arrearsRemaining ?? 0))}</b></div>
                <div><span>Amount Paid:</span><b style="color:#059669">${cur}${fmt(bal.totalPaid ?? 0)}</b></div>
                <div class="due"><span>OUTSTANDING BALANCE DUE:</span><b>${cur}${fmt(bal.totalOutstanding)}</b></div>
              </div>
              <div class="note">Please remit outstanding fees within 7 days to secure ${_esc(session)} (${_esc(term)}) examination clearance.</div>
            </div>
            <div class="s-ftr"><span>Account: ${cfg.schoolName}</span><span>Bursar: __________</span></div>
          </div>`;
        }).join("")}</div>
        <div class="pg-foot">Page ${pIdx + 1} of ${pages.length} &bull; ${_esc(cfg.schoolName)}</div>
      </div>`).join("");

    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>School Fees Reminder Notices</title>
      <style>
        @page{size:A4 portrait;margin:8mm}*{box-sizing:border-box;margin:0;padding:0}
        body{font-family:'Segoe UI',Arial,sans-serif;background:#e2e8f0;color:#0f172a}
        .sheet-page{width:194mm;min-height:281mm;margin:10px auto;background:#fff;padding:6mm;page-break-after:always;display:flex;flex-direction:column}
        .grid-4{display:grid;grid-template-columns:1fr 1fr;gap:5mm;flex:1}
        .slip{border:1.8px solid #dc2626;border-radius:8px;padding:10px;display:flex;flex-direction:column;justify-content:space-between}
        .s-hdr{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #dc2626;padding-bottom:6px}
        .sch{font-size:11.5px;font-weight:900;color:#0a192f}.sub{font-size:7.5px;color:#64748b}
        .badge{background:#dc2626;color:#fff;font-size:8px;font-weight:800;padding:3px 7px;border-radius:4px;white-space:nowrap}
        .s-body{font-size:10px;display:flex;flex-direction:column;gap:6px;padding:8px 0}
        .tbl{background:#fef2f2;border:1px solid #fecaca;border-radius:5px;padding:6px;display:flex;flex-direction:column;gap:3px}
        .tbl div{display:flex;justify-content:space-between}
        .tbl .due{border-top:1px solid #fca5a5;padding-top:3px;color:#b91c1c;font-size:11px}
        .note{font-size:8.5px;color:#92400e;background:#fffbeb;padding:5px;border-radius:4px;border:1px solid #fde68a}
        .s-ftr{border-top:1px dashed #cbd5e1;padding-top:5px;display:flex;justify-content:space-between;font-size:8px;color:#475569}
        .pg-foot{text-align:center;font-size:9px;color:#94a3b8;margin-top:4px}
        .bar{background:#0a192f;color:#fff;padding:10px 18px;display:flex;justify-content:space-between;align-items:center}
        @media print{.bar{display:none!important}body{background:#fff}.sheet-page{margin:0}}
      </style></head><body>
      <div class="bar"><b>${students.length} Fee Reminder Notice(s) (4 per A4)</b><button onclick="window.print()" style="background:#dc2626;color:#fff;border:none;padding:7px 16px;border-radius:6px;font-weight:700;cursor:pointer">Print Notices</button></div>
      ${pagesHtml}</body></html>`;
    printHtmlDocument(html, `Fee_Reminders_${students.length}`);
  }

  // ── 6. Expense Statement, Class Records, Cleared List, Loan Statement ─────
  function printExpensesStatement(timeframe, period, category, section) {
    timeframe = timeframe || document.getElementById("exp-report-timeframe")?.value || document.getElementById("exp-timeframe-filter")?.value || "all";
    period = period || document.getElementById("exp-report-period")?.value || document.getElementById("exp-period-filter")?.value || "All";
    category = category || document.getElementById("exp-category-filter")?.value || "All";
    section = section || document.getElementById("exp-report-section")?.value || document.getElementById("exp-section-filter")?.value || "All";
    const { startDate, endDate, label } = getDateRange(timeframe);
    const cfg = getCfg();
    const cur = cfg.currency || "₦";
    const categoryList = Array.isArray(category) ? category : (category && category !== "All" && category !== "All Categories" && category !== "all" ? [category] : []);
    let expenses = OJSchoolsDB.getExpenses({
      ...(startDate ? { startDate, endDate } : {}),
      ...(period && period !== "All" && period !== "all" ? { period } : {}),
      ...(section && section !== "All" && section !== "all" ? { section } : {})
    });
    if (categoryList.length > 0) expenses = expenses.filter(e => categoryList.includes(e.category));
    if (!expenses.length) return alert("No expense records found for the selected criteria.");
    const grandTotal = expenses.reduce((s, e) => s + Number(e.amount || 0), 0);
    const rows = expenses.map((e, i) => `
      <tr style="${i % 2 ? "background:#f8fafc" : ""}">
        <td style="font-size:11px;color:#64748b">${e.date || ""}</td>
        <td style="font-weight:600">${_esc(e.description || e.title || "")}</td>
        <td><span style="background:#fee2e2;color:#b91c1c;padding:2px 7px;border-radius:10px;font-size:11px">${_esc(e.category || "")}</span></td>
        <td style="font-size:11px">${_esc(e.accountName || e.section || "General")}</td>
        <td style="font-size:11px">${_esc(e.period || "")}</td>
        <td style="text-align:right;font-weight:700;color:#dc2626">${cur}${fmt(e.amount)}</td>
        <td style="font-size:11px;color:#64748b">${_esc(e.recordedBy || "")}</td>
      </tr>`).join("");

    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Expense Statement - ${_esc(label)}</title>
      <style>
        *{box-sizing:border-box;margin:0;padding:0}
        body{font-family:'Segoe UI',Arial,sans-serif;background:#f4f7fb;color:#0f172a;padding:18px}
        .page{max-width:1000px;margin:0 auto;background:#fff;padding:28px;border-radius:12px}
        table{width:100%;border-collapse:collapse;font-size:12px;margin:16px 0}
        th{background:#dc2626;color:#fff;padding:9px;text-align:left;font-size:11px}
        td{padding:8px 9px;border-bottom:1px solid #e2e8f0}
        .tot td{background:#0a192f;color:#fff;font-weight:800;font-size:13px;padding:10px 9px}
        @media print{.no-print{display:none!important}body{padding:0;background:#fff}}
      </style></head><body><div class="page">
        <div style="border-bottom:3px solid #dc2626;padding-bottom:12px;display:flex;justify-content:space-between;align-items:center">
          <div><h1 style="color:#dc2626;font-size:20px">${_esc(cfg.schoolName)} — Expense Statement</h1><p style="font-size:12px;color:#64748b">Period: ${_esc(label)}${categoryList.length ? " • Categories: " + _esc(categoryList.join(", ")) : ""}</p></div>
          <button class="no-print" onclick="window.print()" style="background:#dc2626;color:#fff;border:none;padding:9px 18px;border-radius:8px;font-weight:700;cursor:pointer">Print Statement</button>
        </div>
        <table><thead><tr><th>Date</th><th>Description</th><th>Category</th><th>Account</th><th>Type</th><th style="text-align:right">Amount</th><th>Recorded By</th></tr></thead>
        <tbody>${rows}</tbody>
        <tfoot><tr class="tot"><td colspan="5">GRAND TOTAL (${expenses.length} RECORDS)</td><td style="text-align:right;color:#fca5a5">${cur}${fmt(grandTotal)}</td><td></td></tr></tfoot></table>
      </div></body></html>`;
    printHtmlDocument(html, `Expense_Statement_${label}`);
  }

  function printClassRecords(className) {
    const cfg = getCfg();
    const cur = cfg.currency || "₦";
    const students = OJSchoolsDB.getStudents({ class: className });
    if (!students.length) return alert(`No learners found in ${className}.`);
    let totalExpected = 0, totalPaid = 0, totalOut = 0;
    const rows = students.map((s, idx) => {
      const bal = OJSchoolsDB.getStudentBalance(s.id);
      const exp = (bal.termFee ?? 0) + (bal.arrearsRemaining ?? 0);
      totalExpected += exp;
      totalPaid += (bal.totalPaid ?? 0);
      totalOut += (bal.totalOutstanding ?? 0);
      return `<tr>
        <td>${idx + 1}</td><td style="font-family:monospace">${_esc(s.regNo)}</td>
        <td><b>${_esc(s.firstName)} ${_esc(s.lastName)}</b></td>
        <td style="text-align:right">${cur}${fmt(exp)}</td>
        <td style="text-align:right;color:#059669;font-weight:700">${cur}${fmt(bal.totalPaid ?? 0)}</td>
        <td style="text-align:right;color:${bal.totalOutstanding > 0 ? "#dc2626" : "#059669"};font-weight:700">${cur}${fmt(bal.totalOutstanding)}</td>
        <td>${bal.totalOutstanding <= 0 ? "Cleared" : "Pending"}</td>
      </tr>`;
    }).join("");
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${_esc(className)} Class Financial Register</title>
      <style>body{font-family:'Segoe UI',Arial,sans-serif;padding:20px}table{width:100%;border-collapse:collapse;font-size:12px}th{background:#0a192f;color:#fff;padding:8px;text-align:left}td{padding:7px 8px;border-bottom:1px solid #e2e8f0}@media print{.no-print{display:none!important}}</style>
      </head><body>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">
        <div><h2>${_esc(cfg.schoolName)} — ${_esc(className)} Class Financial Register</h2><p style="font-size:12px;color:#64748b">${students.length} Learner(s) &bull; ${cfg.currentSession || "2026/2027"}</p></div>
        <button class="no-print" onclick="window.print()" style="padding:8px 16px;background:#0a192f;color:#fff;border:none;border-radius:6px;cursor:pointer">Print</button>
      </div>
      <table><thead><tr><th>#</th><th>Reg No</th><th>Learner Name</th><th style="text-align:right">Expected</th><th style="text-align:right">Paid</th><th style="text-align:right">Balance</th><th>Status</th></tr></thead>
      <tbody>${rows}</tbody>
      <tfoot><tr style="background:#0a192f;color:#fff;font-weight:800"><td colspan="3">CLASS TOTALS</td><td style="text-align:right">${cur}${fmt(totalExpected)}</td><td style="text-align:right">${cur}${fmt(totalPaid)}</td><td style="text-align:right">${cur}${fmt(totalOut)}</td><td></td></tr></tfoot></table>
      </body></html>`;
    printHtmlDocument(html, `Class_Register_${className}`);
  }

  function printClearedStudentsList(classFilter = "All", sectionFilter = "All") {
    const cfg = getCfg();
    const cur = cfg.currency || "₦";
    let students = OJSchoolsDB.getStudents() || [];
    if (sectionFilter && sectionFilter !== "All" && sectionFilter !== "all") students = students.filter(s => s.section === sectionFilter);
    if (classFilter && classFilter !== "All" && classFilter !== "all") students = students.filter(s => s.currentClass === classFilter);
    const cleared = students.map(s => ({ s, bal: OJSchoolsDB.getStudentBalance(s.id) })).filter(x => x.bal && x.bal.totalOutstanding <= 0);
    if (!cleared.length) return alert("No 100% cleared learners found for the selected filter.");
    const rows = cleared.map((x, i) => `<tr><td>${i + 1}</td><td style="font-family:monospace">${_esc(x.s.regNo)}</td><td><b>${_esc(x.s.firstName)} ${_esc(x.s.lastName)}</b></td><td>${_esc(x.s.currentClass)}</td><td style="text-align:right;color:#059669;font-weight:700">${cur}${fmt(x.bal.totalPaid)}</td><td>100% Cleared</td></tr>`).join("");
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Cleared Learners List</title><style>body{font-family:'Segoe UI',Arial,sans-serif;padding:20px}table{width:100%;border-collapse:collapse;font-size:12px}th{background:#059669;color:#fff;padding:8px;text-align:left}td{padding:7px 8px;border-bottom:1px solid #e2e8f0}@media print{.no-print{display:none!important}}</style></head><body>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px"><div><h2>${_esc(cfg.schoolName)} — 100% Cleared Learners (${cleared.length})</h2><p style="font-size:12px;color:#64748b">Class: ${_esc(classFilter)} &bull; ${cfg.currentSession} (${cfg.currentTerm})</p></div><button class="no-print" onclick="window.print()" style="padding:8px 16px;background:#059669;color:#fff;border:none;border-radius:6px;cursor:pointer">Print</button></div>
      <table><thead><tr><th>#</th><th>Reg No</th><th>Learner</th><th>Class</th><th style="text-align:right">Total Paid</th><th>Status</th></tr></thead><tbody>${rows}</tbody></table></body></html>`;
    printHtmlDocument(html, `Cleared_Learners_${classFilter}`);
  }

  function downloadClearedStudentsCSV(classFilter = "All", sectionFilter = "All") {
    let students = OJSchoolsDB.getStudents() || [];
    if (sectionFilter && sectionFilter !== "All" && sectionFilter !== "all") students = students.filter(s => s.section === sectionFilter);
    if (classFilter && classFilter !== "All" && classFilter !== "all") students = students.filter(s => s.currentClass === classFilter);
    const cleared = students.map(s => ({ s, bal: OJSchoolsDB.getStudentBalance(s.id) })).filter(x => x.bal && x.bal.totalOutstanding <= 0);
    if (!cleared.length) return alert("No 100% cleared learners found for the selected criteria.");
    const rows = [["Reg No", "First Name", "Last Name", "Class", "Gender", "Term Fee Expected", "Total Paid", "Outstanding Balance", "Status"],
      ...cleared.map(x => [x.s.regNo || "", x.s.firstName, x.s.lastName, x.s.currentClass, x.s.gender || "", x.bal.termFee ?? 0, x.bal.totalPaid ?? 0, 0, "100% Cleared"])];
    downloadCSV(rows.map(r => r.map(v => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\n"), `OJ_Schools_Cleared_${classFilter}_${new Date().toISOString().split("T")[0]}.csv`);
  }

  function printDebtorsList(classFilter = "All", sectionFilter = "All") {
    printDebtorsReport(sectionFilter === "All" ? "all" : sectionFilter);
  }

  function downloadDebtorsCSV(classFilter = "All", sectionFilter = "All") {
    exportDebtorsCSV(sectionFilter === "All" ? "all" : sectionFilter);
  }

  function printStaffLoanStatement(staffId) {
    const staff = OJSchoolsDB.getStaffById(staffId);
    if (!staff) return alert("Staff member not found.");
    const cfg = getCfg();
    const cur = cfg.currency || "₦";
    const summary = OJSchoolsDB.getStaffLoanSummary(staffId);
    const loans = OJSchoolsDB.getStaffLoans(staffId) || [];
    const totalBorrowed = summary.totalDisbursed ?? summary.totalBorrowed ?? 0;
    const totalRepaid = summary.totalRepaid ?? 0;
    const outstanding = summary.loanBalance ?? staff.loanBalance ?? 0;
    const rows = loans.map(l => `
      <tr>
        <td>${l.date || "—"}</td>
        <td><b>${_esc(l.type === "repayment" ? "REPAYMENT" : "LOAN DISBURSED")}</b></td>
        <td style="text-align:right;font-weight:700;color:${l.type === "repayment" ? "#059669" : "#b45309"}">${cur}${fmt(l.amount)}</td>
        <td>${_esc(l.method || "Bank Transfer")}</td>
        <td style="font-size:11px;color:#475569">${_esc(l.notes || "—")}</td>
      </tr>`).join("");
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Staff Loan Statement - ${_esc(staff.name)}</title>
      <style>body{font-family:'Segoe UI',Arial,sans-serif;padding:20px;color:#0f172a}table{width:100%;border-collapse:collapse;font-size:12px;margin-top:14px}th{background:#0a192f;color:#fff;padding:8px;text-align:left}td{padding:8px;border-bottom:1px solid #e2e8f0}@media print{.no-print{display:none!important}}</style></head><body>
      <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #0a192f;padding-bottom:10px">
        <div><h2>${_esc(cfg.schoolName)} — Staff Loan &amp; Salary Advance Statement</h2><p style="font-size:12px;color:#64748b">${_esc(staff.name)} &bull; ${_esc(staff.role || "")}</p></div>
        <button class="no-print" onclick="window.print()" style="padding:8px 16px;background:#0a192f;color:#fff;border:none;border-radius:6px;cursor:pointer">Print</button>
      </div>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:14px 0;background:#f8fafc;padding:12px;border-radius:8px;border:1px solid #e2e8f0">
        <div><small style="color:#64748b">TOTAL BORROWED</small><div style="font-size:16px;font-weight:800">${cur}${fmt(totalBorrowed)}</div></div>
        <div><small style="color:#64748b">TOTAL REPAID</small><div style="font-size:16px;font-weight:800;color:#059669">${cur}${fmt(totalRepaid)}</div></div>
        <div><small style="color:#64748b">OUTSTANDING LOAN</small><div style="font-size:16px;font-weight:800;color:#dc2626">${cur}${fmt(outstanding)}</div></div>
      </div>
      <table><thead><tr><th>Date</th><th>Type</th><th style="text-align:right">Amount</th><th>Method</th><th>Notes</th></tr></thead>
      <tbody>${rows || '<tr><td colspan="5" style="text-align:center;padding:16px;color:#94a3b8">No loan records found.</td></tr>'}</tbody></table></body></html>`;
    printHtmlDocument(html, `Loan_Statement_${staff.name}`);
  }

  // ── 7. Next-Term Official School Fees Bills (4 per A4 sheet) ─────────────
  function printFeeNotices(students, options = {}) {
    if (!students || !students.length) return alert("No learners provided to generate school fees bills.");
    const cfg = getCfg();
    const cur = cfg.currency || "₦";
    const termLabel = options.termLabel || `${cfg.nextTerm || "2nd Term"} ${cfg.currentSession || "2026/2027"}`;
    const deadlineDate = options.deadlineDate || "Resumption Week";
    const customBank = options.bank || {};
    const bankName = customBank.bankName || cfg.bankName || "School Official Account";
    const bankAcctName = customBank.accountName || cfg.accountName || cfg.schoolName;
    const bankAcctNo = customBank.accountNumber || cfg.accountNumber || "Verify with Bursar";
    const includeCleared = !!options.includeCleared;
    const additionalFees = Array.isArray(options.additionalFees) ? options.additionalFees : [];

    const filtered = includeCleared ? students : students.filter(s => (Number(s.termFee || 0) + Number(s.arrears || 0)) > 0);
    if (!filtered.length) return alert("All selected learners have ₦0 payable balance with the current filter.");

    const pages = [];
    for (let i = 0; i < filtered.length; i += 4) pages.push(filtered.slice(i, i + 4));

    const pagesHtml = pages.map((slice, pIdx) => `
      <div class="sheet-page">
        <div class="grid-4">${slice.map((s, idx) => {
          const tuition = Number(s.customNextFee ?? s.termFee ?? 0);
          const bal = OJSchoolsDB.getStudentBalance(s.id);
          const arrears = Math.max(0, Number(s.customArrears ?? bal?.totalOutstanding ?? s.arrears ?? 0));
          const extras = additionalFees.filter(f => !f.classes || f.classes.includes("All") || f.classes.includes(s.currentClass));
          const extraSum = extras.reduce((a, f) => a + Number(f.amount || 0), 0);
          const totalPayable = tuition + arrears + extraSum;
          return `<div class="inv-card">
            <div class="inv-hdr">
              <div><div class="sch">${_esc(cfg.schoolName)}</div><div class="sub">${_esc(cfg.address)} &bull; Tel: ${_esc(cfg.phone)}</div></div>
              <div class="inv-tag">FEES BILL<br><small>${_esc(termLabel)}</small></div>
            </div>
            <div class="inv-stu">
              <div><b>${_esc((s.firstName || "").toUpperCase())} ${_esc((s.lastName || "").toUpperCase())}</b></div>
              <div style="display:flex;justify-content:space-between;font-size:8px;color:#475569"><span>Reg: ${_esc(s.regNo || "—")}</span><span>Class: <b>${_esc(s.currentClass || "—")}</b></span></div>
            </div>
            <table class="ft">
              <thead><tr><th>Fee Particular</th><th style="text-align:right">Amount (${cur})</th></tr></thead>
              <tbody>
                <tr><td>Next-Term Tuition Fee</td><td class="amt">${fmt(tuition)}</td></tr>
                ${arrears > 0 ? `<tr class="arr"><td>Brought-Forward Arrears</td><td class="amt">${fmt(arrears)}</td></tr>` : ""}
                ${extras.map(f => `<tr><td>${_esc(f.label)}</td><td class="amt">${fmt(f.amount)}</td></tr>`).join("")}
              </tbody>
              <tfoot><tr class="tot"><td>TOTAL PAYABLE</td><td class="amt">${cur}${fmt(totalPayable)}</td></tr></tfoot>
            </table>
            <div class="words"><b>In Words:</b> ${_esc(amountToWords(totalPayable))}</div>
            <div class="bank">
              <b>BANK TRANSFER:</b> ${_esc(bankName)} &bull; Acct: <b>${_esc(bankAcctNo)}</b><br>
              <span>Name: ${_esc(bankAcctName)} &bull; Due: ${_esc(deadlineDate)}</span>
            </div>
            <div class="ftr"><span>Bill #${pIdx * 4 + idx + 1}</span><span>Signed: Management / Bursar</span></div>
          </div>`;
        }).join("")}</div>
        <div class="pg-foot">Page ${pIdx + 1} of ${pages.length} &bull; ${_esc(cfg.schoolName)} Official Fees Invoice</div>
      </div>`).join("");

    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Next-Term Fees Bills - ${_esc(termLabel)}</title>
      <style>
        @page{size:A4 portrait;margin:6mm}*{box-sizing:border-box;margin:0;padding:0}
        body{font-family:'Segoe UI',Arial,sans-serif;background:#e2e8f0;color:#0f172a}
        .sheet-page{width:198mm;height:284mm;margin:8px auto;background:#fff;padding:5mm;page-break-after:always;display:flex;flex-direction:column;justify-content:space-between}
        .grid-4{display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;gap:4mm;flex:1}
        .inv-card{border:1.5px solid #0a192f;border-radius:6px;padding:7px;display:flex;flex-direction:column;justify-content:space-between;overflow:hidden}
        .inv-hdr{display:flex;justify-content:space-between;border-bottom:2px solid #059669;padding-bottom:4px;gap:6px}
        .sch{font-size:10.5px;font-weight:900;color:#0a192f}.sub{font-size:7px;color:#64748b}
        .inv-tag{background:#0a192f;color:#fff;font-size:7.5px;font-weight:800;padding:3px 6px;border-radius:4px;text-align:right;white-space:nowrap}
        .inv-stu{background:#f8fafc;border:1px solid #e2e8f0;padding:4px 6px;border-radius:4px;font-size:9px}
        .ft{width:100%;border-collapse:collapse;font-size:8.5px;margin:4px 0}
        .ft th{background:#1e293b;color:#fff;padding:3px 5px;text-align:left;font-size:7.5px}
        .ft td{padding:2.5px 5px;border-bottom:1px solid #e2e8f0}
        .ft .amt{text-align:right;font-family:monospace;font-weight:700}
        .ft .arr td{background:#fff1f2;color:#b91c1c;font-weight:700}
        .ft .tot td{background:#0a192f;color:#34d399;font-weight:900;font-size:9.5px;padding:4px 5px}
        .words{font-size:7px;background:#f1f5f9;padding:3px 5px;border-left:2px solid #0a192f}
        .bank{font-size:7.2px;background:#f0fdf4;border:1px solid #bbf7d0;padding:4px 5px;border-radius:4px;color:#166534;line-height:1.3}
        .ftr{display:flex;justify-content:space-between;font-size:7px;color:#64748b;border-top:1px dashed #cbd5e1;padding-top:3px}
        .pg-foot{text-align:center;font-size:8px;color:#94a3b8}
        .bar{background:#0a192f;color:#fff;padding:10px 18px;display:flex;justify-content:space-between;align-items:center}
        @media print{.bar{display:none!important}body{background:#fff}.sheet-page{margin:0}}
      </style></head><body>
      <div class="bar"><b>${filtered.length} Fee Bill(s) on ${pages.length} A4 Page(s) (4 per A4)</b><button onclick="window.print()" style="background:#059669;color:#fff;border:none;padding:7px 16px;border-radius:6px;font-weight:700;cursor:pointer">Print / Save PDF</button></div>
      ${pagesHtml}</body></html>`;
    printHtmlDocument(html, `Fee_Bills_${termLabel}`);
  }

  // ── 8. Tutorial & Stakeholders Division Reports ──────────────────────────
  function printTutorialReceipt(paymentId) {
    const p = OJSchoolsDB.getTutorialPaymentById(paymentId);
    if (!p) return alert("Tutorial payment not found.");
    const s = OJSchoolsDB.getTutorialStudentById(p.studentId);
    const cfg = getCfg();
    const cur = cfg.currency || "₦";
    const monthsText = Array.isArray(p.monthsCovered) && p.monthsCovered.length ? p.monthsCovered.join(", ") : (p.monthLabel || p.month || "—");
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Tutorial Receipt - ${_esc(p.receiptNo)}</title>
      <style>body{font-family:'Segoe UI',Arial,sans-serif;background:#f1f5f9;padding:20px}.card{max-width:520px;margin:0 auto;background:#fff;padding:24px;border-radius:12px;border-top:6px solid #059669}.row{display:flex;justify-content:space-between;padding:7px 0;border-bottom:1px dashed #e2e8f0;font-size:13px}@media print{.no-print{display:none!important}body{background:#fff}}</style></head><body>
      <div class="card">
        <div style="text-align:center;border-bottom:2px solid #0a192f;padding-bottom:10px;margin-bottom:14px">
          <h2 style="color:#0a192f">${_esc(cfg.schoolName)} — Tutorial Division</h2>
          <p style="font-size:12px;color:#059669;font-weight:700">OFFICIAL TUTORIAL RECEIPT &bull; ${_esc(p.receiptNo)}</p>
        </div>
        <div class="row"><span>Candidate:</span><b>${_esc(p.studentName)}</b></div>
        <div class="row"><span>Reg No / Program:</span><b>${_esc(s?.regNo || "—")} (${_esc(p.tutorialClass || s?.tutorialClass || "")})</b></div>
        <div class="row"><span>Category:</span><b>${_esc(p.categoryName || p.category)}</b></div>
        <div class="row"><span>Month(s) Covered:</span><b>${_esc(monthsText)}</b></div>
        <div class="row"><span>Date &amp; Method:</span><b>${p.date || "—"} (${_esc(p.paymentMethod || p.method || "Transfer")})</b></div>
        <div style="background:#0a192f;color:#fff;padding:12px;border-radius:8px;margin-top:14px;display:flex;justify-content:space-between;font-size:16px;font-weight:900">
          <span>AMOUNT PAID</span><span style="color:#34d399">${cur}${fmt(p.amount)}</span>
        </div>
        <div style="margin-top:14px;font-size:11px;color:#64748b;display:flex;justify-content:space-between"><span>Recorded by: ${_esc(p.recordedBy || "Admin")}</span><span>Stakeholders Tutorial Division</span></div>
        <button class="no-print" onclick="window.print()" style="margin-top:16px;width:100%;padding:10px;background:#059669;color:#fff;border:none;border-radius:8px;font-weight:700;cursor:pointer">Print Receipt</button>
      </div></body></html>`;
    printHtmlDocument(html, `Tutorial_Receipt_${p.receiptNo}`);
  }

  function printTutorialStudentStatement(studentId) {
    const bal = OJSchoolsDB.getTutorialStudentBalance(studentId);
    if (!bal) return alert("Tutorial candidate not found.");
    const cfg = getCfg();
    const cur = cfg.currency || "₦";
    const s = bal.student;
    const payments = OJSchoolsDB.getTutorialPayments({ studentId: s.id }) || [];
    const paidCount = (bal.monthsPaid || []).length;
    const expectedCount = (bal.monthsExpected || []).length;
    const dueAmt = bal.totalMonthlyDue ?? 0;
    const rows = payments.map(p => `<tr><td>${p.date}</td><td style="font-family:monospace">${_esc(p.receiptNo)}</td><td>${_esc(p.categoryName)}</td><td>${_esc(p.monthLabel || (p.monthsCovered || []).join(", ") || "—")}</td><td style="text-align:right;font-weight:700;color:#059669">${cur}${fmt(p.amount)}</td></tr>`).join("");
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Tutorial Statement</title><style>body{font-family:'Segoe UI',Arial,sans-serif;padding:20px}table{width:100%;border-collapse:collapse;font-size:12px;margin-top:14px}th{background:#0a192f;color:#fff;padding:8px;text-align:left}td{padding:8px;border-bottom:1px solid #e2e8f0}@media print{.no-print{display:none!important}}</style></head><body>
      <div style="display:flex;justify-content:space-between;align-items:center"><div><h2>${_esc(cfg.schoolName)} — Tutorial Candidate Statement</h2><p style="font-size:12px;color:#64748b">${_esc(s.firstName)} ${_esc(s.lastName)} (${_esc(s.regNo)}) &bull; ${_esc(s.tutorialClass)}</p></div><button class="no-print" onclick="window.print()" style="padding:8px 16px;background:#0a192f;color:#fff;border:none;border-radius:6px;cursor:pointer">Print</button></div>
      <div style="margin:12px 0;font-size:13px"><b>Total Paid:</b> ${cur}${fmt(bal.totalPaid)} &nbsp;|&nbsp; <b>Months Cleared:</b> ${paidCount}/${expectedCount} &nbsp;|&nbsp; <b>Balance Due:</b> <span style="color:#dc2626">${cur}${fmt(dueAmt)}</span></div>
      <table><thead><tr><th>Date</th><th>Receipt No</th><th>Category</th><th>Months</th><th style="text-align:right">Amount</th></tr></thead><tbody>${rows || '<tr><td colspan="5" style="text-align:center;padding:16px;color:#94a3b8">No payments yet.</td></tr>'}</tbody></table></body></html>`;
    printHtmlDocument(html, `Tutorial_Statement_${s.regNo}`);
  }

  function printTutorialMonthlyNotice(classFilter = "All") {
    const cfg = getCfg();
    const cur = cfg.currency || "₦";
    const students = OJSchoolsDB.getTutorialStudents({ ...(classFilter && classFilter !== "All" ? { class: classFilter } : {}), status: "Active" });
    const debtors = students.map(s => OJSchoolsDB.getTutorialStudentBalance(s.id)).filter(b => b && b.totalMonthlyDue > 0);
    if (!debtors.length) return alert("All active tutorial candidates are up to date on monthly tuition!");
    const rows = debtors.map(b => `<tr><td><b>${_esc(b.student.firstName)} ${_esc(b.student.lastName)}</b></td><td>${_esc(b.student.tutorialClass)}</td><td>${_esc((b.monthsUnpaid || []).map(m => m.shortLabel).join(", "))}</td><td style="text-align:right;color:#dc2626;font-weight:700">${cur}${fmt(b.totalMonthlyDue)}</td></tr>`).join("");
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Tutorial Defaulters Notice</title><style>body{font-family:'Segoe UI',Arial,sans-serif;padding:20px}table{width:100%;border-collapse:collapse;font-size:12px;margin-top:12px}th{background:#dc2626;color:#fff;padding:8px;text-align:left}td{padding:8px;border-bottom:1px solid #e2e8f0}@media print{.no-print{display:none!important}}</style></head><body>
      <div style="display:flex;justify-content:space-between;align-items:center"><h2>${_esc(cfg.schoolName)} — Tutorial Monthly Tuition Defaulters</h2><button class="no-print" onclick="window.print()" style="padding:8px 16px;background:#dc2626;color:#fff;border:none;border-radius:6px;cursor:pointer">Print</button></div>
      <table><thead><tr><th>Candidate</th><th>Program</th><th>Unpaid Months</th><th style="text-align:right">Outstanding</th></tr></thead><tbody>${rows}</tbody></table></body></html>`;
    printHtmlDocument(html, `Tutorial_Defaulters_${classFilter}`);
  }

  function printStakeholdersRevenueReport(timeframe) {
    const cfg = getCfg();
    const cur = cfg.currency || "₦";
    const summary = OJSchoolsDB.getTutorialSummary();
    const regSum = OJSchoolsDB.getFinancialSummary();
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Stakeholders Revenue Report</title><style>body{font-family:'Segoe UI',Arial,sans-serif;padding:24px;color:#0f172a}.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin:16px 0}.card{border:1px solid #e2e8f0;padding:14px;border-radius:8px;background:#f8fafc}@media print{.no-print{display:none!important}}</style></head><body>
      <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #0a192f;padding-bottom:10px"><div><h2>${_esc(cfg.schoolName)} — Stakeholders Revenue Sharing &amp; Division Report</h2><p style="font-size:12px;color:#64748b">Generated ${new Date().toLocaleString("en-GB")}</p></div><button class="no-print" onclick="window.print()" style="padding:8px 16px;background:#0a192f;color:#fff;border:none;border-radius:6px;cursor:pointer">Print</button></div>
      <div class="grid">
        <div class="card"><small>TOTAL TUTORIAL REVENUE</small><div style="font-size:18px;font-weight:900;color:#059669">${cur}${fmt(summary.totalStakeholdersRevenue)}</div></div>
        <div class="card"><small>JSS 3 BECE STREAM</small><div style="font-size:18px;font-weight:900">${cur}${fmt(summary.jss3Revenue)}</div></div>
        <div class="card"><small>SS 3 WAEC STREAM</small><div style="font-size:18px;font-weight:900">${cur}${fmt(summary.ss3Revenue)}</div></div>
      </div>
      <p style="font-size:13px"><b>Main School Tuition Revenue:</b> ${cur}${fmt(regSum.totalIncome || 0)} &nbsp;|&nbsp; <b>Combined Consolidated School Revenue:</b> <span style="color:#059669;font-weight:800">${cur}${fmt((regSum.totalIncome || 0) + (summary.totalStakeholdersRevenue || 0))}</span></p>
      </body></html>`;
    printHtmlDocument(html, "Stakeholders_Revenue_Report");
  }

  return {
    getDateRange,
    printReceipt,
    printStudentStatement,
    printClearancePass,
    print5PerA4ClearancePasses,
    printExamClearancePasses,
    printReminderNotice,
    printBatchReminderNotices,
    printFeeReminders,
    printDebtorsReport,
    printDebtorsList,
    exportDebtorsCSV,
    downloadDebtorsCSV,
    exportLearnersCSV,
    exportPaymentsCSV,
    downloadPaymentsCSV,
    exportExpensesCSV,
    downloadExpensesCSV,
    printPLStatement,
    printLedgerStatement,
    printOverviewStatement,
    downloadCategoryClassReport,
    printExpensesStatement,
    printClassRecords,
    printClearedStudentsList,
    downloadClearedStudentsCSV,
    printSalaryReport,
    printStaffLoanStatement,
    printFeeNotices,
    printTutorialReceipt,
    printTutorialStudentStatement,
    printTutorialMonthlyNotice,
    printStakeholdersRevenueReport,
    triggerDownload
  };
})();

if (typeof window !== "undefined") {
  window.OJSchoolsReports = OJSchoolsReports;
  window.RichVineReports = OJSchoolsReports; // Interoperability alias
}
