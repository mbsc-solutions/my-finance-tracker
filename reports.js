
function reportMoney(value) {
  return "₹" + Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function reportRound(value) {
  return Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;
}

function reportEscape(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[ch]);
}

function reportDateKey(value) {
  if (!value) return "";

  const str = String(value).trim();
  let match = str.match(/^(\d{4})-(\d{2})-(\d{2})/);

  if (match) return `${match[1]}-${match[2]}-${match[3]}`;

  match = str.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);

  if (match) {
    return `${match[3]}-${match[2].padStart(2, "0")}-${match[1].padStart(2, "0")}`;
  }

  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) return "";

  return [
    parsed.getFullYear(),
    String(parsed.getMonth() + 1).padStart(2, "0"),
    String(parsed.getDate()).padStart(2, "0")
  ].join("-");
}

function reportToday() {
  const now = new Date();

  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0")
  ].join("-");
}

function reportShowFilters() {
  const type = document.getElementById("reportType").value;

  document.getElementById("dailyReportFilter").style.display =
    type === "daily" ? "block" : "none";

  document.getElementById("monthlyReportFilter").style.display =
    type === "monthly" ? "block" : "none";

  document.getElementById("yearlyReportFilter").style.display =
    type === "yearly" ? "block" : "none";
}

// SVG PIE CHART
function reportPieChart(values) {
  const colors = ["#2878df", "#20ad82", "#e5a52d", "#925bd4"];
  const total = values.reduce((sum, item) => sum + item.amount, 0);

  if (total <= 0) {
    return `<p class="empty">No income allocation data for this period.</p>`;
  }

  let angle = -90;

  const paths = values.map((item, index) => {
    const percentage = item.amount / total;
    const nextAngle = angle + percentage * 360;

    const x1 = 100 + 85 * Math.cos(angle * Math.PI / 180);
    const y1 = 100 + 85 * Math.sin(angle * Math.PI / 180);
    const x2 = 100 + 85 * Math.cos(nextAngle * Math.PI / 180);
    const y2 = 100 + 85 * Math.sin(nextAngle * Math.PI / 180);

    const largeArc = percentage > 0.5 ? 1 : 0;

    const path = `
      <path d="M 100 100 L ${x1} ${y1}
      A 85 85 0 ${largeArc} 1 ${x2} ${y2} Z"
      fill="${colors[index]}"/>
    `;

    angle = nextAngle;
    return path;
  }).join("");

  const legend = values.map((item, index) => `
    <div class="legend-row">
      <span class="legend-dot" style="background:${colors[index]}"></span>
      <span>${reportEscape(item.name)} (${item.percent}%)</span>
      <strong>${reportMoney(item.amount)}</strong>
    </div>
  `).join("");

  return `
    <div class="pie-layout">
      <svg viewBox="0 0 200 200" class="pie-svg">
        ${paths}
        <circle cx="100" cy="100" r="43" fill="white"/>
        <text x="100" y="96" text-anchor="middle" font-size="11" fill="#333">Total Income</text>
        <text x="100" y="113" text-anchor="middle" font-size="12" font-weight="bold" fill="#111">${total.toLocaleString("en-IN", { maximumFractionDigits: 0 })}</text>
      </svg>
      <div class="pie-legend">${legend}</div>
    </div>
  `;
}

