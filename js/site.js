/* Links that show up on the site. Fill one in and its button appears everywhere; leave it empty and it stays hidden.
   Until Modrinth or CurseForge is filled in, the download page says "Coming soon". */
const LINKS = {
  modrinth: "https://modrinth.com/mod/orinth",
  curseforge: "https://www.curseforge.com/minecraft/mc-mods/orinth",
  github: "",
  discord: ""
};

const G = window.GOLEM;
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];

$$("[data-link]").forEach(a => { const url = LINKS[a.dataset.link]; if (url) { a.href = url; a.hidden = false; } });
if (LINKS.modrinth || LINKS.curseforge) $$("[data-soon]").forEach(e => { e.hidden = true; });

/* ---------- drawing him, from the same pixels as in the mod ---------- */
const [PURPLE, LIGHT] = G.gems.amethyst;
const colour = ch => ch === "g" ? PURPLE : ch === "G" ? LIGHT : G.palette[ch];
const dye = ch => ch === "g" ? PURPLE : ch === "G" ? LIGHT : G.dyes[ch] || "#fff";
function art(ctx, rows, x, y, paint) {
  rows.forEach((row, r) => { for (let c = 0; c < row.length; c++) if (row[c] !== ".") { ctx.fillStyle = paint(row[c]); ctx.fillRect(x + c, y + r, 1, 1); } });
}
const BLINK = G.base.map((r, i) => i >= 8 && i <= 10 ? [...r].map((c, x) => x === 4 || x === 5 || x === 10 || x === 11 ? "2" : c).join("") : r);

/* small animations: data-golem="mining" */
$$("canvas[data-golem]").forEach(cv => {
  const a = G.anims[cv.dataset.golem], img = new Image(), ctx = cv.getContext("2d");
  cv.width = a.w; cv.height = a.h; cv.classList.add("px");
  let at = 0, seen = true;
  const draw = () => { const f = a.order[at % a.order.length]; ctx.clearRect(0, 0, a.w, a.h); ctx.drawImage(img, f % a.cols * a.w, Math.floor(f / a.cols) * a.h, a.w, a.h, 0, 0, a.w, a.h); };
  img.onload = () => { draw(); if (!still) setInterval(() => { if (seen && !document.hidden) { at++; draw(); } }, 50); };
  img.src = a.src;
  new IntersectionObserver(e => { seen = e[0].isIntersecting; }).observe(cv);
});

/* his head, next to the name */
$$("canvas[data-head]").forEach(cv => { cv.width = 16; cv.height = 16; cv.classList.add("px"); const ctx = cv.getContext("2d"); const draw = () => { ctx.clearRect(0, 0, 16, 16); art(ctx, G.base.slice(0, 16), 0, 0, colour); }; draw(); });

