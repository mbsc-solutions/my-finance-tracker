
const STORAGE_KEY = "myFinanceTrackerNew";

const allocation = {
  personal: 50,
  saving: 20,
  emergency: 20,
  jar: 10
};

let data;

try {
  data = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
} catch {
  data = {};
}

data.income = Number(data.income) || 0;
data.expenses = Number(data.expenses) || 0;

data.parts = {
  personal: Number(data.parts?.personal) || 0,
  saving: Number(data.parts?.saving) || 0,
  emergency: Number(data.parts?.emergency) || 0,
  jar: Number(data.parts?.jar) || 0
};

data.transactions = Array.isArray(data.transactions)
  ? data.transactions
  : [];

const partNames = {
  personal: "Personal – SBI",
  saving: "Savings – IPPB",
  emergency: "Emergency – IPPB",
  jar: "Jar – On Payment"
};

function money(amount) {
  return "₹" + Number(amount).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  renderDashboard();
}

function renderDashboard() {
  const totalBalance = Object.values(data.parts)
    .reduce((sum, value) => sum + value, 0);

  document.getElementById("balance").textContent = money(totalBalance);
  document.getElementById("income").textContent = money(data.income);
  document.getElementById("expenses").textContent = money(data.expenses);

  document.getElementById("savings").textContent =
    money(data.parts.saving + data.parts.emergency);

  document.getElementById("personal").textContent =
    money(data.parts.personal);

  document.getElementById("saving").textContent =
    money(data.parts.saving);

  document.getElementById("emergency").textContent =
    money(data.parts.emergency);

  document.getElementById("jar").textContent =
    money(data.parts.jar);

  renderTransactions();
}

function addIncome(amount) {
  amount = Number(amount);

  if (!Number.isFinite(amount) || amount <= 0) {
    alert("Enter a valid income amount.");
    return;
  }

  data.income += amount;

  Object.keys(allocation).forEach(part => {
    data.parts[part] += amount * allocation[part] / 100;
  });

  data.transactions.push({
    type: "Income",
    amount,
    date: new Date().toISOString()
  });

  saveData();
}

function addExpense(amount, deductions) {
  amount = Number(amount);

  if (!Number.isFinite(amount) || amount <= 0) {
    alert("Enter a valid expense amount.");
    return false;
  }

  const parts = Object.keys(partNames);
  const cleanDeductions = {};

  for (const part of parts) {
    const value = Number(deductions[part] || 0);

    if (!Number.isFinite(value) || value < 0) {
      alert("Please enter valid deduction amounts.");
      return false;
    }

    cleanDeductions[part] = value;
  }

  const totalSelected = parts.reduce(
    (sum, part) => sum + cleanDeductions[part], 0
  );

  if (Math.abs(totalSelected - amount) > 0.001) {
    alert("Deduction amounts must equal the total expense.");
    return false;
  }

  for (const part of parts) {
    if (cleanDeductions[part] > data.parts[part] + 0.001) {
      alert("Insufficient balance in " + partNames[part]);
      return false;
    }
  }

  for (const part of parts) {
    data.parts[part] -= cleanDeductions[part];
  }

  data.expenses += amount;

  data.transactions.push({
    type: "Expense",
    amount,
    deductions: cleanDeductions,
    date: new Date().toISOString()
  });

  saveData();
  return true;
}

