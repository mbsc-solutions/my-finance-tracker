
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

function loanId() {
  return Date.now().toString() + Math.random().toString(36).slice(2);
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

function loanValidDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "")) return false;

  const date = new Date(value + "T00:00:00Z");

  return !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value;
}

// Simple interest: Principal × Monthly Rate × Days / 30
function loanInterest(principal, rate, days) {
  return loanRound(principal * (rate / 100) * (days / 30));
}

function loanInterestDue(loan, asOfDate = loanToday()) {
  const days = loanDateDays(loan.lastAccrualDate, asOfDate);

  return loanRound(
    loan.pendingInterest +
    loanInterest(loan.principal, loan.rate, days)
  );
}

// Give IDs to older payment records
data.loans.forEach(loan => {
  if (!Array.isArray(loan.payments)) {
    loan.payments = [];
  }

  loan.payments.forEach(payment => {
    if (!payment.id) payment.id = loanId();
  });
});

// REBUILD ALL LOAN CALCULATIONS
function rebuildLoan(loan) {
  let principal = loanRound(loan.originalPrincipal);
  let pendingInterest = 0;
  let lastDate = loan.givenDate;

  if (
    !Number.isFinite(principal) || principal <= 0 ||
    !loanValidDate(loan.givenDate) ||
    !Number.isFinite(Number(loan.rate)) ||
    Number(loan.rate) < 0
  ) {
    return { ok: false, message: "Invalid loan details." };
  }

  const orderedPayments = loan.payments
    .map((payment, index) => ({ payment, index }))
    .sort((a, b) =>
      a.payment.date.localeCompare(b.payment.date) ||
      a.index - b.index
    );

  const snapshots = [];

  for (const item of orderedPayments) {
    const payment = item.payment;
    const amount = loanRound(payment.amount);

    if (
      !loanValidDate(payment.date) ||
      payment.date < lastDate ||
      !Number.isFinite(amount) ||
      amount <= 0
    ) {
      return {
        ok: false,
        message: "A payment has an invalid amount or date."
      };
    }

    const days = loanDateDays(lastDate, payment.date);

    pendingInterest = loanRound(
      pendingInterest + loanInterest(principal, loan.rate, days)
    );

    if (payment.type === "principal") {
      if (amount > principal + 0.001) {
        return {
          ok: false,
          message: "A principal payment exceeds the available principal."
        };
      }

      principal = loanRound(principal - amount);

    } else if (payment.type === "interest") {
      if (amount > pendingInterest + 0.001) {
        return {
          ok: false,
          message: "An interest payment exceeds the interest due on its date."
        };
      }

      pendingInterest = loanRound(pendingInterest - amount);

    } else {
      return {
        ok: false,
        message: "Invalid payment type."
      };
    }

    lastDate = payment.date;

    snapshots[item.index] = {
      principalAfter: principal,
      interestAfter: pendingInterest
    };
  }

  loan.principal = principal;
  loan.pendingInterest = pendingInterest;
  loan.lastAccrualDate = lastDate;

  loan.payments.forEach((payment, index) => {
    payment.principalAfter = snapshots[index].principalAfter;
    payment.interestAfter = snapshots[index].interestAfter;
  });

  return { ok: true };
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
    list.innerHTML =
      '<p style="color:var(--muted)">No customer loans added yet.</p>';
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

    const history = loan.payments.length
      ? [...loan.payments].reverse().map(payment => `
          <div style="border-top:1px solid var(--border);padding-top:10px;margin-top:10px;font-size:13px">

            <strong>
              ${payment.type === "principal"
                ? "Principal Payment"
                : "Interest Payment"}
            </strong>

            <p>Amount: ${loanMoney(payment.amount)}</p>
            <p>Date: ${loanEscape(payment.date)}</p>
            <p>Principal after payment: ${loanMoney(payment.principalAfter)}</p>
            <p>Interest pending after payment: ${loanMoney(payment.interestAfter)}</p>

            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">

              <button type="button"
                class="edit-loan-payment"
                data-loan="${loanEscape(loan.id)}"
                data-payment="${loanEscape(payment.id)}"
                style="padding:7px 12px;background:#3185f5;color:white;border:0;border-radius:6px;cursor:pointer">
                Edit Payment
              </button>

              <button type="button"
                class="delete-loan-payment"
                data-loan="${loanEscape(loan.id)}"
                data-payment="${loanEscape(payment.id)}"
                style="padding:7px 12px;background:#d93636;color:white;border:0;border-radius:6px;cursor:pointer">
                Delete Payment
              </button>

            </div>
          </div>
        `).join("")
      : '<p style="color:var(--muted);font-size:12px">No payments recorded.</p>';

    return `
      <div style="background:var(--panel-light);border:1px solid var(--border);border-radius:10px;padding:15px;margin-bottom:12px">

        <strong>${loanEscape(loan.customer)}</strong>

        <p style="color:var(--muted);font-size:12px;margin-top:5px">
          ${loan.mobile
            ? "Mobile: " + loanEscape(loan.mobile)
            : "Mobile not provided"}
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

          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">

            <button type="button"
              class="edit-loan"
              data-id="${loanEscape(loan.id)}"
              style="padding:8px 13px;background:#3185f5;color:white;border:0;border-radius:7px;cursor:pointer">
              Edit Loan
            </button>

            <button type="button"
              class="delete-loan"
              data-id="${loanEscape(loan.id)}"
              style="padding:8px 13px;background:#d93636;color:white;border:0;border-radius:7px;cursor:pointer">
              Delete Loan
            </button>

          </div>
        </div>

        <div style="border-top:1px solid var(--border);margin-top:12px;padding-top:10px">
          <strong style="font-size:13px">Payment History</strong>
          ${history}
        </div>

      </div>
    `;
  }).join("");
}

