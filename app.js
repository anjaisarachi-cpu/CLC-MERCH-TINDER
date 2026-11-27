(function () {
  "use strict";
  const ITEMS = window.ITEMS;
  const URL_ = window.SCRIPT_URL;
  const $ = (id) => document.getElementById(id);
  const money = (v) => "$" + v.toFixed(2);
  const HST = 0.13, OFF = 0.25;
  const final = (p) => p * (1 - OFF) * (1 + HST); // free standard shipping
  const imgSrc = (item, slug) => "img/" + item.id + "--" + slug + ".webp";
  // full-size photo from ImprintNow's image server; falls back to our small copy
  const bigSrc = (item, slug) => { const c = item.colours.find((x) => x.slug === slug); return c && c.full ? "https://static.imprintnow.ca/" + c.full : imgSrc(item, slug); };
  const esc = (s) => String(s).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem("clc-" + k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem("clc-" + k, JSON.stringify(v)); } catch (e) {} }
  };

  // Picks first, then the rest in their listed order.
  const order = ITEMS.slice().sort((a, b) => (b.pick ? 1 : 0) - (a.pick ? 1 : 0));
  let name = store.get("name") || "";
  let idx = 0;
  let answers = {}; // id -> {choice:"yes"|"no", colour}

  function show(id) {
    document.querySelectorAll(".screen").forEach((s) => (s.hidden = s.id !== id));
    window.scrollTo(0, 0);
  }

  // ---- who are you ----
  const TEAM = ["Ali", "Sonia", "Geffen", "Julia", "Libby", "Shifa", "Charlie", "Liam", "Catie", "Anjais"];
  const EMOJI = { Ali: "👴" }; // shown on the button only; the saved name stays plain
  let teamPeople = [];
  function renderPeople() {
    const done = new Set(teamPeople.map((p) => (p.name || "").toLowerCase()));
    $("people").innerHTML = TEAM.map((n) => '<button type="button" class="who-btn' + (done.has(n.toLowerCase()) ? " done" : "") + '" data-n="' + n + '">' +
      esc(n) + (EMOJI[n] ? " " + EMOJI[n] : "") + (done.has(n.toLowerCase()) ? '<small>✓ voted</small>' : "") + "</button>").join("");
    $("people-meta").textContent = done.size ? done.size + " of " + TEAM.length + " have voted. Tap your name to vote or see how it's going." : "Tap your name to start.";
  }
  renderPeople();
  if (URL_) fetch(URL_ + "?t=" + Date.now()).then((r) => r.json()).then((p) => { teamPeople = p; renderPeople(); }).catch(() => {});
  $("people").addEventListener("click", (e) => {
    const b = e.target.closest(".who-btn"); if (!b) return;
    const picked = b.dataset.n;
    if (picked !== name) { // different person on this device: forget the old one's local answers
      store.set("submitted", null);
      answers = {}; Object.keys(okColours).forEach((k) => delete okColours[k]);
      $("size").value = ""; $("comment").value = "";
    }
    name = picked; store.set("name", name);
    $("hello-name").textContent = name;
    const theirs = teamPeople.find((p) => (p.name || "").toLowerCase() === name.toLowerCase());
    if (theirs) {
      const mine = store.get("submitted");
      const payload = mine && mine.name === name ? mine : { name, size: "", comment: "", answers: theirs.answers || [] };
      store.set("submitted", payload);
      hydrate(payload);
      show("s-results"); loadResults();
    } else show("s-intro");
  });
  $("switch").addEventListener("click", () => { show("s-name"); });

  $("start").addEventListener("click", () => { idx = 0; renderCard(); show("s-swipe"); });

  // ---- deck ----
  // id -> array of colour slugs the person is OK with; shown = colour in the photo
  const okColours = {};
  const shownColour = {};
  function colourNames(item) {
    return item.colours.filter((c) => (okColours[item.id] || []).includes(c.slug)).map((c) => c.name);
  }

  let tipDone = false;
  let priceOpen = false, sizeOpen = false;
  function renderCard() {
    const deck = $("deck");
    deck.innerHTML = "";
    if (idx >= order.length) return finishDeck();
    $("progress").textContent = idx + 1 + " / " + order.length;
    const item = order[idx];
    if (!okColours[item.id]) okColours[item.id] = [item.colours[0].slug];
    const shown = shownColour[item.id] || okColours[item.id][0];
    const shownName = item.colours.find((c) => c.slug === shown).name;
    const ok = okColours[item.id];
    const names = colourNames(item);
    const card = document.createElement("article");
    card.className = "card";
    card.innerHTML =
      '<div class="photo">' + (item.pick ? '<span class="badge">Editor\'s pick</span>' : "") +
      '<span class="stamp yes">YES</span><span class="stamp no">NOPE</span>' +
      '<img alt="' + esc(item.name + " in " + shownName) + '" referrerpolicy="no-referrer" src="' + bigSrc(item, shown) + '" onerror="this.onerror=null;this.src=\'' + imgSrc(item, shown) + '\'">' +
      '<button type="button" class="zoom-btn" aria-label="Zoom in on photo">⤢ Zoom</button></div>' +
      '<div class="info"><div class="row"><h3>' + esc(item.name) + '</h3><span class="price">~' + money(final(item.p5)) + '<small>est. final, each</small></span></div>' +
      '<div class="row meta"><span>' + esc(item.cut + " · " + item.type) + '</span><span class="toggles"><button type="button" class="pd-toggle" data-t="price" aria-expanded="' + priceOpen + '">Price details ' + (priceOpen ? "▴" : "▾") + "</button></span></div>" +
      (priceOpen ? '<div class="pd"><div class="prices"><span>5 ordered: <b>' + money(item.p5) + '</b></span><span>10 ordered: <b>' + money(item.p10) + "</b></span></div></div>" : "") +
      (idx === 0 && !tipDone ? '<div class="tip" role="note">Pick every colour you\'re OK with</div>' : "") +
      '<div class="dots" role="group" aria-label="Colours you\'d be OK with">' +
      item.colours.map((c) => '<button type="button" data-c="' + c.slug + '" aria-pressed="' + ok.includes(c.slug) + '" title="' + esc(c.name) + '" aria-label="' + esc(c.name) + '" style="background:' + c.hex + '"></button>').join("") +
      "</div>" +
      '<p class="cname">OK with: <b>' + esc(names.join(", ")) + "</b>" + (item.colours.length > 1 ? (names.length < item.colours.length ? ' · <button type="button" class="link" data-all>any colour</button>' : "") : "") + "</p>" +
      '<a class="ext" href="' + esc(item.url) + '" target="_blank" rel="noopener">View on ImprintNow ↗</a></div>';
    deck.appendChild(card);
    card.querySelectorAll(".dots button").forEach((b) =>
      b.addEventListener("click", (e) => {
        e.stopPropagation();
        tipDone = true;
        const c = b.dataset.c, list = okColours[item.id];
        if (list.includes(c)) { if (list.length > 1) list.splice(list.indexOf(c), 1); shownColour[item.id] = c; }
        else { list.push(c); shownColour[item.id] = c; }
        if (!list.includes(shownColour[item.id])) shownColour[item.id] = list[0];
        renderCard();
      })
    );
    const openZoom = () => {
      const z = $("zoom"), zi = $("zoom-img");
      zi.onerror = () => { zi.onerror = null; zi.src = imgSrc(item, shown); };
      zi.src = bigSrc(item, shown); zi.alt = item.name + " in " + shownName;
      zi.classList.remove("big"); z.hidden = false; $("zoom-close").focus();
    };
    card.querySelector(".zoom-btn").addEventListener("click", (e) => { e.stopPropagation(); openZoom(); });
    card.querySelector(".zoom-btn").addEventListener("pointerdown", (e) => e.stopPropagation());
    card.querySelector(".ext").addEventListener("pointerdown", (e) => e.stopPropagation());
    card.querySelectorAll(".pd-toggle").forEach((pt) => {
      pt.addEventListener("pointerdown", (e) => e.stopPropagation());
      pt.addEventListener("click", (e) => { e.stopPropagation(); if (pt.dataset.t === "size") sizeOpen = !sizeOpen; else priceOpen = !priceOpen; renderCard(); });
    });
    card.querySelector(".photo img").addEventListener("click", openZoom);
    const all = card.querySelector("[data-all]");
    if (all) all.addEventListener("click", (e) => { e.stopPropagation(); okColours[item.id] = item.colours.map((c) => c.slug); renderCard(); });
    drag(card);
  }

  function decide(choice) {
    const item = order[idx];
    if (!item) return;
    tipDone = true;
    answers[item.id] = { choice, colours: colourNames(item) };
    const card = $("deck").querySelector(".card");
    if (card) {
      card.style.transform = "translateX(" + (choice === "yes" ? 140 : -140) + "%) rotate(" + (choice === "yes" ? 18 : -18) + "deg)";
      setTimeout(() => { idx++; renderCard(); }, 220);
    } else { idx++; renderCard(); }
  }
  $("btn-yes").addEventListener("click", () => decide("yes"));
  $("btn-no").addEventListener("click", () => decide("no"));
  document.addEventListener("keydown", (e) => {
    if ($("s-swipe").hidden || !$("zoom").hidden) return;
    if (e.key === "ArrowRight") decide("yes");
    if (e.key === "ArrowLeft") decide("no");
  });

  function drag(card) {
    let x0 = 0, y0 = 0, dx = 0, active = false, onPhoto = false;
    const yes = card.querySelector(".stamp.yes"), no = card.querySelector(".stamp.no");
    card.addEventListener("pointerdown", (e) => {
      if (e.target.closest(".dots")) return;
      onPhoto = !!e.target.closest(".photo");
      active = true; x0 = e.clientX; y0 = e.clientY; dx = 0;
      card.classList.add("dragging"); card.setPointerCapture(e.pointerId);
    });
    card.addEventListener("pointermove", (e) => {
      if (!active) return;
      dx = e.clientX - x0;
      const dy = (e.clientY - y0) * 0.2;
      card.style.transform = "translate(" + dx + "px," + dy + "px) rotate(" + dx / 18 + "deg)";
      yes.style.opacity = Math.max(0, Math.min(1, dx / 90));
      no.style.opacity = Math.max(0, Math.min(1, -dx / 90));
    });
    const end = (e) => {
      if (!active) return;
      active = false; card.classList.remove("dragging");
      if (dx > 90) decide("yes");
      else if (dx < -90) decide("no");
      else {
        card.style.transform = ""; yes.style.opacity = 0; no.style.opacity = 0;
        if (Math.abs(dx) < 6 && onPhoto && e && e.type === "pointerup") card.querySelector(".zoom-btn").click();
      }
    };
    card.addEventListener("pointerup", end);
    card.addEventListener("pointercancel", end);
  }

  // ---- zoom ----
  const closeZoom = () => { $("zoom").hidden = true; };
  $("zoom-close").addEventListener("click", closeZoom);
  $("zoom-img").addEventListener("click", (e) => {
    const im = e.currentTarget, r = im.getBoundingClientRect();
    im.style.transformOrigin = ((e.clientX - r.left) / r.width) * 100 + "% " + ((e.clientY - r.top) / r.height) * 100 + "%";
    im.classList.toggle("big");
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("zoom").hidden) closeZoom(); });

  // ---- team data (shared by last step + results) ----
  async function fetchPeople() {
    let people = [], ok = true;
    if (URL_) {
      try { people = await (await fetch(URL_ + "?t=" + Date.now())).json(); } catch (e) { ok = false; }
    } else {
      const m = store.get("submitted"); if (m) people = [m];
    }
    const mine = store.get("submitted");
    if (mine) {
      people = people.filter((p) => (p.name || "").toLowerCase() !== mine.name.toLowerCase());
      people.push(mine); // our latest answer wins even if the sheet is a few seconds behind
    }
    return { people, ok };
  }
  function tally(people) {
    return ITEMS.map((i) => {
      const likers = people.filter((p) => (p.answers || []).some((a) => a.id === i.id && a.choice === "yes"));
      const colours = {};
      likers.forEach((p) => {
        const a = p.answers.find((x) => x.id === i.id);
        (a.colours || (a.colour ? [a.colour] : [])).forEach((n) => { colours[n] = (colours[n] || 0) + 1; });
      });
      const top = Object.entries(colours).sort((x, y) => y[1] - x[1])[0];
      return { i, likers, top: top ? top[0] : null, topN: top ? top[1] : 0 };
    }).sort((a, b) => b.likers.length - a.likers.length || a.i.p5 - b.i.p5);
  }
  function leadersHTML(rows) {
    const pick = (f) => rows.find((r) => f(r.i) && r.likers.length);
    const line = (label, r) => '<div class="lead-row"><span class="lab">' + label + "</span>" + (r
      ? "<b>" + esc(r.i.name) + "</b><small>" + r.likers.length + (r.likers.length === 1 ? " like" : " likes") + (r.top ? " · " + esc(r.top) : "") + " · ~" + money(final(r.i.p5)) + "</small>"
      : "<small>No likes yet</small>") + "</div>";
    return '<div class="leaders"><h3>Current leaders</h3>' +
      '<p class="fine">If we place one order</p>' + line("Everyone", pick(() => true)) +
      '<p class="fine">If we place two orders</p>' + line("Men's", pick((i) => i.cut === "Men's")) + line("Women's", pick((i) => i.cut === "Women's")) +
      "</div>";
  }
  const countText = (n) => n + " of " + TEAM.length + " have voted so far";

  // ---- last step: review / edit picks ----
  function renderEditor() {
    const liked = order.filter((i) => answers[i.id] && answers[i.id].choice === "yes").length;
    $("my-likes").innerHTML = '<p class="fine">You liked <b>' + liked + "</b> of " + order.length + ". Tap ♥ to change, and tap the dots for the colours you're OK with.</p>" +
      order.map((i) => {
        const yes = answers[i.id] && answers[i.id].choice === "yes";
        if (!okColours[i.id]) okColours[i.id] = [i.colours[0].slug];
        const ok = okColours[i.id];
        const shown = ok[0];
        return '<div class="mini' + (yes ? " on" : "") + '" data-id="' + i.id + '"><img alt="" src="' + imgSrc(i, shown) + '"><div class="t">' + esc(i.name) +
          "<small>" + esc(i.cut) + " · ~" + money(final(i.p5)) + " est. final</small>" +
          (yes ? '<div class="dots sm">' + i.colours.map((c) => '<button type="button" data-c="' + c.slug + '" aria-pressed="' + ok.includes(c.slug) + '" aria-label="' + esc(c.name) + '" title="' + esc(c.name) + '" style="background:' + c.hex + '"></button>').join("") + "</div>" : "") +
          '</div><button type="button" class="heart" aria-pressed="' + yes + '" aria-label="Like ' + esc(i.name) + '">' + (yes ? "♥" : "♡") + "</button></div>";
      }).join("");
  }
  $("my-likes").addEventListener("click", (e) => {
    const row = e.target.closest(".mini"); if (!row) return;
    const item = ITEMS.find((x) => x.id === row.dataset.id);
    if (e.target.closest(".heart")) {
      const yes = !(answers[item.id] && answers[item.id].choice === "yes");
      answers[item.id] = { choice: yes ? "yes" : "no", colours: colourNames(item) };
    } else if (e.target.dataset.c) {
      const list = okColours[item.id], c = e.target.dataset.c;
      if (list.includes(c)) { if (list.length > 1) list.splice(list.indexOf(c), 1); } else list.push(c);
      answers[item.id].colours = colourNames(item);
    } else return;
    renderEditor(); renderSizeCharts();
  });
  async function teamMini() {
    $("team-mini").innerHTML = '<p class="fine">Loading the team\'s picks…</p>';
    const { people, ok } = await fetchPeople();
    const others = people.filter((p) => !store.get("submitted") || p.name.toLowerCase() !== store.get("submitted").name.toLowerCase());
    if (!ok) { $("team-mini").innerHTML = ""; return; }
    $("team-mini").innerHTML = '<p class="count-line">' + countText(people.length) + "</p>" + (people.length ? leadersHTML(tally(people)) : "");
    void others;
  }
  function sizeTable(item) {
    if (!item.sizes) return '<p class="fine">ImprintNow doesn\'t list measurements for this one.</p>';
    return '<div class="sz-wrap"><table class="sz"><thead><tr><th>in.</th>' + item.sizes.cols.map((c) => "<th>" + esc(c) + "</th>").join("") + "</tr></thead><tbody>" +
      item.sizes.rows.map((r) => "<tr><th>" + esc(r[0]) + "</th>" + r.slice(1).map((v) => "<td>" + esc(v) + "</td>").join("") + "</tr>").join("") + "</tbody></table></div>" +
      (item.sizesNote ? '<p class="fine">' + esc(item.sizesNote) + "</p>" : "");
  }
  function renderSizeCharts() {
    const liked = order.filter((i) => answers[i.id] && answers[i.id].choice === "yes");
    const rest = order.filter((i) => !liked.includes(i));
    const block = (title, list) => list.length ? '<p class="eyebrow sz-head">' + title + "</p>" + list.map((i) => "<details class=\"sz-item\"><summary>" + esc(i.name) + "</summary>" + sizeTable(i) + "</details>").join("") : "";
    $("size-charts").innerHTML = block("Pieces you liked", liked) + block("Everything else", rest);
  }
  function finishDeck() {
    renderSizeCharts();
    renderEditor();
    show("s-size");
    teamMini();
  }

  $("size-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const payload = {
      name,
      size: $("size").value,
      comment: $("comment").value.trim(),
      answers: order.map((i) => ({ id: i.id, item: i.name, choice: (answers[i.id] || {}).choice || "skip", colours: (answers[i.id] || {}).colours || [] }))
    };
    $("submit").disabled = true;
    $("submit-msg").textContent = "Sending…";
    if (URL_) {
      try {
        await fetch(URL_, { method: "POST", mode: "no-cors", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(payload) });
      } catch (err) {
        $("submit-msg").textContent = "That didn't send. Check your connection and try again.";
        $("submit").disabled = false;
        return;
      }
    }
    store.set("submitted", payload);
    $("submit").disabled = false;
    $("submit-msg").textContent = "";
    show("s-results");
    loadResults();
  });

  function startOver() {
    answers = {}; idx = 0; tipDone = false;
    Object.keys(okColours).forEach((k) => delete okColours[k]);
    Object.keys(shownColour).forEach((k) => delete shownColour[k]);
    show("s-intro");
  }
  $("restart").addEventListener("click", startOver);
  $("restart2").addEventListener("click", startOver);
  $("edit").addEventListener("click", () => { renderEditor(); renderSizeCharts(); show("s-size"); teamMini(); });

  // ---- results ----
  let view = "item";
  document.querySelectorAll(".tabs button").forEach((b) => b.addEventListener("click", () => {
    view = b.dataset.view;
    document.querySelectorAll(".tabs button").forEach((x) => x.setAttribute("aria-selected", x === b));
    loadResults(true);
  }));
  let lastPeople = null;
  async function loadResults(cached) {
    const box = $("results");
    let people;
    if (cached && lastPeople) people = lastPeople;
    else {
      const r = await fetchPeople();
      people = r.people; lastPeople = people; if (r.ok && URL_) { teamPeople = people; renderPeople(); }
      if (!r.ok) $("results-meta").textContent = "Couldn't load the team's picks right now. Try again in a minute.";
      else if (!URL_) $("results-meta").textContent = "Team results aren't connected yet, so this shows only your picks.";
      else $("results-meta").textContent = countText(people.length) + ".";
    }
    const total = people.length;
    const rows = tally(people);
    $("leaders").innerHTML = total ? leadersHTML(rows) : "";
    if (view === "person") {
      box.innerHTML = people.slice().sort((a, b) => a.name.localeCompare(b.name)).map((p) => {
        const likes = (p.answers || []).filter((a) => a.choice === "yes");
        return '<div class="person"><b>' + esc(p.name) + '</b><span class="fine"> · ' + likes.length + (likes.length === 1 ? " like" : " likes") + "</span>" +
          (likes.length ? "<ul>" + likes.map((a) => { const it = ITEMS.find((x) => x.id === a.id); return "<li>" + esc(it ? it.name : a.item) + ' <span class="fine">(' + esc((a.colours || (a.colour ? [a.colour] : [])).join(", ")) + ")</span></li>"; }).join("") + "</ul>" : '<p class="fine">Didn\'t like anything</p>') +
          "</div>";
      }).join("") || '<p class="fine">No one yet.</p>';
      return;
    }
    box.innerHTML = rows.map(({ i, likers, top, topN }) => {
      const c = (top && i.colours.find((x) => x.name === top)) || i.colours[0];
      const pct = total ? Math.round((likers.length / total) * 100) : 0;
      return '<div class="res"><img alt="" src="' + imgSrc(i, c.slug) + '"><div><b>' + esc(i.name) + "</b>" +
        '<div class="who">' + "~" + money(final(i.p5)) + " est. final" + (top ? " · best colour: " + esc(top) + " (" + topN + " of " + likers.length + " OK)" : "") + "</div>" +
        '<div class="who">' + (likers.length ? "Liked by " + esc(likers.map((p) => p.name).join(", ")) : "No likes yet") + "</div>" +
        '<div class="bar"><i style="width:' + pct + '%"></i></div></div>' +
        '<div class="count">' + likers.length + "<small>of " + total + "</small></div></div>";
    }).join("");
  }

  // returning visitor: restore their last submission so "edit" starts from it
  function hydrate(m) {
    if (!m || !m.answers) return;
    m.answers.forEach((a) => {
      const it = ITEMS.find((x) => x.id === a.id); if (!it) return;
      const cs = a.colours || (a.colour ? [a.colour] : []);
      const slugs = it.colours.filter((c) => cs.includes(c.name)).map((c) => c.slug);
      okColours[it.id] = slugs.length ? slugs : [it.colours[0].slug];
      if (a.choice === "yes" || a.choice === "no") answers[it.id] = { choice: a.choice, colours: cs };
    });
    if (m.size) $("size").value = m.size;
    if (m.comment) $("comment").value = m.comment;
  }
  hydrate(store.get("submitted"));

  // returning visitor who already submitted: offer results straight away
  if (name) $("hello-name").textContent = name;
})();