function addTransfer(from, to, amount) {
  amount = Number(amount);

  if (!partNames[from] || !partNames[to] || from === to) {
    alert("Please select two different parts.");
    return false;
  }

  if (!Number.isFinite(amount) || amount <= 0) {
    alert("Enter a valid transfer amount.");
    return false;
  }

  if (amount > data.parts[from] + 0.001) {
    alert("Insufficient balance in " + partNames[from]);
    return false;
  }

  data.parts[from] -= amount;
  data.parts[to] += amount;

  data.transactions.push({
    type: "Transfer",
    amount,
    from,
    to,
    date: new Date().toISOString()
  });

  saveData();
  return true;
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

// DELETE TRANSACTION
function deleteTransaction(index) {
  const transaction = data.transactions[index];

  if (!transaction) {
    alert("Transaction not found.");
    return;
  }

  const type = transaction.type;
  const amount = Number(transaction.amount);

  if (!Number.isFinite(amount) || amount <= 0) {
    alert("This transaction cannot be deleted safely.");
    return;
  }

  if (!confirm(
    "Are you sure you want to delete this " +
    type + " transaction?\n\n" +
    money(amount) +
    "\n\nThe related balances will also be adjusted."
  )) {
    return;
  }

  // DELETE INCOME
  if (type === "Income") {
    const shares = {};

    for (const part of Object.keys(allocation)) {
      shares[part] = amount * allocation[part] / 100;
    }

    for (const part of Object.keys(shares)) {
      if (data.parts[part] + 0.001 < shares[part]) {
        alert(
          "Cannot delete this income safely.\n\n" +
          partNames[part] +
          " does not have enough available balance.\n" +
          "Please reverse related expenses or transfers first."
        );
        return;
      }
    }

    for (const part of Object.keys(shares)) {
      data.parts[part] -= shares[part];

      if (Math.abs(data.parts[part]) < 0.001) {
        data.parts[part] = 0;
      }
    }

    data.income -= amount;
  }

  // DELETE EXPENSE
  else if (type === "Expense") {
    const deductions = transaction.deductions || {};

    for (const part of Object.keys(partNames)) {
      const value = Number(deductions[part] || 0);

      if (!Number.isFinite(value) || value < 0) {
        alert("Invalid expense record. Cannot delete safely.");
        return;
      }
    }

    for (const part of Object.keys(partNames)) {
      data.parts[part] += Number(deductions[part] || 0);
    }

    data.expenses -= amount;
  }

  // DELETE TRANSFER
  else if (type === "Transfer") {
    const from = transaction.from;
    const to = transaction.to;

    if (!partNames[from] || !partNames[to] || from === to) {
      alert("Invalid transfer record. Cannot delete safely.");
      return;
    }

    if (data.parts[to] + 0.001 < amount) {
      alert(
        "Cannot delete this transfer safely.\n\n" +
        "The destination Part does not have enough balance.\n" +
        "Please reverse later transactions first."
      );
      return;
    }

    data.parts[to] -= amount;
    data.parts[from] += amount;

    if (Math.abs(data.parts[to]) < 0.001) {
      data.parts[to] = 0;
    }
  }

  else {
    alert("This transaction type is not supported for deletion here.");
    return;
  }

  data.transactions.splice(index, 1);

  saveData();

  alert("Transaction deleted successfully.");
}

function renderTransactions() {
  const container = document.getElementById("transactionHistory");
  if (!container) return;

  if (data.transactions.length === 0) {
    container.innerHTML =
      '<p style="color:var(--muted)">No transactions yet.</p>';
    return;
  }

  container.innerHTML = data.transactions
    .map((transaction, index) => {
      const date = new Date(transaction.date);

      const dateText = Number.isNaN(date.getTime())
        ? "Date unavailable"
        : date.toLocaleString("en-IN");

      let details = "";
      let sign = "";
      let color = "blue";

      if (transaction.type === "Income") {
        details = "Automatic allocation: 50% / 20% / 20% / 10%";
        sign = "+";
        color = "green";
      }

      if (transaction.type === "Expense") {
        details = Object.entries(transaction.deductions || {})
          .filter(([, value]) => Number(value) > 0)
          .map(([part, value]) =>
            `${partNames[part] || part}: ${money(value)}`
          )
          .join(" | ");

        sign = "-";
        color = "red";
      }

      if (transaction.type === "Transfer") {
        details =
          `${partNames[transaction.from] || transaction.from} → ` +
          `${partNames[transaction.to] || transaction.to}`;

        sign = "↔";
        color = "blue";
      }

      return `
        <div style="background:var(--panel-light);border:1px solid var(--border);border-radius:10px;padding:15px;margin-bottom:10px">
          <div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap">
            <strong>${escapeHTML(transaction.type)}</strong>
            <strong class="${color}">
              ${sign} ${money(transaction.amount)}
            </strong>
          </div>

          <p style="color:var(--muted);font-size:12px;margin-top:8px">
            ${escapeHTML(dateText)}
          </p>

          <p style="color:var(--muted);font-size:12px;margin-top:6px">
            ${escapeHTML(details)}
          </p>

          <button
            type="button"
            class="delete-transaction-btn"
            data-index="${index}"
            style="margin-top:12px;padding:8px 14px;background:#d93636;color:white;border:0;border-radius:7px;cursor:pointer">
            Delete
          </button>
        </div>
      `;
    })
    .reverse()
    .join("");
}

// DELETE BUTTON EVENT
document.addEventListener("click", function(event) {
  const button = event.target.closest(".delete-transaction-btn");

  if (!button) return;

  const index = Number(button.dataset.index);

  if (Number.isInteger(index)) {
    deleteTransaction(index);
  }
});

renderDashboard();
