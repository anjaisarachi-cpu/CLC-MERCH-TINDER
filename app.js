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

  // ---- name ----
  $("name").value = name;
  $("name-form").addEventListener("submit", (e) => {
    e.preventDefault();
    name = $("name").value.trim();
    if (!name) return;
    store.set("name", name);
    $("hello-name").textContent = name.split(" ")[0];
    show("s-intro");
  });
  $("start").addEventListener("click", () => { idx = 0; answers = {}; renderCard(); show("s-swipe"); });

  // ---- deck ----
  // id -> array of colour slugs the person is OK with; shown = colour in the photo
  const okColours = {};
  const shownColour = {};
  function colourNames(item) {
    return item.colours.filter((c) => (okColours[item.id] || []).includes(c.slug)).map((c) => c.name);
  }

  let tipDone = false;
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
      '<div class="meta">' + esc(item.cut + " · " + item.type) + ' · <a href="' + esc(item.url) + '" target="_blank" rel="noopener">View on ImprintNow ↗</a></div>' +
      '<div class="prices"><span>5 ordered: <b>' + money(item.p5) + '</b></span><span>10 ordered: <b>' + money(item.p10) + "</b></span></div>" +
      '<p class="fine pnote">Unit prices are before 25% off. Estimate = 5-order price − 25% + 13% HST, free shipping.</p>' +
      (idx === 0 && !tipDone ? '<div class="tip" role="note">Pick every colour you\'re OK with</div>' : "") +
      '<div class="dots" role="group" aria-label="Colours you\'d be OK with">' +
      item.colours.map((c) => '<button type="button" data-c="' + c.slug + '" aria-pressed="' + ok.includes(c.slug) + '" title="' + esc(c.name) + '" aria-label="' + esc(c.name) + '" style="background:' + c.hex + '"></button>').join("") +
      "</div>" +
      '<p class="cname">OK with: <b>' + esc(names.join(", ")) + "</b>" + (item.colours.length > 1 ? (names.length < item.colours.length ? ' · <button type="button" class="link" data-all>any colour</button>' : "") : "") + "</p></div>";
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
    card.querySelector(".meta a").addEventListener("pointerdown", (e) => e.stopPropagation());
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

  // ---- size + submit ----
  function finishDeck() {
    const liked = order.filter((i) => answers[i.id] && answers[i.id].choice === "yes");
    $("my-likes").innerHTML = liked.length
      ? '<p class="fine">You liked ' + liked.length + ":</p>" + liked.map((i) => {
          const cs = answers[i.id].colours;
          const c = i.colours.find((x) => x.name === cs[0]) || i.colours[0];
          return '<div class="mini"><img alt="" src="' + imgSrc(i, c.slug) + '"><div class="t">' + esc(i.name) + "<small>OK with " + esc(cs.join(", ")) + " · ~" + money(final(i.p5)) + " est. final</small></div></div>";
        }).join("")
      : '<p class="fine">You didn\'t like anything. That\'s fine, but tell us why below.</p>';
    show("s-size");
  }

  $("size-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const payload = {
      name,
      size: $("size").value,
      comment: $("comment").value.trim(),
      answers: order.map((i) => ({ id: i.id, item: i.name, choice: (answers[i.id] || {}).choice || "skip", colours: (answers[i.id] || {}).colours || [] }))
    };
    store.set("submitted", payload);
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
    $("submit").disabled = false;
    $("submit-msg").textContent = "";
    show("s-results");
    loadResults();
  });

  $("redo").addEventListener("click", () => { show("s-intro"); });

  // ---- results ----
  async function loadResults() {
    const box = $("results");
    let people = [];
    if (URL_) {
      try {
        const r = await fetch(URL_ + "?t=" + Date.now());
        people = await r.json();
      } catch (e) {
        $("results-meta").textContent = "Couldn't load the team's picks right now. Try again in a minute.";
      }
    } else {
      const mine = store.get("submitted");
      if (mine) people = [mine];
      $("results-meta").textContent = "Team results aren't connected yet, so this shows only your picks.";
    }
    // make sure our own latest answer counts even if the sheet is a few seconds behind
    const mine = store.get("submitted");
    if (mine && !people.some((p) => (p.name || "").toLowerCase() === mine.name.toLowerCase())) people.push(mine);

    const total = people.length;
    if (URL_ && total) $("results-meta").textContent = total + (total === 1 ? " person has" : " people have") + " voted so far.";
    const rows = ITEMS.map((i) => {
      const likers = people.filter((p) => (p.answers || []).some((a) => a.id === i.id && a.choice === "yes"));
      const colours = {};
      likers.forEach((p) => {
        const a = p.answers.find((x) => x.id === i.id);
        const list = a.colours || (a.colour ? [a.colour] : []);
        list.forEach((n) => { colours[n] = (colours[n] || 0) + 1; });
      });
      // a colour everyone who liked it is OK with is what a one-colour batch needs
      const ranked = Object.entries(colours).sort((a, b) => b[1] - a[1]);
      const top = ranked[0];
      return { i, likers, top: top ? top[0] : null, topN: top ? top[1] : 0 };
    }).sort((a, b) => b.likers.length - a.likers.length || a.i.p5 - b.i.p5);

    box.innerHTML = rows.map(({ i, likers, top, topN }) => {
      const c = (top && i.colours.find((x) => x.name === top)) || i.colours[0];
      const pct = total ? Math.round((likers.length / total) * 100) : 0;
      return '<div class="res"><img alt="" src="' + imgSrc(i, c.slug) + '"><div><b>' + esc(i.name) + "</b>" +
        '<div class="who">' + "~" + money(final(i.p5)) + " est. final" + (top ? " · best colour: " + esc(top) + " (" + topN + " of " + likers.length + " OK)" : "") + "</div>" +
        '<div class="who">' + (likers.length ? esc(likers.map((p) => p.name).join(", ")) : "No likes yet") + "</div>" +
        '<div class="bar"><i style="width:' + pct + '%"></i></div></div>' +
        '<div class="count">' + likers.length + "<small>of " + total + "</small></div></div>";
    }).join("");
  }

  // returning visitor who already submitted: offer results straight away
  if (name && store.get("submitted")) {
    $("hello-name").textContent = name.split(" ")[0];
  }
})();
