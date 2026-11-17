// Bookshelf: a static view of a Google Sheet. Read-only, no backend.
const SHEET_ID = "1HR5AaGP_OUbukjdr03ClVkCDS9e0rWC_HNU5uj964R0";
const SHEET_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&sheet=books`;
const NO_DATE = "FWFR"; // "Forgot When I Finished Reading"
const NO_DATE_LONG = "Forgot when I finished reading";

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};

function parseCSV(text) {
  const rows = [];
  let row = [], field = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else quoted = false; }
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n") { row.push(field); rows.push(row); row = []; field = ""; }
    else if (c !== "\r") field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const [head, ...body] = rows;
  return body.filter((r) => r.some((v) => v.trim())).map((r) =>
    Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] || "").trim()])));
}

async function load() {
  const res = await fetch(SHEET_URL);
  if (!res.ok) throw new Error("sheet unavailable");
  const rows = parseCSV(await res.text());
  if (!rows.length || !("title" in rows[0])) throw new Error("unexpected sheet format");
  return rows;
}

const ratingOf = (b) => parseFloat(b.rating) || 0;
const yearOf = (b) => (b.finished_on ? b.finished_on.slice(0, 4) : NO_DATE);
const stars = (n) => "★".repeat(Math.floor(n)) + (n - Math.floor(n) >= 0.5 ? "½" : "");

function embedUrl(url) {
  const m = url.match(/(?:youtu\.be\/|youtube\.com\/(?:shorts\/|watch\?v=|embed\/))([\w-]{11})/);
  return m ? { src: `https://www.youtube.com/embed/${m[1]}`, short: /\/shorts\//.test(url) } : null;
}

// Typographic cover with a colour derived from the title, used when no cover image exists.
function generated(b) {
  let h = 0;
  for (const c of b.title) h = (h * 31 + c.charCodeAt(0)) % 360;
  const d = el("div", "gen");
  d.style.background = `linear-gradient(155deg, hsl(${h} 42% 34%), hsl(${(h + 40) % 360} 46% 16%))`;
  d.append(el("b", "", b.title.split(":")[0]), el("i", "", b.author));
  return d;
}

function coverEl(b, size) {
  const box = el("div", "cover");
  const src = b.cover_url || (b.isbn ? `https://covers.openlibrary.org/b/isbn/${b.isbn}-${size}.jpg?default=false` : "");
  if (!src) { box.append(generated(b)); return box; }
  const img = document.createElement("img");
  img.alt = ""; img.loading = "lazy"; img.decoding = "async"; img.src = src;
  img.onerror = () => img.replaceWith(generated(b));
  box.append(img);
  return box;
}

/* ---------- Detail dialog ---------- */
const dlg = $("dlg");
function openDetail(b) {
  $("d-cover").replaceChildren(coverEl(b, "L"));
  $("d-when").textContent = b.finished_on ? `Finished ${yearOf(b)}` : `${NO_DATE} · ${NO_DATE_LONG}`;
  $("d-title").textContent = b.title;
  $("d-author").textContent = b.author;
  $("d-stars").textContent = stars(ratingOf(b));
  const t = $("d-thoughts");
  t.textContent = b.thoughts || "No thoughts recorded.";
  t.classList.toggle("empty", !b.thoughts);
  const vbox = $("d-video"), v = b.youtube_url && embedUrl(b.youtube_url);
  vbox.replaceChildren();
  vbox.hidden = !v;
  if (v) {
    vbox.className = "video" + (v.short ? " short" : "");
    const f = document.createElement("iframe");
    f.src = v.src; f.title = `Review of ${b.title}`; f.allowFullscreen = true;
    vbox.append(f);
  }
  dlg.showModal();
}
const closeDetail = () => dlg.close();
$("d-close").addEventListener("click", closeDetail);
dlg.addEventListener("click", (e) => { if (e.target === dlg) closeDetail(); }); // backdrop click
dlg.addEventListener("close", () => $("d-video").replaceChildren());

/* ---------- Views ---------- */
function card(b, i) {
  const c = el("button", "card");
  c.type = "button";
  c.style.setProperty("--i", Math.min(i, 24));
  c.append(coverEl(b, "M"), el("span", "t", b.title), el("span", "a", b.author),
    el("span", "r", stars(ratingOf(b))));
  c.addEventListener("click", () => openDetail(b));
  return c;
}

function section(title, note) {
  const head = el("div", "group-head");
  head.append(el("h2", "", title), el("span", "", note));
  return head;
}

function renderFavourites(tops) {
  const g = el("section", "group");
  g.append(section("All-time favourites", "Top three"));
  const row = el("div", "favs");
  tops.forEach((b, i) => {
    const c = el("button", "fav");
    c.type = "button";
    c.style.setProperty("--i", i * 3);
    const info = el("span", "fav-info");
    info.append(el("span", "rank", String(i + 1).padStart(2, "0")), el("span", "t", b.title), el("span", "a", b.author));
    c.append(coverEl(b, "L"), info);
    c.addEventListener("click", () => openDetail(b));
    row.append(c);
  });
  g.append(row);
  return g;
}