/* ---------- the wardrobe ---------- */
const stage = $("#stage");
if (stage) {
  const cv = $("canvas", stage), ctx = cv.getContext("2d"), W = 34, H = 36, X = 8, Y = 13;
  cv.width = W; cv.height = H; cv.classList.add("px");
  const byId = Object.fromEntries(G.items.map(i => [i.id, i])), worn = { HATS: "FLOWER_CROWN", BODY: null, HANDS: "LANTERN" };
  const keepsCrystals = ["GOGGLES", "FLOWER_CROWN"];
  let t = 0, happy = 0, pets = 0;
  const layers = (place, dy) => Object.values(worn).forEach(id => id && byId[id].layers.forEach(l => { if (l[0] === place) art(ctx, l[3], X + l[1], Y + l[2] + dy, dye); }));
  const heart = [".h.h.", "hhhhh", ".hhh.", "..h.."];
  const draw = () => {
    ctx.clearRect(0, 0, W, H);
    const hop = happy > 0 && !still ? (happy % 8 < 4 ? -1 : 0) : 0, shut = happy > 0 || t % 70 > 66;
    layers("back", hop);
    const body = shut ? BLINK : G.base, bald = worn.HATS && !keepsCrystals.includes(worn.HATS);
    art(ctx, bald ? body.map((r, i) => i < 4 ? "" : r) : body, X, Y + hop, colour);
    layers("arms", hop); layers("front", hop);
    if (happy > 0) for (let i = 0; i < 3; i++) art(ctx, heart, 3 + i * 11, 6 - (Math.floor((40 - happy) / 3) + i * 2) % 7, dye);
  };
  setInterval(() => { if (document.hidden) return; t++; if (happy > 0) happy--; draw(); }, 50);
  const text = $("#wearing"), names = { HATS: "#hats", BODY: "#body", HANDS: "#hands", RARE: "#rare" };
  const say = () => { const on = Object.values(worn).filter(Boolean).map(id => byId[id]); text.textContent = on.length ? "Wearing: " + on.map(i => `${i.name.toLowerCase()} (${i.hours} ${i.hours === 1 ? "hour" : "hours"})`).join(", ") : "Nothing on."; };
  stage.onclick = () => { happy = 40; pets++; stage.setAttribute("aria-label", `Pet the golem. Petted ${pets} times.`); };
  // One item on its own, as large as fits.
  const picture = (c, layers, size, paint) => {
    const cells = []; layers.forEach(l => l[3].forEach((row, r) => [...row].forEach((ch, x) => { if (ch !== ".") cells.push([l[1] + x, l[2] + r, ch]); })));
    const x0 = Math.min(...cells.map(p => p[0])), y0 = Math.min(...cells.map(p => p[1])), w = Math.max(...cells.map(p => p[0])) - x0 + 1, h = Math.max(...cells.map(p => p[1])) - y0 + 1, k = size / Math.max(w, h) >= 2 ? Math.floor(size / Math.max(w, h)) : size / Math.max(w, h);
    c.width = w; c.height = h; c.style.width = w * k + "px"; c.style.height = h * k + "px"; c.className = "px"; const q = c.getContext("2d"); cells.forEach(([x, y, ch]) => { q.fillStyle = paint(ch); q.fillRect(x - x0, y - y0, 1, 1); });
  };
  G.items.forEach(item => {
    const b = document.createElement("button"), c = document.createElement("canvas"); b.type = "button"; b.title = item.name; b.setAttribute("aria-label", item.name); b.setAttribute("aria-pressed", worn[item.slot] === item.id);
    picture(c, item.layers, 38, dye);
    b.append(c);
    b.onclick = () => { worn[item.slot] = worn[item.slot] === item.id ? null : item.id; $$("button:not(.locked)", $(names[item.slot])).forEach(o => o.setAttribute("aria-pressed", o.title === byId[worn[item.slot]]?.name)); say(); draw(); };
    $(names[item.slot]).append(b);
  });
  // Still locked: only a dark shape, like in the mod.
  G.locked.forEach(item => {
    const b = document.createElement("button"), c = document.createElement("canvas"), hint = `Unlocks after ${item.hours} hours.`;
    b.type = "button"; b.className = "locked"; b.title = hint; b.setAttribute("aria-label", "Locked. " + hint);
    picture(c, item.layers, 38, () => "#14161d"); b.append(c); b.insertAdjacentHTML("beforeend", "<span aria-hidden=\"true\">?</span>");
    b.onclick = () => { text.textContent = hint; };
    $(names[item.slot]).append(b);
  });
  say(); draw();
}

/* ---------- videos: play only in view, and can be paused ---------- */
$$(".shot video").forEach(v => {
  const box = v.closest(".shot"), b = document.createElement("button"); let user = still;
  b.type = "button"; b.className = "pause"; b.innerHTML = '<svg class="i-pause" viewBox="0 0 16 16"><path d="M3 2h4v12H3zM9 2h4v12H9z"/></svg><svg class="i-play" viewBox="0 0 16 16"><path d="M4 2l10 6-10 6z"/></svg>';
  const mark = () => { box.classList.toggle("paused", v.paused); b.setAttribute("aria-label", v.paused ? "Play video" : "Pause video"); };
  b.onclick = () => { user = !v.paused; v.paused ? v.play() : v.pause(); };
  v.onplay = v.onpause = mark; box.append(b); mark();
  new IntersectionObserver(e => { if (e[0].isIntersecting) { if (!user) v.play().catch(() => { }); } else v.pause(); }, { threshold: .25 }).observe(v);
});

/* ---------- pictures: click for the full size ---------- */
const box = $("dialog");
if (box) { $$(".zoom").forEach(z => { z.onclick = () => { const i = $("img", z); $("img", box).src = z.dataset.full || i.src; $("img", box).alt = i.alt; box.showModal(); }; }); box.onclick = e => { if (e.target.tagName !== "IMG") box.close(); }; }

