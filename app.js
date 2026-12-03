const STORAGE_KEY = "myFinanceTrackerNew";

const allocation = {
  personal: 50,
  saving: 20,
  emergency: 20,
  jar: 10
};

let data = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {
  income: 0,
  expenses: 0,
  parts: {
    personal: 0,
    saving: 0,
    emergency: 0,
    jar: 0
  },
  transactions: []
};

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  renderDashboard();
}

function money(amount) {
  return "₹" + Number(amount).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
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
    return;
  }

  const totalSelected = Object.values(deductions)
    .reduce((sum, value) => sum + Number(value || 0), 0);

  if (Math.abs(totalSelected - amount) > 0.001) {
    alert("Selected deductions must equal the expense amount.");
    return;
  }

  for (const part of Object.keys(deductions)) {
    const deduction = Number(deductions[part] || 0);

    if (!Number.isFinite(deduction) || deduction < 0 ||
        deduction > data.parts[part]) {
      alert("Insufficient balance in " + part);
      return;
    }
  }

  Object.keys(deductions).forEach(part => {
    data.parts[part] -= Number(deductions[part] || 0);
  });

  data.expenses += amount;

  data.transactions.push({
    type: "Expense",
    amount,
    deductions,
    date: new Date().toISOString()
  });

  saveData();
}

renderDashboard();
