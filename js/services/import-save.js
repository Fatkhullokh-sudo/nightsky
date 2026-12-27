/* Saves imported rows without ever merging two campaigns or losing a currency unnoticed.
   Works before and after supabase/009_ad_stats_identity_currency.sql has been run. */
(function (root) {
  "use strict";

  /* Why the rows cannot be saved in the old table, or "" if nothing would be merged. */
  function blockedWithoutUpdate(rows) {
    const ids = new Map(), currencies = new Set();
    for (const r of rows) {
      currencies.add(r.currency || "");
      const key = `${r.day}|${r.campaign}`;
      if (ids.has(key) && ids.get(key) !== (r.campaign_id || "")) return "This file has different campaigns with the same name. Nothing was imported: the database needs update 009 first.";
      ids.set(key, r.campaign_id || "");
    }
    return currencies.size > 1 ? "This file mixes currencies. Nothing was imported: the database needs update 009 first." : "";
  }

  /* True if a day already stored without a campaign ID would be counted again under an ID, or the reverse. */
  function wouldCountTwice(stored, rows) {
    const seen = new Map();
    stored.forEach((r) => seen.set(`${r.day}|${r.campaign}`, !!r.campaign_id));
    return rows.some((r) => seen.has(`${r.day}|${r.campaign}`) && seen.get(`${r.day}|${r.campaign}`) !== !!r.campaign_id);
  }

  /* A stored currency is never replaced by a different one, or by "unknown".
     Unknown may become known. Returns the stored currency in the way, or "". */
  function currencyClash(stored, rows) {
    const key = (r) => JSON.stringify([r.day, r.campaign_id ? "id" : "name", r.campaign_id || r.campaign]);
    const known = new Map(stored.filter((r) => r.currency).map((r) => [key(r), r.currency]));
    const hit = rows.find((r) => known.has(key(r)) && known.get(key(r)) !== (r.currency || ""));
    return hit ? known.get(key(hit)) : "";
  }

  /* The API returns a limited number of rows at a time, so read every page. */
  async function storedRows(db, source, from, to) {
    const all = [];
    for (;;) {
      const page = await db.from("ad_stats").select("day, campaign, campaign_id, currency").eq("source", source)
        .gte("day", from).lte("day", to).order("id").range(all.length, all.length + 999);
      if (page.error) return { error: page.error };
      if (!page.data.length) return { data: all };
      all.push(...page.data);
    }
  }

  /* Returns { message, saved }. */
  async function save(db, source, rows) {
    const days = rows.map((r) => r.day).sort();
    const found = await storedRows(db, source, days[0], days[days.length - 1]);
    /* 42703: the new columns do not exist yet. */
    const old = found.error && found.error.code === "42703";
    if (found.error && !old) return { saved: false, message: found.error.message };
    let list, onConflict, note = "";
    if (old) {
      const why = blockedWithoutUpdate(rows);
      if (why) return { saved: false, message: why };
      list = rows.map(({ day, campaign, impressions, clicks, spend, conversions }) => ({ source, day, campaign, impressions, clicks, spend, conversions }));
      onConflict = "user_id,source,day,campaign";
      if (rows.some((r) => r.currency || r.campaign_id)) note = " Currency and campaign IDs were not stored, so money shows as unknown currency.";
    } else {
      if (wouldCountTwice(found.data, rows)) {
        return { saved: false, message: "Some of these days are already stored with a different kind of campaign identification. Nothing was imported. Delete this source, then import again, so nothing is counted twice." };
      }
      const stored = currencyClash(found.data, rows);
      if (stored) {
        return { saved: false, message: `Some of these days are already stored in ${stored}, and this file gives another currency or none. Nothing was imported. Delete this source first if the stored numbers are wrong.` };
      }
      list = rows.map((r) => ({ campaign_id: "", currency: "", ...r, source }));
      onConflict = "user_id,source,day,campaign_key";
    }
    const result = await db.from("ad_stats").upsert(list, { onConflict });
    if (result.error) return { saved: false, message: result.error.message };
    return { saved: true, message: `Imported ${list.length} rows.${note}` };
  }

  const api = { save, blockedWithoutUpdate, wouldCountTwice, currencyClash };
  if (typeof module !== "undefined") module.exports = api;
  else root.ImportSave = api;
})(this);
