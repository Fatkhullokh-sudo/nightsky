/* Saves imported rows without ever merging two campaigns or losing a currency unnoticed.
   Works before and after supabase/009_ad_stats_identity_currency.sql has been run. */
(function (root) {
  "use strict";

  /* Why the rows cannot be saved in the old table, or "". It has no place for a campaign ID or a
     currency, and the statistics page reads all money in it as US dollars. */
  function blockedWithoutUpdate(rows) {
    if (rows.some((r) => r.campaign_id)) return "This file has campaign IDs, and the database cannot store them yet. Nothing was imported. Import it after database update 009.";
    const other = [...new Set(rows.map((r) => r.currency).filter((c) => c && c !== "USD"))];
    return other.length ? `This file is in ${other.join(", ")}, and the database cannot store a currency yet. Nothing was imported. Import it after database update 009.` : "";
  }

  /* One campaign name must be identified the same way everywhere in a source: always with an ID,
     or always without. Otherwise history splits or is counted twice. Returns the first name that
     breaks this, or null. Same name with different IDs is fine. */
  function mixedIdentity(stored, rows) {
    const seen = new Map();
    for (const r of [...stored, ...rows]) {
      const withId = !!r.campaign_id;
      if (seen.has(r.campaign) && seen.get(r.campaign) !== withId) return r.campaign;
      seen.set(r.campaign, withId);
    }
    return null;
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
  async function storedRows(db, source) {
    const all = [];
    for (;;) {
      const page = await db.from("ad_stats").select("day, campaign, campaign_id, currency").eq("source", source)
        .order("id").range(all.length, all.length + 999);
      if (page.error) return { error: page.error };
      if (!page.data.length) return { data: all };
      all.push(...page.data);
    }
  }

  /* Returns { message, saved }. */
  async function save(db, source, rows) {
    /* Every stored day of this source: a campaign can be identified differently on another day. */
    const found = await storedRows(db, source);
    /* 42703: the new columns do not exist yet. */
    const old = found.error && found.error.code === "42703";
    if (found.error && !old) return { saved: false, message: found.error.message };
    let list, onConflict, note = "";
    if (old) {
      const why = blockedWithoutUpdate(rows);
      if (why) return { saved: false, message: why };
      list = rows.map(({ day, campaign, impressions, clicks, spend, conversions }) => ({ source, day, campaign, impressions, clicks, spend, conversions }));
      onConflict = "user_id,source,day,campaign";
      if (rows.some((r) => r.currency)) note = " The currency (USD) was not stored.";
    } else {
      const name = mixedIdentity(found.data, rows);
      if (name !== null) {
        return { saved: false, message: `"${name}" would be identified by campaign ID in some rows and only by name in others. Nothing was imported. Export with the Campaign ID column, or delete this source and import all its files the same way.` };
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

  const api = { save, blockedWithoutUpdate, mixedIdentity, currencyClash };
  if (typeof module !== "undefined") module.exports = api;
  else root.ImportSave = api;
})(this);
