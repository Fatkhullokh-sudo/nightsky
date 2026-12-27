/* How money is written, and the currency filter shared by Overview and Campaigns. */
(function (root) {
  "use strict";
  const two = (n) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const usd = (n) => (n === null ? "—" : `$${two(n)}`);
  /* Imported money. Never a symbol: the code, or a plain statement that it is unknown. */
  const imported = (n, currency) => (n === null ? (currency === null ? "Mixed" : "—") : currency ? `${currency} ${two(n)}` : `${two(n)} (unknown)`);

  /* What to say when amounts cannot be added. */
  function breakdown({ known, unknown }) {
    const parts = known.map((k) => `${k.currency} ${two(k.spend)}`);
    if (unknown) parts.push(`${unknown} campaign${unknown === 1 ? "" : "s"} of unknown currency, not added`);
    return parts.join(" · ");
  }

  /* Fills the filter with what the data holds and returns the rows it lets through. */
  function filter(select, rows) {
    const known = [...new Set(rows.map((r) => r.currency).filter(Boolean))].sort();
    const values = known.concat(rows.some((r) => !r.currency) ? ["?"] : []);
    const kept = select.value;
    select.hidden = values.length < 2;
    select.replaceChildren(...[["", "All currencies"], ...values.map((v) => [v, v === "?" ? "Unknown currency" : v])]
      .map(([value, text]) => Object.assign(document.createElement("option"), { value, textContent: text })));
    select.value = !select.hidden && values.includes(kept) ? kept : "";
    return select.value ? rows.filter((r) => (r.currency || "?") === select.value) : rows;
  }

  root.Money = { usd, imported, breakdown, filter };
})(this);
