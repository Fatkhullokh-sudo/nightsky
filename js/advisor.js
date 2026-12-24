/* AI advisor, with a simple built-in answer when the AI is not switched on. Browser and Node. */
(function (root) {
  "use strict";

  /* Placements that fit a budget, most viewers per dollar first. Uses the owners' own figures. */
  function suggest(listings, budget) {
    return listings
      .map((l) => ({ l, units: Math.floor(budget / (Number(l.price) * 1.05)) }))
      .filter((x) => x.units >= 1)
      .sort((a, b) => (b.l.audience || 0) / b.l.price - (a.l.audience || 0) / a.l.price)
      .slice(0, 3);
  }

  if (typeof module !== "undefined") { module.exports = { suggest }; return; }

  const $ = (id) => document.getElementById(id);
  const el = (tag, text, props) => Object.assign(document.createElement(tag), { textContent: text || "" }, props);
  let db = null;
  let listings = () => [];

  function add(text, mine) {
    const bubble = el("div", "", { className: mine ? "msg mine" : "msg" });
    bubble.append(el("div", text));
    if (mine) bubble.setAttribute("data-no-i18n", "");
    $("aiLog").append(bubble);
    $("aiLog").scrollTop = $("aiLog").scrollHeight;
    return bubble;
  }

  function basic(budget) {
    add("The AI is not switched on yet, so this is a simple calculation from the listed prices.");
    if (!(budget > 0)) return add("Enter your budget to see which placements fit it.");
    const found = suggest(listings(), budget);
    if (!found.length) return add("No placement fits this budget. Post a request so owners can make an offer.");
    found.forEach(({ l, units }) => {
      add(`${l.name} (${l.channel}): you can buy ${units}, at $${l.price} each plus the 5% fee.`);
    });
  }

  async function ask() {
    const question = $("aiQuestion").value.trim();
    const budget = +$("aiBudget").value;
    if (!question && !(budget > 0)) return add("Type a question or a budget first.");
    add(question || `$${budget}`, true);
    $("aiQuestion").value = "";
    $("aiAsk").disabled = true;
    const wait = add("Thinking...");
    try {
      const { data, error } = await db.functions.invoke("advisor", {
        body: { question: `${question}${budget > 0 ? ` My budget is $${budget}.` : ""}`, language: root.Settings.lang() },
      });
      wait.remove();
      if (!error && data && data.answer) {
        add(data.answer).setAttribute("data-no-i18n", "");
      } else if (error && error.context && error.context.status === 429) {
        add("You reached today's limit of 20 questions.");
      } else {
        basic(budget);
      }
    } catch (e) {
      wait.remove();
      basic(budget);
    } finally {
      $("aiAsk").disabled = false;
    }
  }

  $("aiAsk").onclick = ask;
  $("aiQuestion").addEventListener("keydown", (e) => { if (e.key === "Enter") ask(); });

  root.Advisor = {
    suggest,
    start(client, getListings) { db = client; listings = getListings; $("aiLog").replaceChildren(); },
  };
})(this);
