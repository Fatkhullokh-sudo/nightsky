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
  if (typeof module !== "undefined") { module.exports = { normalizeAccount, normalizeAds, formatMoney }; return; }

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
      let code = "";
      try { code = (await error.context.json()).error || ""; } catch (_) { /* function gateway error */ }
      const messages = {
        signin_required: "Please sign in to NightSky first.",
        not_connected: "No Telegram Ads account is connected yet.",
        telegram_invalid_token: "Telegram rejected this token. Check it in your Telegram Ads account.",
        telegram_unavailable: "Telegram Ads could not be reached. Try again later.",
        telegram_api_error: "Telegram Ads returned an API error. Check that API access is enabled for this account.",
        telegram_bad_response: "Telegram Ads returned an unexpected response.",
        server_not_configured: "The NightSky Telegram integration is not configured by the administrator yet.",
        storage_error: "NightSky could not securely save or read this connection.",
        invalid_token_format: "That token does not look valid. Check the value and try again.",
      };
      throw new Error(messages[code] || "The request failed. Please try again.");
    }
    return data;
  }
  function showDashboard(data) {
    const account = normalizeAccount(data.account);
    $("telegramAccountTitle").textContent = account.title;
    $("telegramAccountMeta").textContent = "Account ID: " + account.account_id + (account.currency ? " · Currency: " + account.currency : "");
    $("telegramMetrics").replaceChildren(...[
      ["Available balance", formatMoney(account.remaining_budget, account.currency)],
      ["Spent budget", formatMoney(account.spent_budget, account.currency)],
      ["Budget in ads", formatMoney(account.ads_budget, account.currency)],
      ["Ads returned", String(normalizeAds(data.ads).length)],
    ].map(([label, value]) => {
      const li = document.createElement("li"), span = document.createElement("span"), strong = document.createElement("b");
      span.textContent = label; strong.textContent = value; li.append(span, strong); return li;
    }));
    const ads = normalizeAds(data.ads);
    $("telegramAdsRows").replaceChildren(...(ads.length ? ads.map((ad) => {
      const tr = document.createElement("tr");
      [ad.title + (ad.ad_id ? " · #" + ad.ad_id : ""), ad.status, ad.placement || "—",
        ad.views === null ? "—" : ad.views.toLocaleString("en-US"),
        ad.clicks === null ? "—" : ad.clicks.toLocaleString("en-US"),
        formatMoney(ad.spent_budget, ad.currency || account.currency)].forEach((value) => {
          const td = document.createElement("td"); td.textContent = value; tr.append(td);
        });
      return tr;
    }) : [(() => { const tr = document.createElement("tr"), td = document.createElement("td"); td.colSpan = 6; td.textContent = "No ads were returned for this account."; tr.append(td); return tr; })()]));
    $("telegramDashboard").hidden = false;
    $("telegramFetchedAt").textContent = data.fetched_at ? "Last checked: " + new Date(data.fetched_at).toLocaleString() : "Account verified with Telegram.";
  }
  async function refresh() {
    const button = $("telegramRefresh");
    if (button) buttonBusy(button, true, "Refreshing…");
    try {
      const data = await invoke({ action: "sync" });
      showDashboard(data);
      notice("Telegram Ads account data refreshed successfully.", "success");
    } catch (error) {
      if (error.message.startsWith("No Telegram Ads account")) $("telegramDashboard").hidden = true;
      notice(error.message, "error");
    } finally { if (button) buttonBusy(button, false); }
  }
  async function start() {
    const { data } = await supabase.auth.getSession();
    if (!data.session) {
      notice("Sign in to NightSky before connecting an advertising account. ", "error");
      const link = document.createElement("a"); link.href = "live.html"; link.textContent = "Open sign in";
      $("telegramAuthNotice").append(" ", link);
      $("telegramConnect").disabled = true;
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
      showDashboard({ ...data, ads: [] });
      await refresh();
    } catch (error) { notice(error.message, "error"); }
    finally { buttonBusy(button, false); }
  });
  $("telegramRefresh").addEventListener("click", refresh);
  $("telegramDisconnect").addEventListener("click", async () => {
    if (!confirm("Disconnect Telegram Ads from NightSky? The encrypted token will be deleted from NightSky.")) return;
    const button = $("telegramDisconnect"); buttonBusy(button, true, "Disconnecting…");
    try {
      await invoke({ action: "disconnect" });
      $("telegramDashboard").hidden = true;
      notice("Telegram Ads was disconnected. You can revoke the API token in Telegram Ads too.", "success");
    } catch (error) { notice(error.message, "error"); }
    finally { buttonBusy(button, false); }
  });
  start().catch(() => notice("Could not check your NightSky sign-in. Reload the page and try again.", "error"));
})(this);
