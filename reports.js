
function reportMoney(value) {
  return "₹" + Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function reportEscape(value) {
  return String(value).replace(/[&<>"']/g, ch => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[ch]);
}

// Supports YYYY-MM-DD, DD-MM-YYYY and DD/MM/YYYY.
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

    if (transactionType === "income") {
      income += amount;
    } else if (transactionType === "expense") {
      expenses += amount;
    }
  });

  income = Math.round(income * 100) / 100;
  expenses = Math.round(expenses * 100) / 100;

  const net = Math.round((income - expenses) * 100) / 100;

  const parts = data.parts || {};

  const partRows = [
    ["Personal – SBI", parts.personal],
    ["Savings – IPPB", parts.saving],
    ["Emergency – IPPB", parts.emergency],
    ["Jar – On Payment", parts.jar]
  ];

  const payables = Array.isArray(data.payables) ? data.payables : [];

  const payableOutstanding = payables.reduce(
    (sum, item) => sum + Math.max(0, Number(item.total) - Number(item.paid)),
    0
  );

  const loans = Array.isArray(data.loans) ? data.loans : [];

  let loanPrincipal = 0;
  let loanInterest = 0;

  loans.forEach(loan => {
    loanPrincipal += Number(loan.principal) || 0;

    if (typeof loanInterestDue === "function") {
      loanInterest += loanInterestDue(loan);
    }
  });

  const totalReceivable = loanPrincipal + loanInterest;

  const reportLabel =
    type === "daily" ? "Date: " + selected :
    type === "monthly" ? "Month: " + selected :
    "Year: " + selected;

  const transactionRows = filtered.length
    ? [...filtered].reverse().map(item => `
        <tr>
          <td>${reportEscape(item.type || "Transaction")}</td>
          <td>${reportEscape(item.date || "")}</td>
          <td>${reportMoney(item.amount)}</td>
        </tr>
      `).join("")
    : '<tr><td colspan="3">No transactions found for this period.</td></tr>';

  document.getElementById("reportResults").innerHTML = `
    <p style="color:var(--muted);margin-bottom:15px">
      ${reportEscape(reportLabel)}
    </p>

    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px">
      <div style="background:var(--panel-light);padding:14px;border-radius:9px">
        <p>Income</p>
        <strong style="color:#20bd83">${reportMoney(income)}</strong>
      </div>

      <div style="background:var(--panel-light);padding:14px;border-radius:9px">
        <p>Expenses</p>
        <strong style="color:#ff7777">${reportMoney(expenses)}</strong>
      </div>

      <div style="background:var(--panel-light);padding:14px;border-radius:9px">
        <p>Net Amount</p>
        <strong>${reportMoney(net)}</strong>
      </div>
    </div>

    <h3 style="margin-top:20px;margin-bottom:10px">Current Allocation Balances</h3>

    <div style="overflow-x:auto">
      <table style="width:100%;border-collapse:collapse">
        <tbody>
          ${partRows.map(row => `
            <tr style="border-bottom:1px solid var(--border)">
              <td style="padding:10px">${row[0]}</td>
              <td style="padding:10px;text-align:right">${reportMoney(row[1])}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>

    <h3 style="margin-top:20px;margin-bottom:10px">Current Outstanding Summary</h3>

    <p>Payables Pending: <strong>${reportMoney(payableOutstanding)}</strong></p>
    <p>Customer Principal Receivable: <strong>${reportMoney(loanPrincipal)}</strong></p>
    <p>Customer Interest Pending: <strong>${reportMoney(loanInterest)}</strong></p>
    <p>Total Loan Receivable: <strong>${reportMoney(totalReceivable)}</strong></p>

    <h3 style="margin-top:20px;margin-bottom:10px">Transaction Details</h3>

    <div style="overflow-x:auto">
      <table style="width:100%;border-collapse:collapse">
        <thead>
          <tr style="border-bottom:1px solid var(--border)">
            <th style="padding:10px;text-align:left">Type</th>
            <th style="padding:10px;text-align:left">Date</th>
            <th style="padding:10px;text-align:right">Amount</th>
          </tr>
        </thead>
        <tbody>${transactionRows}</tbody>
      </table>
    </div>
  `;
}

document.getElementById("reportType").addEventListener("change", reportShowFilters);

document.getElementById("generateReport").addEventListener("click", reportGenerate);

document.getElementById("reportDate").value = reportToday();
document.getElementById("reportMonth").value = reportToday().slice(0, 7);
document.getElementById("reportYear").value = reportToday().slice(0, 4);

reportShowFilters();
