
const BACKUP_STORAGE_KEY = "myFinanceTrackerNew";
const BACKUP_DATE_KEY = "myFinanceTrackerBackupDate";

const downloadButton = document.getElementById("downloadBackup");
const restoreButton = document.getElementById("restoreBackup");

function showBackupDate() {
  const savedDate = localStorage.getItem(BACKUP_DATE_KEY);
  const dateElement = document.getElementById("backupDate");

  if (dateElement) {
    dateElement.textContent = savedDate
      ? "Last Backup: " + new Date(savedDate).toLocaleString()
      : "Last Backup: Not available";
  }
}

// DOWNLOAD BACKUP
downloadButton?.addEventListener("click", () => {
  const savedData = localStorage.getItem(BACKUP_STORAGE_KEY);

  if (!savedData) {
    alert("No Finance Tracker data found.");
    return;
  }

  try {
    const backupData = JSON.parse(savedData);

    const fileContent = JSON.stringify(backupData, null, 2);
    const blob = new Blob([fileContent], {
      type: "application/json"
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "My-Finance-Tracker-Backup-" +
      new Date().toISOString().slice(0, 10) + ".json";

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);

    localStorage.setItem(BACKUP_DATE_KEY, new Date().toISOString());
    showBackupDate();

    alert("Backup downloaded successfully!");
  } catch (error) {
    alert("Backup failed. Please try again.");
  }
});

// RESTORE BACKUP
restoreButton?.addEventListener("click", () => {
  const fileInput = document.getElementById("restoreBackupFile");
  const file = fileInput?.files?.[0];

  if (!file) {
    alert("Please select a backup JSON file first.");
    return;
  }

  if (!confirm(
    "WARNING: Restoring will replace your current Finance Tracker data. Continue?"
  )) {
    return;
  }

  const reader = new FileReader();

  reader.onload = () => {
    try {
      const restoredData = JSON.parse(reader.result);

      if (
        !restoredData ||
        typeof restoredData !== "object" ||
        Array.isArray(restoredData) ||
        !restoredData.parts ||
        typeof restoredData.parts !== "object" ||
        !Array.isArray(restoredData.transactions)
      ) {
        alert("Invalid Finance Tracker backup file.");
        return;
      }

      localStorage.setItem(
        BACKUP_STORAGE_KEY,
        JSON.stringify(restoredData)
      );

      alert("Backup restored successfully. The page will reload.");
      location.reload();

    } catch (error) {
      alert("Invalid backup file. Restore failed.");
    }
  };

  reader.onerror = () => {
    alert("Could not read the selected file.");
  };

  reader.readAsText(file);
});

showBackupDate();
