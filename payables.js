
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

function payableId() {
  return Date.now().toString() + Math.random().toString(36).slice(2);
}

// Keep old payment records compatible
data.payables.forEach(p => {
  p.total = Number(p.total) || 0;
  p.paid = Number(p.paid) || 0;

  if (!Array.isArray(p.payments)) {
    p.payments = [];
  }

  p.payments.forEach(payment => {
    if (!payment.id) payment.id = payableId();
    payment.amount = Number(payment.amount) || 0;
  });
});

function renderPayables() {
  const list = document.getElementById("payablesList");
  const select = document.getElementById("payableSelect");

  if (!list || !select) return;

  const pending = data.payables.filter(
    p => Number(p.paid) < Number(p.total)
  );

  select.innerHTML =
    '<option value="">Select person</option>' +
    pending.map(p =>
      `<option value="${payableEscape(p.id)}">${payableEscape(p.name)} — ${payableMoney(p.total - p.paid)} pending</option>`
    ).join("");

  if (data.payables.length === 0) {
    list.innerHTML =
      '<p style="color:var(--muted)">No payables added yet.</p>';
    return;
  }

  list.innerHTML = [...data.payables].reverse().map(p => {
    const outstanding = Math.max(0, p.total - p.paid);

    const payments = p.payments.length
      ? p.payments.map(payment => `
          <div style="background:var(--bg);padding:10px;border-radius:8px;margin-top:8px">
            <p style="font-size:13px">
              Payment: <strong>${payableMoney(payment.amount)}</strong>
            </p>
            <p style="color:var(--muted);font-size:12px;margin-top:5px">
              Date: ${payableEscape(payment.date)}
            </p>
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">
              <button type="button"
                class="edit-payable-payment"
                data-payable="${payableEscape(p.id)}"
                data-payment="${payableEscape(payment.id)}"
                style="padding:7px 12px;background:#3185f5;color:white;border:0;border-radius:6px;cursor:pointer">
                Edit Payment
              </button>
              <button type="button"
                class="delete-payable-payment"
                data-payable="${payableEscape(p.id)}"
                data-payment="${payableEscape(payment.id)}"
                style="padding:7px 12px;background:#d93636;color:white;border:0;border-radius:6px;cursor:pointer">
                Delete Payment
              </button>
            </div>
          </div>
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
        <p style="margin-top:5px">Outstanding:
          <strong>${payableMoney(outstanding)}</strong>
        </p>

        <p style="color:var(--muted);font-size:12px;margin-top:5px">
          Due Date: ${payableEscape(p.dueDate)}
        </p>

        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">
          <button type="button"
            class="edit-payable"
            data-id="${payableEscape(p.id)}"
            style="padding:8px 13px;background:#3185f5;color:white;border:0;border-radius:7px;cursor:pointer">
            Edit Payable
          </button>

          <button type="button"
            class="delete-payable"
            data-id="${payableEscape(p.id)}"
            style="padding:8px 13px;background:#d93636;color:white;border:0;border-radius:7px;cursor:pointer">
            Delete Payable
          </button>
        </div>

        <div style="border-top:1px solid var(--border);margin-top:12px;padding-top:10px">
          <strong style="font-size:13px">Payment History</strong>
          ${payments}
        </div>
      </div>
    `;
  }).join("");
}

// ADD PAYABLE
document.getElementById("payableForm")?.addEventListener("submit", function(event) {
  event.preventDefault();

  const name = document.getElementById("payableName").value.trim();
  const total = Math.round(Number(document.getElementById("payableAmount").value) * 100) / 100;
  const dueDate = document.getElementById("payableDueDate").value;

  if (!name || !Number.isFinite(total) || total <= 0 || !dueDate) {
    alert("Please enter valid payable details.");
    return;
  }

  data.payables.push({
    id: payableId(),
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

// RECORD PAYMENT
document.getElementById("payablePaymentForm")?.addEventListener("submit", function(event) {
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
    id: payableId(),
    amount,
    date: new Date().toLocaleString("en-IN")
  });

  saveData();
  renderPayables();
  this.reset();

  alert("Payment recorded successfully.");
});

// EDIT PAYABLE
function editPayable(id) {
  const p = data.payables.find(item => item.id === id);
  if (!p) return;

  const name = prompt("Enter payable name:", p.name);
  if (name === null) return;

  const cleanName = name.trim();
  if (!cleanName) {
    alert("Name cannot be empty.");
    return;
  }

  const totalInput = prompt("Enter total payable amount:", p.total);
  if (totalInput === null) return;

  const total = Math.round(Number(totalInput) * 100) / 100;

  if (!Number.isFinite(total) || total <= 0) {
    alert("Enter a valid amount.");
    return;
  }

  if (total < p.paid) {
    alert("Total cannot be less than the amount already paid: " + payableMoney(p.paid));
    return;
  }

  const dueDate = prompt("Enter due date (YYYY-MM-DD):", p.dueDate);
  if (dueDate === null) return;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
    alert("Enter date in YYYY-MM-DD format.");
    return;
  }

  p.name = cleanName;
  p.total = total;
  p.dueDate = dueDate;

  saveData();
  renderPayables();

  alert("Payable updated successfully.");
}

// DELETE PAYABLE
function deletePayable(id) {
  const index = data.payables.findIndex(p => p.id === id);
  if (index === -1) return;

  const p = data.payables[index];

  if (!confirm(
    "Delete this entire payable?\n\n" +
    p.name + "\nTotal: " + payableMoney(p.total) +
    "\nPaid: " + payableMoney(p.paid) +
    "\n\nIts payment history will also be deleted."
  )) return;

  data.payables.splice(index, 1);

  saveData();
  renderPayables();

  alert("Payable and its payment history deleted.");
}

// EDIT PAYMENT
function editPayablePayment(payableIdValue, paymentId) {
  const p = data.payables.find(item => item.id === payableIdValue);
  if (!p) return;

  const payment = p.payments.find(item => item.id === paymentId);
  if (!payment) return;

  const amountInput = prompt(
    "Enter corrected payment amount:",
    payment.amount
  );

  if (amountInput === null) return;

  const newAmount = Math.round(Number(amountInput) * 100) / 100;

  if (!Number.isFinite(newAmount) || newAmount <= 0) {
    alert("Enter a valid payment amount.");
    return;
  }

  const newPaid = p.paid - payment.amount + newAmount;

  if (newPaid > p.total + 0.001) {
    alert("Total payments cannot exceed the payable amount.");
    return;
  }

  const date = prompt("Enter payment date:", payment.date);
  if (date === null) return;

  if (!date.trim()) {
    alert("Payment date cannot be empty.");
    return;
  }

  p.paid = Math.round(newPaid * 100) / 100;
  payment.amount = newAmount;
  payment.date = date.trim();

  saveData();
  renderPayables();

  alert("Payment updated successfully.");
}

// DELETE PAYMENT
function deletePayablePayment(payableIdValue, paymentId) {
  const p = data.payables.find(item => item.id === payableIdValue);
  if (!p) return;

  const index = p.payments.findIndex(item => item.id === paymentId);
  if (index === -1) return;

  const payment = p.payments[index];

  if (!confirm(
    "Are you sure you want to delete this payment?\n\n" +
    payableMoney(payment.amount) +
    "\n\nOutstanding amount will increase."
  )) return;

  p.paid = Math.max(
    0,
    Math.round((p.paid - payment.amount) * 100) / 100
  );

  p.payments.splice(index, 1);

  saveData();
  renderPayables();

  alert("Payment deleted. Outstanding amount updated.");
}

// BUTTON EVENTS
document.addEventListener("click", function(event) {
  const editButton = event.target.closest(".edit-payable");
  const deleteButton = event.target.closest(".delete-payable");
  const editPaymentButton = event.target.closest(".edit-payable-payment");
  const deletePaymentButton = event.target.closest(".delete-payable-payment");

  if (editButton) {
    editPayable(editButton.dataset.id);
  }

  if (deleteButton) {
    deletePayable(deleteButton.dataset.id);
  }

  if (editPaymentButton) {
    editPayablePayment(
      editPaymentButton.dataset.payable,
      editPaymentButton.dataset.payment
    );
  }

  if (deletePaymentButton) {
    deletePayablePayment(
      deletePaymentButton.dataset.payable,
      deletePaymentButton.dataset.payment
    );
  }
});

saveData();
renderPayables();