// MONTHLY INCOME VS EXPENSES BAR CHART
function reportMonthlyChart(transactions, year) {
  const months = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
  ];

  const monthly = months.map(name => ({
    name,
    income: 0,
    expenses: 0
  }));

  transactions.forEach(item => {
    const date = reportDateKey(item.date);
    if (!date || !date.startsWith(String(year) + "-")) return;

    const monthIndex = Number(date.slice(5, 7)) - 1;
    if (monthIndex < 0 || monthIndex > 11) return;

    const amount = Number(item.amount) || 0;
    const type = String(item.type || "").toLowerCase();

    if (type === "income") monthly[monthIndex].income += amount;
    if (type === "expense") monthly[monthIndex].expenses += amount;
  });

  const maxValue = Math.max(
    1,
    ...monthly.map(item => Math.max(item.income, item.expenses))
  );

  const chartWidth = 720;
  const chartHeight = 250;
  const top = 20;
  const bottom = 205;
  const usableHeight = bottom - top;
  const groupWidth = 55;

  const bars = monthly.map((item, index) => {
    const x = 48 + index * groupWidth;
    const incomeHeight = item.income / maxValue * usableHeight;
    const expenseHeight = item.expenses / maxValue * usableHeight;

    return `
      <rect x="${x}" y="${bottom - incomeHeight}"
        width="17" height="${Math.max(0, incomeHeight)}"
        fill="#218bca" rx="3">
        <title>${item.name} Income: ${reportMoney(item.income)}</title>
      </rect>

      <rect x="${x + 19}" y="${bottom - expenseHeight}"
        width="17" height="${Math.max(0, expenseHeight)}"
        fill="#e36c62" rx="3">
        <title>${item.name} Expenses: ${reportMoney(item.expenses)}</title>
      </rect>

      <text x="${x + 18}" y="226" text-anchor="middle"
        font-size="11" fill="#444">${item.name}</text>
    `;
  }).join("");

  return `
    <div class="chart-legend">
      <span><i style="background:#218bca"></i>Income</span>
      <span><i style="background:#e36c62"></i>Expenses</span>
    </div>
    <svg viewBox="0 0 ${chartWidth} ${chartHeight}" class="bar-svg">
      <line x1="35" y1="${bottom}" x2="710" y2="${bottom}" stroke="#aaa"/>
      ${bars}
    </svg>
  `;
}