// ADD NEW LOAN
document.getElementById("loanForm")?.addEventListener("submit", function(event) {
  event.preventDefault();

  const customer = document.getElementById("loanCustomer").value.trim();
  const mobile = document.getElementById("loanMobile").value.trim();
  const principal = loanRound(Number(document.getElementById("loanPrincipal").value));
  const rate = Number(document.getElementById("loanRate").value);
  const givenDate = document.getElementById("loanDate").value;
  const dueDate = document.getElementById("loanDueDate").value;

  if (
    !customer ||
    !Number.isFinite(principal) || principal <= 0 ||
    !Number.isFinite(rate) || rate < 0 ||
    !loanValidDate(givenDate) ||
    !loanValidDate(dueDate) ||
    dueDate < givenDate
  ) {
    alert("Please enter valid loan details. Due date cannot be before loan date.");
    return;
  }

  data.loans.push({
    id: loanId(),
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

// RECORD PRINCIPAL / INTEREST PAYMENT
document.getElementById("loanPaymentForm")?.addEventListener("submit", function(event) {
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

  if (
    !Number.isFinite(amount) || amount <= 0 ||
    !loanValidDate(paymentDate)
  ) {
    alert("Please enter a valid payment amount and date.");
    return;
  }

  if (
    paymentDate < loan.lastAccrualDate ||
    paymentDate > loanToday()
  ) {
    alert("Payment date must be between the last recorded payment date and today.");
    return;
  }

  const days = loanDateDays(loan.lastAccrualDate, paymentDate);

  const interestBeforePayment = loanRound(
    loan.pendingInterest +
    loanInterest(loan.principal, loan.rate, days)
  );

  if (type === "principal" && amount > loan.principal) {
    alert("Principal payment cannot exceed current principal: " + loanMoney(loan.principal));
    return;
  }

  if (type === "interest" && amount > interestBeforePayment) {
    alert("Interest payment cannot exceed interest due on this date: " + loanMoney(interestBeforePayment));
    return;
  }

  loan.pendingInterest = interestBeforePayment;
  loan.lastAccrualDate = paymentDate;

  if (type === "principal") {
    loan.principal = loanRound(loan.principal - amount);
  } else if (type === "interest") {
    loan.pendingInterest = loanRound(loan.pendingInterest - amount);
  } else {
    alert("Invalid payment type.");
    return;
  }

  loan.payments.push({
    id: loanId(),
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

// EDIT LOAN
function editLoan(id) {
  const loan = data.loans.find(item => item.id === id);
  if (!loan) return;

  const customer = prompt("Customer name:", loan.customer);
  if (customer === null) return;

  const cleanCustomer = customer.trim();

  if (!cleanCustomer) {
    alert("Customer name cannot be empty.");
    return;
  }

  const mobile = prompt("Mobile number:", loan.mobile || "");
  if (mobile === null) return;

  const principalInput = prompt(
    "Original loan principal:",
    loan.originalPrincipal
  );
  if (principalInput === null) return;

  const principal = loanRound(Number(principalInput));

  const rateInput = prompt("Monthly interest rate (%):", loan.rate);
  if (rateInput === null) return;

  const rate = Number(rateInput);

  const givenDate = prompt("Loan given date (YYYY-MM-DD):", loan.givenDate);
  if (givenDate === null) return;

  const dueDate = prompt("Expected return date (YYYY-MM-DD):", loan.dueDate);
  if (dueDate === null) return;

  if (
    !Number.isFinite(principal) || principal <= 0 ||
    !Number.isFinite(rate) || rate < 0 ||
    !loanValidDate(givenDate) ||
    !loanValidDate(dueDate) ||
    dueDate < givenDate
  ) {
    alert("Invalid loan details.");
    return;
  }

  if (loan.payments.some(p => p.date < givenDate)) {
    alert("Loan given date cannot be after an existing payment date.");
    return;
  }

  const updatedLoan = {
    ...loan,
    customer: cleanCustomer,
    mobile: mobile.trim(),
    originalPrincipal: principal,
    principal,
    rate,
    givenDate,
    dueDate,
    lastAccrualDate: givenDate,
    pendingInterest: 0,
    payments: loan.payments.map(p => ({ ...p }))
  };

  const result = rebuildLoan(updatedLoan);

  if (!result.ok) {
    alert(
      "These loan changes make an existing payment invalid.\n\n" +
      result.message +
      "\n\nNo changes were saved."
    );
    return;
  }

  Object.assign(loan, updatedLoan);

  saveData();
  renderLoans();

  alert("Loan details updated successfully.");
}

// DELETE ENTIRE LOAN
function deleteLoan(id) {
  const index = data.loans.findIndex(item => item.id === id);
  if (index === -1) return;

  const loan = data.loans[index];

  if (!confirm(
    "Are you sure you want to delete this entire loan?\n\n" +
    loan.customer +
    "\nPrincipal: " + loanMoney(loan.principal) +
    "\nPending Interest: " + loanMoney(loanInterestDue(loan)) +
    "\n\nAll payment history will also be deleted."
  )) return;

  data.loans.splice(index, 1);

  saveData();
  renderLoans();

  alert("Loan and its payment history deleted.");
}

// EDIT PAYMENT
function editLoanPayment(loanIdValue, paymentId) {
  const loan = data.loans.find(item => item.id === loanIdValue);
  if (!loan) return;

  const index = loan.payments.findIndex(p => p.id === paymentId);
  if (index === -1) return;

  const payment = loan.payments[index];

  const typeInput = prompt(
    "Payment type: enter principal or interest",
    payment.type
  );

  if (typeInput === null) return;

  const type = typeInput.trim().toLowerCase();

  if (type !== "principal" && type !== "interest") {
    alert("Enter principal or interest.");
    return;
  }

  const amountInput = prompt("Payment amount:", payment.amount);
  if (amountInput === null) return;

  const amount = loanRound(Number(amountInput));

  const date = prompt(
    "Payment date (YYYY-MM-DD):",
    payment.date
  );

  if (date === null) return;

  if (
    !Number.isFinite(amount) || amount <= 0 ||
    !loanValidDate(date) ||
    date < loan.givenDate ||
    date > loanToday()
  ) {
    alert("Invalid payment amount or date.");
    return;
  }

  const updatedLoan = {
    ...loan,
    payments: loan.payments.map((p, i) =>
      i === index
        ? { ...p, type, amount, date }
        : { ...p }
    )
  };

  const result = rebuildLoan(updatedLoan);

  if (!result.ok) {
    alert(
      "This change makes a payment invalid.\n\n" +
      result.message +
      "\n\nNo changes were saved."
    );
    return;
  }

  loan.payments = updatedLoan.payments;
  loan.principal = updatedLoan.principal;
  loan.pendingInterest = updatedLoan.pendingInterest;
  loan.lastAccrualDate = updatedLoan.lastAccrualDate;

  saveData();
  renderLoans();

  alert("Loan payment updated and interest recalculated.");
}

// DELETE PAYMENT
function deleteLoanPayment(loanIdValue, paymentId) {
  const loan = data.loans.find(item => item.id === loanIdValue);
  if (!loan) return;

  const index = loan.payments.findIndex(p => p.id === paymentId);
  if (index === -1) return;

  const payment = loan.payments[index];

  if (!confirm(
    "Are you sure you want to delete this payment?\n\n" +
    (payment.type === "principal"
      ? "Principal Payment"
      : "Interest Payment") +
    "\nAmount: " + loanMoney(payment.amount) +
    "\nDate: " + payment.date +
    "\n\nAll later interest and principal calculations will be recalculated."
  )) return;

  const updatedLoan = {
    ...loan,
    payments: loan.payments
      .filter((p, i) => i !== index)
      .map(p => ({ ...p }))
  };

  const result = rebuildLoan(updatedLoan);

  if (!result.ok) {
    alert("Could not recalculate this loan safely: " + result.message);
    return;
  }

  loan.payments = updatedLoan.payments;
  loan.principal = updatedLoan.principal;
  loan.pendingInterest = updatedLoan.pendingInterest;
  loan.lastAccrualDate = updatedLoan.lastAccrualDate;

  saveData();
  renderLoans();

  alert("Payment deleted. Loan balance and interest recalculated.");
}

// BUTTON EVENTS
document.addEventListener("click", function(event) {
  const editButton = event.target.closest(".edit-loan");
  const deleteButton = event.target.closest(".delete-loan");
  const editPaymentButton = event.target.closest(".edit-loan-payment");
  const deletePaymentButton = event.target.closest(".delete-loan-payment");

  if (editButton) {
    editLoan(editButton.dataset.id);
  }

  if (deleteButton) {
    deleteLoan(deleteButton.dataset.id);
  }

  if (editPaymentButton) {
    editLoanPayment(
      editPaymentButton.dataset.loan,
      editPaymentButton.dataset.payment
    );
  }

  if (deletePaymentButton) {
    deleteLoanPayment(
      deletePaymentButton.dataset.loan,
      deletePaymentButton.dataset.payment
    );
  }
});

saveData();
renderLoans();
