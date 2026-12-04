/* MY FINANCE TRACKER - CLOUD SYNC
   Uses only the Supabase Publishable Key in the browser.
   Never put a Supabase Secret/service_role key in this file.
*/
(() => {
  "use strict";

  const SUPABASE_URL = "https://knmagjuxokodypyxhzvo.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_BX_orOnk33fHpl7k1yafDA_tLbxTpX2";
  const STORAGE_KEY = "myFinanceTrackerNew";
  const TABLE_URL = SUPABASE_URL + "/rest/v1/finance_tracker_backup";

  const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
  );

  let currentUser = null;
  let syncTimer = null;
  let syncQueue = Promise.resolve();
  let appLoaded = false;

  function addStyles() {
    const style = document.createElement("style");
    style.textContent = `
      #financeCloudStatus {
        margin: 12px auto 18px;
        max-width: 1100px;
        padding: 11px 14px;
        border: 1px solid #334155;
        border-radius: 10px;
        background: #111c2e;
        color: #dbeafe;
        font: 13px Arial, sans-serif;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        flex-wrap: wrap;
      }
      #financeCloudStatus button {
        border: 0; border-radius: 7px; padding: 8px 12px;
        background: #334155; color: white; cursor: pointer;
      }
      #financeCloudLogin {
        position: fixed; inset: 0; z-index: 99999;
        display: flex; align-items: center; justify-content: center;
        padding: 18px; background: rgba(3, 8, 18, .96);
        font-family: Arial, sans-serif;
      }
      #financeCloudLogin .cloud-login-card {
        width: 100%; max-width: 390px; padding: 25px;
        border: 1px solid #334155; border-radius: 15px;
        background: #111c2e; color: #f8fafc;
        box-shadow: 0 18px 55px rgba(0,0,0,.4);
      }
      #financeCloudLogin h2 { margin: 0 0 8px; }
      #financeCloudLogin p { color: #aebdd0; line-height: 1.5; font-size: 13px; }
      #financeCloudLogin label { display:block; margin: 15px 0 6px; font-size:13px; }
      #financeCloudLogin input {
        box-sizing:border-box; width:100%; padding:12px;
        border-radius:8px; border:1px solid #40516a;
        background:#1d2a3e; color:white; font-size:15px;
      }
      #financeCloudLogin button[type=submit] {
        width:100%; margin-top:18px; padding:12px;
        border:0; border-radius:8px; background:#20bd83;
        color:#07131a; font-weight:bold; cursor:pointer;
      }
      #financeCloudLogin button:disabled { opacity:.6; cursor:wait; }
      #financeCloudLogin .cloud-error { color:#ff9b9b; min-height:18px; }
    `;
    document.head.appendChild(style);
  }

  function showLogin(message = "") {
    const main = document.querySelector("main.container");
    if (main) main.style.display = "none";

    let overlay = document.getElementById("financeCloudLogin");
    if (!overlay) {
      overlay = document.createElement("div");
      overlay.id = "financeCloudLogin";
      overlay.innerHTML = `
        <form class="cloud-login-card" id="financeCloudLoginForm">
          <h2>MY FINANCE TRACKER</h2>
          <p>Sign in to securely access and sync your personal finance data.</p>
          <label for="cloudEmail">Email</label>
          <input id="cloudEmail" type="email" autocomplete="username"
            value="clicksolutions26@gmail.com" required>
          <label for="cloudPassword">Password</label>
          <input id="cloudPassword" type="password"
            autocomplete="current-password" required>
          <button type="submit" id="cloudLoginButton">Sign In</button>
          <p class="cloud-error" id="cloudLoginError"></p>
          <p>Your password is sent directly to Supabase Authentication. Do not share it with anyone.</p>
        </form>`;
      document.body.appendChild(overlay);

      document.getElementById("financeCloudLoginForm")
        .addEventListener("submit", async event => {
          event.preventDefault();
          const button = document.getElementById("cloudLoginButton");
          const errorBox = document.getElementById("cloudLoginError");
          button.disabled = true;
          button.textContent = "Signing in...";
          errorBox.textContent = "";

          const email = document.getElementById("cloudEmail").value.trim();
          const password = document.getElementById("cloudPassword").value;

          const { error } = await supabaseClient.auth.signInWithPassword({
            email,
            password
          });

          if (error) {
            errorBox.textContent = error.message;
            button.disabled = false;
            button.textContent = "Sign In";
            return;
          }

          overlay.remove();
          await startApp();
        });
    }
    const errorBox = document.getElementById("cloudLoginError");
    if (errorBox) errorBox.textContent = message;
  }

  function setStatus(message, isError = false) {
    const status = document.getElementById("financeCloudStatusText");
    if (status) {
      status.textContent = message;
      status.style.color = isError ? "#ff9b9b" : "#dbeafe";
    }
  }

  function addStatusBar() {
    if (document.getElementById("financeCloudStatus")) return;
    const main = document.querySelector("main.container");
    if (!main) return;

    const bar = document.createElement("div");
    bar.id = "financeCloudStatus";
    bar.innerHTML = `
      <span id="financeCloudStatusText">Connected to secure cloud</span>
      <button type="button" id="financeCloudSignOut">Sign Out</button>`;
    main.parentNode.insertBefore(bar, main);

    document.getElementById("financeCloudSignOut").addEventListener("click", async () => {
      if (!confirm("Sign out of MY FINANCE TRACKER?")) return;
      await supabaseClient.auth.signOut();
      location.reload();
    });
  }

  async function getSessionToken() {
    const { data, error } = await supabaseClient.auth.getSession();
    if (error) throw error;
    if (!data.session) throw new Error("Your session expired. Please sign in again.");
    return data.session.access_token;
  }

  async function cloudRequest(path = "", options = {}) {
    const token = await getSessionToken();
    const response = await fetch(TABLE_URL + path, {
      ...options,
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
        ...(options.headers || {})
      }
    });

    if (!response.ok) {
      const detail = await response.text();
      throw new Error("Cloud request failed (" + response.status + "): " + detail);
    }
    if (response.status === 204) return null;
    const text = await response.text();
    return text ? JSON.parse(text) : null;
  }

  function validFinanceData(value) {
    return !!value &&
      typeof value === "object" &&
      !Array.isArray(value) &&
      value.parts &&
      typeof value.parts === "object" &&
      Array.isArray(value.transactions);
  }

  async function readCloudData() {
    const rows = await cloudRequest(
      "?select=backup_data&user_id=eq." + encodeURIComponent(currentUser.id) + "&limit=1",
      { method: "GET" }
    );
    return rows && rows.length ? rows[0].backup_data : null;
  }

  async function writeCloudData(dataObject) {
    await cloudRequest("?on_conflict=user_id", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify({
        user_id: currentUser.id,
        backup_data: dataObject,
        updated_at: new Date().toISOString()
      })
    });
  }

  async function loadScript(src) {
    await new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = src;
      script.onload = resolve;
      script.onerror = () => reject(new Error("Could not load " + src));
      document.body.appendChild(script);
    });
  }

  function installAutoSync() {
    const originalSaveData = window.saveData;
    if (typeof originalSaveData !== "function") {
      throw new Error("The app saveData() function was not found.");
    }

    window.saveData = function (...args) {
      const result = originalSaveData.apply(this, args);
      queueCloudSave();
      return result;
    };

    window.addEventListener("online", queueCloudSave);
  }

  function queueCloudSave() {
    if (!currentUser || !appLoaded) return;
    clearTimeout(syncTimer);
    setStatus("Changes saved on this device. Syncing to cloud...");

    syncTimer = setTimeout(() => {
      syncQueue = syncQueue
        .then(async () => {
          const raw = localStorage.getItem(STORAGE_KEY);
          if (!raw) return;
          const snapshot = JSON.parse(raw);
          await writeCloudData(snapshot);
          setStatus("All changes synced securely to cloud ✓");
        })
        .catch(error => {
          console.error("Finance Tracker cloud sync:", error);
          setStatus("Cloud sync failed. Your data is still saved on this device. " + error.message, true);
        });
    }, 450);
  }

  async function startApp() {
    if (appLoaded) return;

    const { data: sessionData, error: sessionError } =
      await supabaseClient.auth.getSession();

    if (sessionError) {
      showLogin(sessionError.message);
      return;
    }
    if (!sessionData.session) {
      showLogin();
      return;
    }

    currentUser = sessionData.session.user;

    try {
      setStatus("Checking your cloud data...");
      const cloudData = await readCloudData();
      const localRaw = localStorage.getItem(STORAGE_KEY);
      let selectedData = null;

      if (cloudData && !validFinanceData(cloudData)) {
        throw new Error("The cloud backup data format is invalid. Your local data has not been changed.");
      }

      if (cloudData && localRaw) {
        const useCloud = confirm(
          "Existing cloud data was found.\n\n" +
          "OK = Use cloud data on this device.\n" +
          "Cancel = Keep this device's data and upload it to cloud.\n\n" +
          "Choose carefully. This choice replaces the other copy."
        );

        if (useCloud) {
          selectedData = cloudData;
          localStorage.setItem(STORAGE_KEY, JSON.stringify(cloudData));
        } else {
          const localData = JSON.parse(localRaw);
          if (!validFinanceData(localData)) {
            throw new Error("The local Finance Tracker data is not valid. Nothing was overwritten.");
          }
          selectedData = localData;
          await writeCloudData(localData);
        }
      } else if (cloudData) {
        selectedData = cloudData;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(cloudData));
      } else if (localRaw) {
        const localData = JSON.parse(localRaw);
        if (!validFinanceData(localData)) {
          throw new Error("The local Finance Tracker data is not valid. Nothing was uploaded.");
        }
        selectedData = localData;
        await writeCloudData(localData);
      }

      if (selectedData) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(selectedData));
      }

      await loadScript("app.js");
      installAutoSync();

      await loadScript("payables.js");
      await loadScript("lending.js");
      await loadScript("reports.js");

      
const incomeScript = document.createElement("script");
incomeScript.textContent = `
  document.getElementById("incomeForm").addEventListener("submit", function(event) {
    event.preventDefault();

    const amount = document.getElementById("incomeAmount").value;
    const source = document.getElementById("incomeSource").value.trim();

    addIncome(amount, source);

    document.getElementById("incomeAmount").value = "";
    document.getElementById("incomeSource").value = "";
  });
`;
document.body.appendChild(incomeScript);

      await loadScript("backup.js");

      appLoaded = true;
      const main = document.querySelector("main.container");
      if (main) main.style.display = "";
      addStatusBar();
      setStatus("Connected. Your Finance Tracker data is protected by your account.");
      queueCloudSave();
    } catch (error) {
      console.error(error);
      showLogin("Setup error: " + error.message + " Please refresh and try again.");
    }
  }

  addStyles();
  startApp();
})();