function reportGenerate() {
  const type = document.getElementById("reportType").value;

  let selected = "";

  if (type === "daily") {
    selected = document.getElementById("reportDate").value;
  } else if (type === "monthly") {
    selected = document.getElementById("reportMonth").value;
  } else {
    selected = document.getElementById("reportYear").value;
  }

  if (!selected) {
    alert("Please select a report date, month or year.");
    return;
  }

  const transactions = Array.isArray(data.transactions)
    ? data.transactions
    : [];

  const filtered = transactions.filter(item => {
    const date = reportDateKey(item.date);
    if (!date) return false;

    if (type === "daily") return date === selected;
    if (type === "monthly") return date.startsWith(selected + "-");

    return date.startsWith(String(selected) + "-");
  });

  let income = 0;
  let expenses = 0;

  filtered.forEach(item => {
    const amount = Number(item.amount) || 0;
    const transactionType = String(item.type || "").toLowerCase();

    if (transactionType === "income") income += amount;
    if (transactionType === "expense") expenses += amount;
  });

  income = reportRound(income);
  expenses = reportRound(expenses);

  const net = reportRound(income - expenses);

  // Income allocation based on your configured percentages
  const allocation = [
    { name: "Personal – SBI", percent: 50, amount: reportRound(income * 0.50) },
    { name: "Savings – IPPB", percent: 20, amount: reportRound(income * 0.20) },
    { name: "Emergency – IPPB", percent: 20, amount: reportRound(income * 0.20) },
    { name: "Jar – On Payment", percent: 10, amount: reportRound(income * 0.10) }
  ];

  // Current account balances
  const parts = data.parts || {};

  const partRows = [
    ["Personal – SBI", parts.personal],
    ["Savings – IPPB", parts.saving],
    ["Emergency – IPPB", parts.emergency],
    ["Jar – On Payment", parts.jar]
  ];

  // CURRENT PAYABLES
  const payables = Array.isArray(data.payables) ? data.payables : [];

  const payableOutstanding = reportRound(payables.reduce(
    (sum, item) => sum + Math.max(
      0,
      Number(item.total || 0) - Number(item.paid || 0)
    ),
    0
  ));

  const payableRows = payables.map(item => {
    const outstanding = Math.max(
      0,
      Number(item.total || 0) - Number(item.paid || 0)
    );

    return `
      <tr>
        <td>${reportEscape(item.name)}</td>
        <td>${reportEscape(item.dueDate || "-")}</td>
        <td>${reportMoney(item.total)}</td>
        <td>${reportMoney(item.paid)}</td>
        <td><strong>${reportMoney(outstanding)}</strong></td>
      </tr>
    `;
  }).join("");

  // CURRENT LOANS
  const loans = Array.isArray(data.loans) ? data.loans : [];

  let loanPrincipal = 0;
  let loanInterest = 0;

  const loanRows = loans.map(loan => {
    const principal = Number(loan.principal) || 0;

    const interest = typeof loanInterestDue === "function"
      ? loanInterestDue(loan)
      : Number(loan.pendingInterest || 0);

    const total = reportRound(principal + interest);

    loanPrincipal += principal;
    loanInterest += interest;

    return `
      <tr>
        <td>${reportEscape(loan.customer)}</td>
        <td>${reportEscape(loan.givenDate || "-")}</td>
        <td>${reportEscape(loan.dueDate || "-")}</td>
        <td>${Number(loan.rate || 0)}%</td>
        <td>${reportMoney(principal)}</td>
        <td>${reportMoney(interest)}</td>
        <td><strong>${reportMoney(total)}</strong></td>
      </tr>
    `;
  }).join("");

  loanPrincipal = reportRound(loanPrincipal);
  loanInterest = reportRound(loanInterest);

  const totalReceivable = reportRound(loanPrincipal + loanInterest);

  // LOAN PAYMENT HISTORY
  const loanPaymentRows = loans.flatMap(loan =>
    (Array.isArray(loan.payments) ? loan.payments : []).map(payment => `
      <tr>
        <td>${reportEscape(loan.customer)}</td>
        <td>${payment.type === "principal" ? "Principal" : "Interest"}</td>
        <td>${reportEscape(payment.date)}</td>
        <td>${reportMoney(payment.amount)}</td>
      </tr>
    `)
  ).join("");

  // PAYABLE PAYMENT HISTORY
  const payablePaymentRows = payables.flatMap(item =>
    (Array.isArray(item.payments) ? item.payments : []).map(payment => `
      <tr>
        <td>${reportEscape(item.name)}</td>
        <td>${reportEscape(payment.date)}</td>
        <td>${reportMoney(payment.amount)}</td>
      </tr>
    `)
  ).join("");

  const reportLabel =
    type === "daily" ? "Daily Report – " + selected :
    type === "monthly" ? "Monthly Report – " + selected :
    "Yearly Report – " + selected;

  const transactionRows = filtered.length
  ? [...filtered].reverse().map(item => {
      let details = "";

      if (item.type === "Income") {
        details = "Source: " + (item.source || "Not specified");
      }

      else if (item.type === "Expense") {
        const deductions = Object.entries(item.deductions || {})
          .filter(([, value]) => Number(value) > 0)
          .map(([part, value]) => {
            const names = {
              personal: "Personal",
              saving: "Savings",
              emergency: "Emergency",
              jar: "Jar"
            };

            return (names[part] || part) + ": " + reportMoney(value);
          })
          .join(" | ");

        details =
          "Purpose: " + (item.purpose || "Not specified") +
          (deductions ? " | " + deductions : "");
      }

      else if (item.type === "Transfer") {
        details = "From: " + (item.from || "") +
          " | To: " + (item.to || "");
      }

      return `
        <tr>
          <td>${reportEscape(item.type || "Transaction")}</td>
          <td>${reportEscape(item.date || "")}</td>
          <td>${reportEscape(details)}</td>
          <td>${reportMoney(item.amount)}</td>
        </tr>
      `;
    }).join("")
  : `<tr><td colspan="4">No transactions found for this period.</td></tr>`;

  // For daily/monthly reports, show the monthly chart for the selected year.
  const chartYear = selected.slice(0, 4);
// SEPARATE INCOME, EXPENSE AND TRANSFER DETAILS

const incomeRows = [...filtered]
  .filter(item => item.type === "Income")
  .reverse()
  .map(item => `
    <tr>
      <td>${reportEscape(item.date || "")}</td>
      <td>${reportEscape(item.source || "Not specified")}</td>
      <td>${reportMoney(item.amount)}</td>
    </tr>
  `).join("");

const expenseRows = [...filtered]
  .filter(item => item.type === "Expense")
  .reverse()
  .map(item => {
    const deductions = Object.entries(item.deductions || {})
      .filter(([, value]) => Number(value) > 0)
      .map(([part, value]) => {
        const names = {
          personal: "Personal",
          saving: "Savings",
          emergency: "Emergency",
          jar: "Jar"
        };

        return (names[part] || part) + ": " + reportMoney(value);
      })
      .join(" | ");

    return `
      <tr>
        <td>${reportEscape(item.date || "")}</td>
        <td>${reportEscape(item.purpose || "Not specified")}</td>
        <td>${reportEscape(deductions)}</td>
        <td>${reportMoney(item.amount)}</td>
      </tr>
    `;
  }).join("");

const transferRows = [...filtered]
  .filter(item => item.type === "Transfer")
  .reverse()
  .map(item => `
    <tr>
      <td>${reportEscape(item.date || "")}</td>
      <td>${reportEscape(item.from || "")}</td>
      <td>${reportEscape(item.to || "")}</td>
      <td>${reportMoney(item.amount)}</td>
    </tr>
  `).join("");
  const results = document.getElementById("reportResults");

  results.innerHTML = `
    <div class="report-screen">
      <div class="report-heading">
        <div>
          <h2>MY FINANCE TRACKER</h2>
          <p>Professional Financial Report</p>
        </div>
        <div class="report-period">${reportEscape(reportLabel)}</div>
      </div>

      <div class="report-cards">
        <div class="report-card income-card">
          <span>Total Income</span>
          <strong>${reportMoney(income)}</strong>
        </div>
        <div class="report-card expense-card">
          <span>Total Expenses</span>
          <strong>${reportMoney(expenses)}</strong>
        </div>
        <div class="report-card net-card">
          <span>Net Amount</span>
          <strong>${reportMoney(net)}</strong>
        </div>
      </div>

      <h3>Income Allocation – Pie Chart</h3>
      ${reportPieChart(allocation)}

      <h3>Monthly Income vs Expenses – ${reportEscape(chartYear)}</h3>
      ${reportMonthlyChart(transactions, chartYear)}

      <h3>Current Allocation Balances</h3>
      <div class="report-table-wrap">
        <table class="report-table">
          <thead><tr><th>Account / Part</th><th>Current Balance</th></tr></thead>
          <tbody>
            ${partRows.map(row => `
              <tr>
                <td>${reportEscape(row[0])}</td>
                <td>${reportMoney(row[1])}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>

      <h3>Loan Outstanding & Interest Details</h3>
      <div class="report-cards">
        <div class="report-card">
          <span>Principal Outstanding</span>
          <strong>${reportMoney(loanPrincipal)}</strong>
        </div>
        <div class="report-card">
          <span>Interest Pending</span>
          <strong>${reportMoney(loanInterest)}</strong>
        </div>
        <div class="report-card">
          <span>Total Receivable</span>
          <strong>${reportMoney(totalReceivable)}</strong>
        </div>
      </div>

      <div class="report-table-wrap">
        <table class="report-table">
          <thead>
            <tr>
              <th>Customer</th><th>Given Date</th><th>Due Date</th>
              <th>Rate</th><th>Principal</th><th>Interest</th><th>Total</th>
            </tr>
          </thead>
          <tbody>
            ${loanRows || `<tr><td colspan="7">No loans recorded.</td></tr>`}
          </tbody>
        </table>
      </div>

      <h4>Loan Payment History</h4>
      <div class="report-table-wrap">
        <table class="report-table">
          <thead><tr><th>Customer</th><th>Payment Type</th><th>Date</th><th>Amount</th></tr></thead>
          <tbody>
            ${loanPaymentRows || `<tr><td colspan="4">No loan payments recorded.</td></tr>`}
          </tbody>
        </table>
      </div>

      <h3>Payables Outstanding</h3>
      <div class="report-cards">
        <div class="report-card">
          <span>Total Payables Outstanding</span>
          <strong>${reportMoney(payableOutstanding)}</strong>
        </div>
      </div>

      <div class="report-table-wrap">
        <table class="report-table">
          <thead>
            <tr>
              <th>Name</th><th>Due Date</th><th>Total</th><th>Paid</th><th>Outstanding</th>
            </tr>
          </thead>
          <tbody>
            ${payableRows || `<tr><td colspan="5">No payables recorded.</td></tr>`}
          </tbody>
        </table>
      </div>

      <h4>Payable Payment History</h4>
      <div class="report-table-wrap">
        <table class="report-table">
          <thead><tr><th>Name</th><th>Payment Date</th><th>Amount</th></tr></thead>
          <tbody>
            ${payablePaymentRows || `<tr><td colspan="3">No payable payments recorded.</td></tr>`}
          </tbody>
        </table>
      </div>

      <h3>Income Details</h3>
<div class="report-table-wrap">
  <table class="report-table">
    <thead>
      <tr>
        <th>Date</th>
        <th>Income Source</th>
        <th>Amount</th>
      </tr>
    </thead>
    <tbody>
      ${incomeRows || `<tr><td colspan="3">No income found for this period.</td></tr>`}
    </tbody>
  </table>
</div>

<h3>Expense Details</h3>
<div class="report-table-wrap">
  <table class="report-table">
    <thead>
      <tr>
        <th>Date</th>
        <th>Expense Purpose</th>
        <th>Deducted From</th>
        <th>Amount</th>
      </tr>
    </thead>
    <tbody>
      ${expenseRows || `<tr><td colspan="4">No expenses found for this period.</td></tr>`}
    </tbody>
  </table>
</div>

<h3>Transfer Details</h3>
<div class="report-table-wrap">
  <table class="report-table">
    <thead>
      <tr>
        <th>Date</th>
        <th>From</th>
        <th>To</th>
        <th>Amount</th>
      </tr>
    </thead>
    <tbody>
      ${transferRows || `<tr><td colspan="4">No transfers found for this period.</td></tr>`}
    </tbody>
  </table>
</div>

      <p class="report-note">
        Note: Daily / Monthly / Yearly income and expense totals use the selected period.
        Account balances, loan outstanding and payable outstanding show current values.
      </p>

      <div class="report-actions">
        <button type="button" id="reportPrintButton">Print Preview / Save as PDF</button>
      </div>
    </div>
  `;

  document.getElementById("reportPrintButton").addEventListener("click", reportPrint);
}

// PRINT PREVIEW / SAVE AS PDF
function reportPrint() {
  const report = document.querySelector("#reportResults .report-screen");

  if (!report) {
    alert("Please generate a report first.");
    return;
  }

  const printWindow = window.open("", "_blank");

  if (!printWindow) {
    alert("Please allow pop-ups for this website and try again.");
    return;
  }

  const printStyles = `
    <style>
      @page {
        size: A4;
        margin: 12mm;
      }

      * {
        box-sizing: border-box;
      }

      body {
        font-family: Arial, sans-serif;
        color: #202938;
        background: white;
        margin: 0;
        font-size: 11px;
      }

      h2 {
        font-size: 23px;
        margin: 0 0 5px;
        color: #13233b;
      }

      h3 {
        font-size: 15px;
        margin: 23px 0 10px;
        padding-bottom: 6px;
        border-bottom: 2px solid #dce4ee;
        color: #17365d;
        page-break-after: avoid;
      }

      h4 {
        font-size: 12px;
        margin: 16px 0 8px;
        color: #17365d;
      }

      p {
        line-height: 1.5;
      }

      .report-heading {
        display: flex;
        justify-content: space-between;
        align-items: center;
        border-bottom: 3px solid #17365d;
        padding-bottom: 12px;
        margin-bottom: 15px;
      }

      .report-heading p {
        margin: 0;
        color: #68778b;
      }

      .report-period {
        font-weight: bold;
        text-align: right;
      }

      .report-cards {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 9px;
        margin: 12px 0;
      }

      .report-card {
        border: 1px solid #dce4ee;
        border-radius: 7px;
        padding: 11px;
        background: #f6f8fb;
        page-break-inside: avoid;
      }

      .report-card span {
        display: block;
        font-size: 10px;
        color: #68778b;
        margin-bottom: 7px;
      }

      .report-card strong {
        font-size: 14px;
        color: #142c4b;
      }

      .income-card strong { color: #16875f; }
      .expense-card strong { color: #c84e4e; }
      .net-card strong { color: #235eae; }

      .pie-layout {
        display: flex;
        align-items: center;
        gap: 25px;
        margin: 12px 0;
        page-break-inside: avoid;
      }

      .pie-svg {
        width: 165px;
        height: 165px;
        flex: 0 0 165px;
      }

      .pie-legend {
        flex: 1;
      }

      .legend-row {
        display: flex;
        align-items: center;
        gap: 7px;
        margin: 8px 0;
      }

      .legend-row strong {
        margin-left: auto;
      }

      .legend-dot {
        width: 10px;
        height: 10px;
        border-radius: 50%;
        flex: 0 0 10px;
      }

      .chart-legend {
        display: flex;
        gap: 18px;
        margin: 10px 0;
      }

      .chart-legend span {
        display: flex;
        align-items: center;
        gap: 6px;
      }

      .chart-legend i {
        width: 10px;
        height: 10px;
        display: inline-block;
      }

      .bar-svg {
        width: 100%;
        height: auto;
        max-height: 260px;
      }

      .report-table-wrap {
        width: 100%;
        overflow: visible;
      }

      .report-table {
        width: 100%;
        border-collapse: collapse;
        margin: 8px 0 15px;
        font-size: 9px;
      }

      .report-table th {
        background: #eaf0f7;
        color: #183553;
        font-weight: bold;
      }

      .report-table th,
      .report-table td {
        border: 1px solid #dce3ec;
        padding: 7px 6px;
        text-align: left;
        overflow-wrap: anywhere;
      }

      .report-table tr {
        page-break-inside: avoid;
      }

      .report-note {
        border-top: 1px solid #dce3ec;
        padding-top: 10px;
        color: #66758a;
        font-size: 9px;
      }

      .report-actions {
        display: none !important;
      }

      .empty {
        color: #68778b;
      }

      @media print {
        body {
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }
      }
    </style>
  `;

  printWindow.document.open();
  printWindow.document.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>MY FINANCE TRACKER - Financial Report</title>
        <meta charset="UTF-8">
        ${printStyles}
      </head>
      <body>
        ${report.outerHTML}
        <script>
          window.onload = function() {
            setTimeout(function() {
              window.print();
            }, 500);
          };
        <\/script>
      </body>
    </html>
  `);

  printWindow.document.close();
}

// EVENTS
document.getElementById("reportType").addEventListener("change", reportShowFilters);

document.getElementById("generateReport").addEventListener("click", reportGenerate);

document.getElementById("reportDate").value = reportToday();
document.getElementById("reportMonth").value = reportToday().slice(0, 7);
document.getElementById("reportYear").value = reportToday().slice(0, 4);

reportShowFilters();
