
if (!Array.isArray(data.loans)) {
  data.loans = [];
}

function loanRound(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function loanMoney(value) {
  return "₹" + Number(value).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function loanEscape(value) {
  return String(value).replace(/[&<>"']/g, ch => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[ch]);
}

function loanDateDays(fromDate, toDate) {
  const from = new Date(fromDate + "T00:00:00Z");
  const to = new Date(toDate + "T00:00:00Z");

  return Math.max(0, Math.floor((to - from) / 86400000));
}

function loanToday() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

// Interest = Principal × Monthly Rate × Days / 30
function loanInterest(principal, rate, days) {
  return loanRound(principal * (rate / 100) * (days / 30));
}

function loanInterestDue(loan, asOfDate = loanToday()) {
  const days = loanDateDays(loan.lastAccrualDate, asOfDate);

  const newInterest = loanInterest(
    loan.principal,
    loan.rate,
    days
  );

  return loanRound(loan.pendingInterest + newInterest);
}

function renderLoans() {
  const list = document.getElementById("loansList");
  const select = document.getElementById("loanSelect");

  if (!list || !select) return;

  const today = loanToday();

  const activeLoans = data.loans.filter(loan =>
    loan.principal > 0 || loanInterestDue(loan) > 0
  );

  select.innerHTML = '<option value="">Select customer</option>' +
    activeLoans.map(loan => `
      <option value="${loanEscape(loan.id)}">
        ${loanEscape(loan.customer)} — ${loanMoney(loan.principal)} Principal
      </option>
    `).join("");

  if (data.loans.length === 0) {
    list.innerHTML = '<p style="color:var(--muted)">No customer loans added yet.</p>';
    return;
  }

  list.innerHTML = [...data.loans].reverse().map(loan => {
    const interest = loanInterestDue(loan);
    const total = loanRound(loan.principal + interest);
    const monthly = loanRound(loan.principal * loan.rate / 100);
    const daily = loanRound(monthly / 30);
    const overdueDays = today > loan.dueDate
      ? loanDateDays(loan.dueDate, today)
      : 0;

    const history = (loan.payments || []).length
      ? [...loan.payments].reverse().map(payment => `
          <div style="border-top:1px solid var(--border);padding-top:8px;margin-top:8px;font-size:13px">
            <strong>${payment.type === "principal" ? "Principal Payment" : "Interest Payment"}</strong>
            <p>Amount: ${loanMoney(payment.amount)}</p>
            <p>Date: ${loanEscape(payment.date)}</p>
            <p>Principal after payment: ${loanMoney(payment.principalAfter)}</p>
            <p>Interest pending after payment: ${loanMoney(payment.interestAfter)}</p>
          </div>
        `).join("")
      : '<p style="color:var(--muted);font-size:12px">No payments recorded.</p>';

    return `
      <div style="background:var(--panel-light);border:1px solid var(--border);border-radius:10px;padding:15px;margin-bottom:12px">
        <strong>${loanEscape(loan.customer)}</strong>
        <p style="color:var(--muted);font-size:12px;margin-top:5px">
          ${loan.mobile ? "Mobile: " + loanEscape(loan.mobile) : "Mobile not provided"}
        </p>

        <div style="border-top:1px solid var(--border);margin-top:10px;padding-top:10px">
          <p>Original Principal: ${loanMoney(loan.originalPrincipal)}</p>
          <p>Current Principal: <strong>${loanMoney(loan.principal)}</strong></p>
          <p>Monthly Rate: ${loan.rate}%</p>
          <p>Monthly Interest: ${loanMoney(monthly)}</p>
          <p>Daily Interest: ${loanMoney(daily)}</p>
          <p>Interest Pending: <strong>${loanMoney(interest)}</strong></p>
          <p>Due Date: ${loanEscape(loan.dueDate)}</p>
          <p>Overdue Days: ${overdueDays}</p>
          <p style="margin-top:10px;font-size:17px">
            <strong>Total Receivable: ${loanMoney(total)}</strong>
          </p>
          <p style="color:var(--muted);font-size:12px">
            Interest calculated up to: ${today}
          </p>
        </div>

        <div style="border-top:1px solid var(--border);margin-top:12px;padding-top:10px">
          <strong style="font-size:13px">Payment History</strong>
          ${history}
        </div>
      </div>
    `;
  }).join("");
}

document.getElementById("loanForm").addEventListener("submit", function(event) {
  event.preventDefault();

  const customer = document.getElementById("loanCustomer").value.trim();
  const mobile = document.getElementById("loanMobile").value.trim();
  const principal = loanRound(Number(document.getElementById("loanPrincipal").value));
  const rate = Number(document.getElementById("loanRate").value);
  const givenDate = document.getElementById("loanDate").value;
  const dueDate = document.getElementById("loanDueDate").value;

  if (!customer || !Number.isFinite(principal) || principal <= 0 ||
      !Number.isFinite(rate) || rate < 0 || !givenDate || !dueDate ||
      dueDate < givenDate) {
    alert("Please enter valid loan details. Due date cannot be before loan date.");
    return;
  }

  data.loans.push({
    id: Date.now().toString() + Math.random().toString(36).slice(2),
    customer,
    mobile,
    originalPrincipal: principal,
    principal,
    rate,
    givenDate,
    dueDate,
    lastAccrualDate: givenDate,
    pendingInterest: 0,
    payments: []
  });

  saveData();
  renderLoans();
  this.reset();

  alert("Loan added successfully.");
});

document.getElementById("loanPaymentForm").addEventListener("submit", function(event) {
  event.preventDefault();

  const id = document.getElementById("loanSelect").value;
  const type = document.getElementById("loanPaymentType").value;
  const amount = loanRound(Number(document.getElementById("loanPaymentAmount").value));
  const paymentDate = document.getElementById("loanPaymentDate").value;

  const loan = data.loans.find(item => item.id === id);

  if (!loan) {
    alert("Please select a customer.");
    return;
  }

  if (!Number.isFinite(amount) || amount <= 0 || !paymentDate) {
    alert("Please enter a valid payment amount and date.");
    return;
  }

  if (paymentDate < loan.lastAccrualDate || paymentDate > loanToday()) {
    alert("Payment date must be between the last recorded payment date and today.");
    return;
  }

  // First calculate interest up to the payment date.
  const days = loanDateDays(loan.lastAccrualDate, paymentDate);
  const accrued = loanInterest(loan.principal, loan.rate, days);
  const interestBeforePayment = loanRound(loan.pendingInterest + accrued);

  if (type === "principal" && amount > loan.principal) {
    alert("Principal payment cannot exceed current principal: " + loanMoney(loan.principal));
    return;
  }

  if (type === "interest" && amount > interestBeforePayment) {
    alert("Interest payment cannot exceed interest due on this date: " + loanMoney(interestBeforePayment));
    return;
  }

  // Save interest accrued up to this payment date.
  loan.pendingInterest = interestBeforePayment;
  loan.lastAccrualDate = paymentDate;

  if (type === "principal") {
    loan.principal = loanRound(loan.principal - amount);
  } else {
    loan.pendingInterest = loanRound(loan.pendingInterest - amount);
  }

  loan.payments.push({
    type,
    amount,
    date: paymentDate,
    principalAfter: loan.principal,
    interestAfter: loan.pendingInterest
  });

  saveData();
  renderLoans();
  this.reset();

  alert("Customer payment recorded successfully.");
});

renderLoans();
