/* The settings menu on the home page. It looks and works like the one in the mod, but changes nothing. */
(() => {
  const box = document.querySelector("#menu");
  if (!box) return;
  const PAGES = window.MENU;
  const COLORS = ["#FF2020", "#FF8A20", "#FFE020", "#A0FF20", "#20FF40", "#20FFB0", "#20F0FF", "#3070FF", "#9040FF", "#FF40E0", "#FFFFFF", "#000000"];
  const COG = "...###...|.#.###.#.|..#####..|####.####|###...###|####.####|..#####..|.#.###.#.|...###...";
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (tag === "button") e.type = "button"; return e; };
  const copy = value => JSON.parse(JSON.stringify(value));

  let page = PAGES[0], query = "";
  const open = new Set(), found = new Set();

  const side = box.querySelector(".m-side"), list = box.querySelector(".m-list"), search = box.querySelector(".m-search");
  const bubble = el("div", "m-bubble");
  bubble.setAttribute("role", "status");
  bubble.hidden = true;
  box.append(bubble);

  function say(at, text) {
    bubble.textContent = text;
    bubble.hidden = false;
    const b = box.getBoundingClientRect(), a = at.getBoundingClientRect(), w = bubble.offsetWidth, h = bubble.offsetHeight;
    bubble.style.left = Math.max(4, Math.min(a.left - b.left + a.width / 2 - w / 2, b.width - w - 4)) + "px";
    const below = a.bottom - b.top + 6;
    bubble.style.top = (below + h > b.height ? a.top - b.top - h - 6 : below) + "px";
  }
  const hush = () => { bubble.hidden = true; };

  function help(text) {
    const b = el("button", "m-help", "?");
    b.setAttribute("aria-label", text);
    b.onmouseenter = b.onfocus = b.onclick = () => say(b, text);
    b.onmouseleave = b.onblur = hush;
    return b;
  }

  function onlyInGame(b) {
    b.onclick = () => say(b, "Only in the game");
    b.onmouseleave = b.onblur = hush;
    return b;
  }

  function cog(o) {
    const b = el("button", "m-cog");
    b.setAttribute("aria-label", "Options of " + o.n);
    b.setAttribute("aria-expanded", isOpen(o));
    const path = COG.split("|").flatMap((row, y) => [...row].map((c, x) => c === "#" ? `M${x} ${y}h1v1h-1z` : "")).join("");
    b.innerHTML = `<svg viewBox="0 0 9 9" aria-hidden="true"><path d="${path}"/></svg>`;
    b.onclick = () => fold(o);
    return b;
  }

  const isOpen = o => open.has(o) || found.has(o);
  function fold(o) {
    if (isOpen(o)) { open.delete(o); found.delete(o); } else open.add(o);
    draw();
    const row = list.querySelector(`[data-id="${ids.get(o)}"]`);
    row.querySelector("[aria-expanded]").focus({ preventScroll: true });
    if (isOpen(o)) {
      const end = row.nextElementSibling.offsetTop + row.nextElementSibling.offsetHeight;
      list.scrollTop = Math.max(list.scrollTop, Math.min(row.offsetTop, end - list.clientHeight));
    }
  }

  const ids = new Map();
  function line(o) {
    const row = el("div", "m-row m-" + o.k + (o.half ? " m-half" : ""));
    if (!ids.has(o)) ids.set(o, ids.size);
    row.dataset.id = ids.get(o);
    const name = el("span", "m-name", o.n);
    if (o.c) name.style.color = "#" + o.c.toString(16).padStart(6, "0");

    if (o.k === "label" || o.k === "text") {
      row.append(name);
    } else if (o.k === "slider") {
      const value = el("span", "m-value", o.steps[o.at]), input = el("input");
      Object.assign(input, { type: "range", min: 0, max: o.steps.length - 1, value: o.at });
      input.setAttribute("aria-label", o.n);
      const show = () => { value.textContent = o.steps[o.at]; input.setAttribute("aria-valuetext", o.steps[o.at]); input.style.setProperty("--at", o.at / (o.steps.length - 1)); };
      input.oninput = () => { o.at = +input.value; show(); };
      show();
      row.append(name, value, input);
    } else if (o.k === "color") {
      const value = el("span", "m-value"), chip = el("i"), hex = el("span"), colors = el("div", "m-colors");
      const show = () => { chip.style.background = o.v; hex.textContent = o.v; [...colors.children].forEach((c, i) => c.setAttribute("aria-pressed", COLORS[i] === o.v)); };
      COLORS.forEach(c => { const b = el("button"); b.style.background = c; b.setAttribute("aria-label", o.n + " " + c); b.onclick = () => { o.v = c; show(); }; colors.append(b); });
      show();
      value.append(chip, hex);
      row.append(name, value, colors);
    } else {
      const press = el("button", "m-press");
      press.setAttribute("aria-label", o.n);
      row.append(press, name);
      if (o.h) row.append(help(o.h));
      if (o.new) row.append(el("span", "m-new", "Not tested"));
      row.append(el("span", "m-gap"));
      if (o.k === "toggle") {
        press.setAttribute("role", "switch");
        const show = () => { press.setAttribute("aria-checked", !!o.on); row.classList.toggle("on", !!o.on); };
        press.onclick = () => { o.on = o.on ? 0 : 1; show(); if (o.sub) draw(); count(); };
        show();
        if (o.cog) row.append(cog(o));
        row.append(el("span", "m-switch"));
      } else if (o.k === "fold") {
        const value = el("span", "m-value");
        value.counts = o.cog;
        press.setAttribute("aria-expanded", isOpen(o));
        press.onclick = () => fold(o);
        row.append(value, el("span", "m-arrow"));
      } else if (o.n === "Wardrobe") {
        press.onclick = () => document.querySelector("#golem").scrollIntoView();
        row.append(el("span", "m-value", o.v), el("span", "m-arrow m-right"));
      } else {
        onlyInGame(press);
        if (o.v) row.append(el("span", "m-value", o.v));
        if (o.cog) row.append(cog(o));
      }
    }
    return row;
  }

  function count() {
    list.querySelectorAll(".m-fold > .m-value").forEach(v => { v.textContent = v.counts.filter(o => o.on).length + "/" + v.counts.length; });
  }

  function add(to, o) {
    to.append(line(o));
    if (o.cog && isOpen(o)) {
      const inside = el("div", "m-inside");
      o.cog.forEach(i => add(inside, i));
      if (o.reset) {
        const reset = el("button", "m-reset", "Reset");
        reset.onclick = () => { o.cog = copy(o.first); draw(); };
        inside.append(reset);
      }
      to.append(inside);
    }
    if (o.sub && o.on) o.sub.forEach(i => add(to, i));
  }

  const names = rows => (rows || []).map(o => o.n + " " + names(o.cog) + names(o.sub)).join(" ");
  const matches = text => { const all = text.toLowerCase(); return query.toLowerCase().trim().split(/\s+/).every(w => all.includes(w)); };

  function look() {
    found.clear();
    if (query) PAGES.forEach(p => p.groups.forEach(g => g.items.forEach(o => {
      const own = `${o.n} ${p.n}, ${g.n || ""}`;
      if (o.cog && !matches(own) && matches(own + " " + names(o.cog))) found.add(o);
    })));
  }

  function draw() {
    hush();
    const at = list.scrollTop;
    list.replaceChildren();
    for (const p of query ? PAGES : [page]) {
      if (p.n === "Golem" && !query) list.append(golem);
      for (const g of p.groups) {
        const items = query ? g.items.filter(o => matches(`${o.n} ${o.find || ""} ${p.n}, ${g.n || ""} ${names(o.cog)}`)) : g.items;
        if (!items.length) continue;
        if (g.n || query) {
          const head = el("div", "m-head", query ? p.n + (g.n ? ", " + g.n : "") : g.n);
          if (g.h) head.append(help(g.h));
          list.append(head);
        }
        items.forEach(o => add(list, o));
      }
    }
    if (!list.children.length) list.append(el("div", "m-head", "Nothing found"));
    count();
    list.scrollTop = at;
    [...side.children].forEach((b, i) => b.setAttribute("aria-pressed", !query && PAGES[i] === page));
  }

  const keep = rows => rows.forEach(o => { if (o.cog) { keep(o.cog); if (o.reset) o.first = copy(o.cog); } if (o.sub) keep(o.sub); });
  PAGES.forEach(p => p.groups.forEach(g => keep(g.items)));
  PAGES.forEach(p => {
    const b = el("button", "", p.n);
    b.onclick = () => { page = p; query = search.value = ""; open.clear(); found.clear(); list.scrollTop = 0; draw(); };
    side.append(b);
  });
  const golem = box.querySelector(".m-golem");
  golem.remove();
  golem.hidden = false;
  search.oninput = () => { query = search.value.trim(); list.scrollTop = 0; look(); draw(); };
  box.querySelectorAll(".m-game").forEach(onlyInGame);
  list.addEventListener("scroll", hush, { passive: true });
  draw();
})();