function renderShelf(items) {
  const groups = new Map();
  for (const b of items) {
    const k = yearOf(b);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(b);
  }
  const frag = document.createDocumentFragment();
  for (const [k, list] of groups) {
    const g = el("section", "group");
    g.append(section(k, k === NO_DATE ? `${NO_DATE_LONG} · ${list.length}` : `${list.length} ${list.length === 1 ? "book" : "books"}`));
    const grid = el("div", "grid");
    list.forEach((b, i) => grid.append(card(b, i)));
    g.append(grid);
    frag.append(g);
  }
  return frag;
}

function renderEarlier() {
  const g = el("section", "group earlier");
  g.append(section("2018 & before", "The blurry years"));
  g.append(el("p", "earlier-note",
    "I don't remember which books I read back then, but I've been reading for a long while. :)"));
  return g;
}

function renderList(items) {
  const ul = el("ul", "rows");
  for (const b of items) {
    const li = el("li");
    const btn = el("button", "lrow");
    btn.type = "button";
    const mid = el("span", "lmid");
    mid.append(el("span", "t", b.title), el("span", "a", b.author));
    btn.append(coverEl(b, "S"), mid, el("span", "ly", yearOf(b)), el("span", "r", stars(ratingOf(b))));
    btn.addEventListener("click", () => openDetail(b));
    li.append(btn);
    ul.append(li);
  }
  return ul;
}

/* ---------- State, filters, controls ---------- */
const state = { all: [], q: "", year: "", min: 0, sort: "newest", view: "shelf" };
let firstRender = true;

const byDate = (a, b) =>
  (a.finished_on ? 0 : 1) - (b.finished_on ? 0 : 1) ||
  (a.finished_on && b.finished_on ? b.finished_on.localeCompare(a.finished_on) : a._i - b._i);

const sorters = {
  newest: byDate,
  oldest: (a, b) => (a.finished_on ? 0 : 1) - (b.finished_on ? 0 : 1) ||
    (a.finished_on && b.finished_on ? a.finished_on.localeCompare(b.finished_on) : a._i - b._i),
  rating: (a, b) => ratingOf(b) - ratingOf(a) || byDate(a, b),
  title: (a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: "base" }),
};

function matches(b) {
  if (state.year && yearOf(b) !== state.year) return false;
  if (ratingOf(b) < state.min) return false;
  if (state.q) {
    const hay = `${b.title} ${b.author} ${b.thoughts}`.toLowerCase();
    return state.q.toLowerCase().split(/\s+/).every((w) => hay.includes(w));
  }
  return true;
}

function render() {
  const shelf = $("shelf");
  const filtering = Boolean(state.q || state.year || state.min);
  const items = state.all.filter(matches);
  if (state.view === "list") items.sort(sorters[state.sort]);

  $("result").textContent = filtering ? `${items.length} of ${state.all.length} books` : `${state.all.length} books`;
  $("f-sort").hidden = state.view !== "list";
  $("clear").hidden = !filtering;
  shelf.classList.toggle("still", !firstRender);
  firstRender = false;
  shelf.replaceChildren();

  if (!items.length) { $("msg").textContent = "No books match that."; $("msg").hidden = false; return; }
  $("msg").hidden = true;

  if (state.view === "list") { shelf.append(renderList(items)); return; }
  const tops = state.all
    .filter((b) => ["1", "2", "3"].includes(b.top_rank))
    .sort((a, b) => a.top_rank - b.top_rank);
  if (!filtering && tops.length) shelf.append(renderFavourites(tops));
  shelf.append(renderShelf(items));
  if (!filtering) shelf.append(renderEarlier());
}

function setupControls() {
  const years = [...new Set(state.all.map(yearOf))].sort((a, b) => (a === NO_DATE) - (b === NO_DATE) || b.localeCompare(a));
  const ySel = $("f-year");
  for (const y of years) ySel.append(new Option(y, y));

  let timer;
  $("q").addEventListener("input", (e) => {
    clearTimeout(timer);
    timer = setTimeout(() => { state.q = e.target.value.trim(); render(); }, 120);
  });
  ySel.addEventListener("change", (e) => { state.year = e.target.value; render(); });
  $("f-rating").addEventListener("change", (e) => { state.min = parseFloat(e.target.value) || 0; render(); });
  $("f-sort").addEventListener("change", (e) => { state.sort = e.target.value; render(); });
  $("clear").addEventListener("click", () => {
    state.q = ""; state.year = ""; state.min = 0;
    $("q").value = ""; ySel.value = ""; $("f-rating").value = "0";
    render();
  });
  document.querySelectorAll("[data-view]").forEach((b) =>
    b.addEventListener("click", () => {
      state.view = b.dataset.view;
      document.querySelectorAll("[data-view]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      render();
    }));
  $("bar").hidden = false;
}

function renderStats(books) {
  const rated = books.map(ratingOf).filter((n) => n > 0);
  $("s-count").textContent = books.length;
  $("s-avg").textContent = rated.length ? (rated.reduce((a, n) => a + n, 0) / rated.length).toFixed(1) : "–";
  $("s-five").textContent = rated.filter((n) => n === 5).length;
  $("stats").hidden = false;
}

(async () => {
  try {
    state.all = (await load())
      .filter((b) => b.title && !/^true$/i.test(b.hidden))
      .map((b, i) => ({ ...b, _i: i }))
      .sort(byDate);
    renderStats(state.all);
    setupControls();
    render();
  } catch (_) {
    const m = $("msg");
    m.textContent = "The shelf is taking a moment. Please try again shortly.";
    m.hidden = false;
  }
})();
