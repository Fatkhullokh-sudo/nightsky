/* Telegram Ads read-only account UI. Tokens are never stored in browser storage. */
(function (root) {
  "use strict";
  function normalizeAccount(account) {
    const n = (value) => value === null || value === undefined || value === "" || !Number.isFinite(Number(value)) ? null : Number(value);
    return {
      account_id: String(account?.account_id || ""),
      title: String(account?.title || "Telegram Ads account"),
      currency: String(account?.currency || ""),
      spent_budget: n(account?.spent_budget),
      remaining_budget: n(account?.remaining_budget),
      ads_budget: n(account?.ads_budget),
    };
  }
  function normalizeAds(ads) {
    if (!Array.isArray(ads)) return [];
    const n = (value) => value === null || value === undefined || value === "" || !Number.isFinite(Number(value)) ? null : Number(value);
    return ads.slice(0, 50).map((ad) => ({
      ad_id: String(ad?.ad_id ?? ""),
      title: String(ad?.title || "(untitled ad)"),
      status: String(ad?.status || "unknown"),
      placement: String(ad?.placement || ""),
      views: n(ad?.views),
      clicks: n(ad?.clicks),
      actions: n(ad?.actions),
      spent_budget: n(ad?.spent_budget),
      currency: String(ad?.currency || ""),
    }));
  }
  function formatMoney(value, currency) {
    if (value === null || value === undefined) return "—";
    return value.toLocaleString("en-US", { maximumFractionDigits: 4 }) + (currency ? " " + currency : "");
  }
  const MESSAGES = {
    signin_required: "Your NightSky session has ended. Sign in again.",
    not_connected: "No Telegram Ads account is connected yet.",
    telegram_invalid_token: "Telegram rejected this token. Check it in your Telegram Ads account.",
    telegram_unavailable: "Telegram Ads could not be reached. Try again later.",
    telegram_api_error: "Telegram Ads returned an API error. Check that API access is enabled for this account.",
    telegram_rate_limited: "Telegram Ads asked us to slow down. Wait a minute and try again.",
    telegram_bad_response: "Telegram Ads returned an unexpected response.",
    reconnect_required: "The saved token can no longer be read. Disconnect, then connect again.",
    server_not_configured: "The NightSky Telegram integration is not configured by the administrator yet.",
    not_deployed: "The Telegram Ads server function could not be reached. It may not be deployed yet.",
    storage_error: "NightSky could not securely save or read this connection.",
    invalid_token_format: "That token does not look valid. Check the value and try again.",
  };
  /* status and body of a failed function call. No status means the request never got an answer. */
  function errorCode(status, body) {
    if (body && MESSAGES[body.error]) return body.error;
    if (status === 401) return "signin_required"; // Supabase's own gateway rejects expired sessions without "error"
    if (!status || status === 404) return "not_deployed";
    return "";
  }
  const STATUSES = { active: "Active", in_review: "In review", ready_for_review: "Not submitted", declined: "Declined", on_hold: "On hold", stopped: "Stopped" };
  const statusLabel = (status) => Object.hasOwn(STATUSES, status) ? STATUSES[status] : status;
  if (typeof module !== "undefined") { module.exports = { normalizeAccount, normalizeAds, formatMoney, errorCode, statusLabel, MESSAGES }; return; }

  const $ = (id) => document.getElementById(id);
  const supabase = root.supabase.createClient(root.NIGHTSKY_CONFIG.url, root.NIGHTSKY_CONFIG.key);
  const notice = (message, kind = "") => {
    $("telegramAuthNotice").textContent = message;
    $("telegramAuthNotice").className = "notice" + (kind ? " " + kind : "");
  };
  const buttonBusy = (button, busy, label) => { button.disabled = busy; if (busy) button.dataset.oldLabel = button.textContent; button.textContent = busy ? label : (button.dataset.oldLabel || button.textContent); };
  async function invoke(body) {
    const { data, error } = await supabase.functions.invoke("telegram-ads", { body });
    if (error) {
      let body = null;
      try { body = await error.context.json(); } catch (_) { /* no response, or not JSON */ }
      const code = errorCode(error.context?.status, body);
      if (code === "signin_required") signedOut();
      throw Object.assign(new Error(MESSAGES[code] || "The request failed. Please try again."), { code });
    }
    return data;
  }
  let out = false;
  function signedOut() {
    out = true;
    $("telegramDashboard").hidden = true;
    $("telegramToken").value = "";
    $("telegramConnect").disabled = true;
    notice(MESSAGES.signin_required, "error");
    const link = document.createElement("a"); link.href = "live.html#login"; link.textContent = "Open sign in";
    $("telegramAuthNotice").append(" ", link);
  }
  function showDashboard(data) {
    const account = normalizeAccount(data.account);
    $("telegramAccountTitle").textContent = account.title;
    $("telegramAccountMeta").textContent = "Account ID: " + account.account_id + (account.currency ? " · Currency: " + account.currency : "");
    $("telegramMetrics").replaceChildren(...[
      ["Available balance", formatMoney(account.remaining_budget, account.currency)],
      ["Spent budget", formatMoney(account.spent_budget, account.currency)],
      ["Budget in ads", formatMoney(account.ads_budget, account.currency)],
      ["Ads in account", data.ads ? String(data.total_count ?? data.ads.length) : "—"],
    ].map(([label, value]) => {
      const li = document.createElement("li"), span = document.createElement("span"), strong = document.createElement("b");
      span.textContent = label; strong.textContent = value; li.append(span, strong); return li;
    }));
    const ads = normalizeAds(data.ads);
    const emptyText = data.ads ? "No ads were returned for this account." : "The ads have not been loaded. Press Refresh data.";
    $("telegramAdsMore").textContent = data.total_count > ads.length ? "Showing the first " + ads.length + " of " + data.total_count + " ads." : "";
    $("telegramAdsRows").replaceChildren(...(ads.length ? ads.map((ad) => {
      const tr = document.createElement("tr");
      [ad.title + (ad.ad_id ? " · #" + ad.ad_id : ""), statusLabel(ad.status), ad.placement || "—",
        ad.views === null ? "—" : ad.views.toLocaleString("en-US"),
        ad.clicks === null ? "—" : ad.clicks.toLocaleString("en-US"),
        formatMoney(ad.spent_budget, ad.currency || account.currency)].forEach((value) => {
          const td = document.createElement("td"); td.textContent = value; tr.append(td);
        });
      return tr;
    }) : [(() => { const tr = document.createElement("tr"), td = document.createElement("td"); td.colSpan = 6; td.textContent = emptyText; tr.append(td); return tr; })()]));
    $("telegramDashboard").hidden = false;
    $("telegramFetchedAt").textContent = data.fetched_at ? "Last checked: " + new Date(data.fetched_at).toLocaleString() : "Account verified with Telegram.";
  }
  async function refresh() {
    const button = $("telegramRefresh");
    if (button) buttonBusy(button, true, "Refreshing…");
    try {
      const data = await invoke({ action: "sync" });
      showDashboard(data);
      $("telegramReset").hidden = true;
      notice("Telegram Ads account data refreshed successfully.", "success");
    } catch (error) {
      if (error.code === "signin_required") return;
      // figures from before stay on screen only when the failure is temporary
      if (["not_connected", "telegram_invalid_token", "reconnect_required"].includes(error.code)) $("telegramDashboard").hidden = true;
      // without the dashboard there is no Disconnect button, so offer removal here
      $("telegramReset").hidden = !$("telegramDashboard").hidden || ["not_connected", "not_deployed", "storage_error"].includes(error.code);
      notice(error.message, error.code === "not_connected" ? "" : "error");
    } finally { if (button) buttonBusy(button, false); }
  }
  async function start() {
    const { data } = await supabase.auth.getSession();
    if (!data.session) {
      signedOut();
      notice("Sign in to NightSky before connecting an advertising account.", "error");
      const link = document.createElement("a"); link.href = "live.html#login"; link.textContent = "Open sign in";
      $("telegramAuthNotice").append(" ", link);
      return;
    }
    notice("Signed in. Connect your Telegram Ads account when ready.");
    await refresh();
  }
  $("telegramConnectForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const token = $("telegramToken").value.trim();
    if (!token) return notice("Paste your Telegram Ads API token first.", "error");
    const button = $("telegramConnect");
    buttonBusy(button, true, "Verifying with Telegram…");
    try {
      const data = await invoke({ action: "connect", token });
      $("telegramToken").value = "";
      notice("Telegram accepted the token. The encrypted credential is stored on the NightSky server.", "success");
      showDashboard({ ...data, ads: null });
      await refresh();
    } catch (error) { if (error.code !== "signin_required") notice(error.message, "error"); }
    finally { buttonBusy(button, false); button.disabled = out; }
  });
  $("telegramRefresh").addEventListener("click", refresh);
  async function disconnect(button) {
    if (!confirm("Disconnect Telegram Ads from NightSky? The encrypted token will be deleted from NightSky.")) return;
    buttonBusy(button, true, "Disconnecting…");
    try {
      await invoke({ action: "disconnect" });
      $("telegramDashboard").hidden = true;
      $("telegramReset").hidden = true;
      notice("Telegram Ads was disconnected. You can revoke the API token in Telegram Ads too.", "success");
    } catch (error) { if (error.code !== "signin_required") notice(error.message, "error"); }
    finally { buttonBusy(button, false); }
  }
  $("telegramDisconnect").addEventListener("click", () => disconnect($("telegramDisconnect")));
  $("telegramReset").addEventListener("click", () => disconnect($("telegramReset")));
  /* signing out in another tab must remove the account figures from this one */
  supabase.auth.onAuthStateChange((event) => {
    if (event === "SIGNED_OUT") signedOut();
    else if (event === "SIGNED_IN" && out) location.reload();
  });
  start().catch(() => notice("Could not check your NightSky sign-in. Reload the page and try again.", "error"));
})(this);
