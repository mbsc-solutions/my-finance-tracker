
if (!Array.isArray(data.payables)) {
  data.payables = [];
}

function payableMoney(value) {
  return "₹" + Number(value).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function payableEscape(value) {
  return String(value).replace(/[&<>"']/g, ch => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[ch]);
}

function renderPayables() {
  const list = document.getElementById("payablesList");
  const select = document.getElementById("payableSelect");

  if (!list || !select) return;

  const pending = data.payables.filter(p => p.paid < p.total);

  select.innerHTML = '<option value="">Select person</option>' +
    pending.map(p =>
      `<option value="${payableEscape(p.id)}">${payableEscape(p.name)} — ${payableMoney(p.total - p.paid)} pending</option>`
    ).join("");

  if (data.payables.length === 0) {
    list.innerHTML = '<p style="color:var(--muted)">No payables added yet.</p>';
    return;
  }

  list.innerHTML = [...data.payables].reverse().map(p => {
    const outstanding = Math.max(0, p.total - p.paid);

    const payments = (p.payments || []).length
      ? p.payments.map(payment => `
          <p style="color:var(--muted);font-size:12px;margin-top:6px">
            Payment: ${payableMoney(payment.amount)} — ${payableEscape(payment.date)}
          </p>
        `).join("")
      : '<p style="color:var(--muted);font-size:12px">No payments recorded.</p>';

    return `
      <div style="background:var(--panel-light);border:1px solid var(--border);border-radius:10px;padding:15px;margin-bottom:12px">
        <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap">
          <strong>${payableEscape(p.name)}</strong>
          <strong class="${outstanding === 0 ? "green" : "red"}">
            ${outstanding === 0 ? "PAID" : "PENDING"}
          </strong>
        </div>
        <p style="margin-top:10px">Total: ${payableMoney(p.total)}</p>
        <p style="margin-top:5px">Paid: ${payableMoney(p.paid)}</p>
        <p style="margin-top:5px">Outstanding: <strong>${payableMoney(outstanding)}</strong></p>
        <p style="color:var(--muted);font-size:12px;margin-top:5px">
          Due Date: ${payableEscape(p.dueDate)}
        </p>
        <div style="border-top:1px solid var(--border);margin-top:12px;padding-top:10px">
          <strong style="font-size:13px">Payment History</strong>
          ${payments}
        </div>
      </div>
    `;
  }).join("");
}

document.getElementById("payableForm").addEventListener("submit", function(event) {
  event.preventDefault();

  const name = document.getElementById("payableName").value.trim();
  const total = Math.round(Number(document.getElementById("payableAmount").value) * 100) / 100;
  const dueDate = document.getElementById("payableDueDate").value;

  if (!name || !Number.isFinite(total) || total <= 0 || !dueDate) {
    alert("Please enter valid payable details.");
    return;
  }

  data.payables.push({
    id: Date.now().toString() + Math.random().toString(36).slice(2),
    name,
    total,
    paid: 0,
    dueDate,
    payments: []
  });

  saveData();
  renderPayables();

  this.reset();
  alert("Payable added successfully.");
});

document.getElementById("payablePaymentForm").addEventListener("submit", function(event) {
  event.preventDefault();

  const id = document.getElementById("payableSelect").value;
  const amount = Math.round(Number(document.getElementById("payablePaymentAmount").value) * 100) / 100;

  const payable = data.payables.find(p => p.id === id);

  if (!payable) {
    alert("Please select a pending payable.");
    return;
  }

  const outstanding = Math.round((payable.total - payable.paid) * 100) / 100;

  if (!Number.isFinite(amount) || amount <= 0) {
    alert("Enter a valid payment amount.");
    return;
  }

  if (amount > outstanding) {
    alert("Payment cannot exceed outstanding amount: " + payableMoney(outstanding));
    return;
  }

  payable.paid = Math.round((payable.paid + amount) * 100) / 100;

  payable.payments.push({
    amount,
    date: new Date().toLocaleString("en-IN")
  });

  saveData();
  renderPayables();

  this.reset();
  alert("Payment recorded successfully.");
});

renderPayables();