/* ---------- the sky: stars, northern lights, mountains and snow, in big pixels ---------- */
$$("canvas[data-sky]").forEach(cv => {
  const ctx = cv.getContext("2d"), P = 5;
  const rnd = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  // Bottom edge, height, colours from the bottom up, speed. The furthest one first.
  const LIGHTS = [
    { y: .40, h: .36, c: ["#6f4fd0", "#5a3fb4", "#3f2f8c", "#2a2466"], v: .10, s: 3 },
    { y: .54, h: .40, c: ["#4fd8c0", "#2fa8a8", "#3a6fb0", "#4a3f9c"], v: .16, s: 11 },
    { y: .66, h: .42, c: ["#8affc0", "#4be39c", "#28b08e", "#2b6f9a"], v: .22, s: 23 }
  ];
  let W = 0, H = 0, back, front, t = 40, seen = true;
  const layer = () => { const c = document.createElement("canvas"); c.width = W; c.height = H; return c; };
  const ridge = (x, seed) => Math.sin(x / 37 + seed) * 9 + Math.sin(x / 15 + seed * 2.3) * 4 + Math.sin(x / 6 + seed * 5) * 1.5;
  const size = () => {
    W = Math.ceil(cv.clientWidth / P); H = Math.ceil(cv.clientHeight / P); if (!W || !H) return;
    cv.width = W; cv.height = H; back = layer(); front = layer();
    const b = back.getContext("2d"), f = front.getContext("2d");
    ["#071019", "#081522", "#0a1b2b", "#0d2334", "#112c3d"].forEach((c, i) => { b.fillStyle = c; b.fillRect(0, Math.floor(H * i * .17), W, H); });
    for (let i = 0; i < W * H / 150; i++) { b.fillStyle = rnd(i) > .85 ? "#eaf6f3" : "#4d6675"; b.fillRect(Math.floor(rnd(i + 900) * W), Math.floor(rnd(i + 1800) * H * .7), 1, 1); }
    for (let x = 0; x < W; x++) {
      const far = Math.round(H * .74 + ridge(x, 1.2)), near = Math.round(H * .84 + ridge(x * 1.3, 4) * .7), snow = Math.round(H - 11 + Math.sin(x / 21) * 1.2);
      f.fillStyle = "#17384a"; f.fillRect(x, far, 1, H); f.fillStyle = "#3f7282"; f.fillRect(x, far, 1, 2 + Math.floor(rnd(x) * 3));
      f.fillStyle = "#0c2431"; f.fillRect(x, near, 1, H); f.fillStyle = "#24505f"; f.fillRect(x, near, 1, 1 + Math.floor(rnd(x + 70) * 2));
      f.fillStyle = "#c9dfe8"; f.fillRect(x, snow, 1, H); f.fillStyle = "#eaf6f3"; f.fillRect(x, snow, 1, 2);
    }
    draw();
  };
  const draw = () => {
    ctx.globalAlpha = 1; ctx.drawImage(back, 0, 0);
    LIGHTS.forEach(l => {
      const T = t * l.v * .05;
      for (let x = 0; x < W; x += 2) {
        const u = x / 60 + l.s, wave = Math.sin(u + T) * .09 + Math.sin(u * 2.3 - T * 1.4) * .035;
        const ray = .55 + .45 * Math.sin(x / 7 + l.s + T * 5 + Math.sin(u * 3 + T) * 2), glow = Math.max(0, .5 + .5 * Math.sin(u * .9 - T * .8));
        const foot = (l.y + wave) * H, tall = l.h * H * (.45 + .55 * ray), n = 12, step = Math.ceil(tall / n);
        for (let k = 0; k < n; k++) {
          const a = Math.round(glow * (.35 + .65 * ray) * (1 - k / n) * 7) / 7 * .62;
          if (a <= 0) continue;
          ctx.globalAlpha = a; ctx.fillStyle = l.c[Math.min(3, Math.floor(k / 3))]; ctx.fillRect(x, Math.round(foot - (k + 1) * step), 2, step);
        }
      }
    });
    ctx.globalAlpha = 1; ctx.drawImage(front, 0, 0);
  };
  new ResizeObserver(size).observe(cv); size();
  new IntersectionObserver(e => { seen = e[0].isIntersecting; }).observe(cv);
  if (!still) setInterval(() => { if (seen && !document.hidden && W) { t++; draw(); } }, 90);
});

/* ---------- searching the features ---------- */
const find = $("#find");
if (find) {
  const page = $("#features"), groups = $$(".group", page);
  const words = e => e.textContent.toLowerCase().replace(/\u2019/g, "'");
  const search = () => {
    const q = find.value.toLowerCase().replace(/\u2019/g, "'").split(/\s+/).filter(Boolean);
    let any = false;
    groups.forEach(g => {
      const name = words($("h2", g));
      let inGroup = false;
      $$(".part", g).forEach(p => {
        const title = name + " " + words($("h3", p));
        let inPart = false;
        $$(".list > div", p).forEach(r => { const hit = q.every(w => (title + " " + words(r)).includes(w)); r.hidden = !hit; inPart = inPart || hit; });
        p.hidden = !inPart; inGroup = inGroup || inPart;
      });
      g.hidden = !inGroup; any = any || inGroup;
    });
    page.classList.toggle("searching", q.length > 0);
    $("#none").hidden = any;
  };
  find.addEventListener("input", search);
  $$(".jump a").forEach(a => a.addEventListener("click", () => { if (find.value) { find.value = ""; search(); } }));
  search();
}
