// Giveaway claim form. The winner and the books are set in config.js.
// Submissions go to the Apps Script web app in Code.gs.
const ENDPOINT = "https://script.google.com/macros/s/AKfycbz4RAPCDvUwwR1hFBRNP2RnmUnMFuFmJp0w5rwVnGSrwAhbbnxp7vTp4JfE7oPhpf15/exec";

const KEY = new URLSearchParams(location.hash.slice(1)).get("k"); // secret part of the link
const PRACTICE = KEY === "test"; // #k=test: try the whole page, nothing is sent
const FULL_TEST = /^test-/.test(KEY || ""); // test link printed by setup() in Code.gs: saved in the "Test claims" tab

const STATES = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh", "Goa", "Gujarat", "Haryana",
  "Himachal Pradesh", "Jharkhand", "Karnataka", "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur",
  "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana",
  "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal", "Andaman and Nicobar Islands", "Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Jammu and Kashmir", "Ladakh", "Lakshadweep", "Puducherry",
];

const $ = (id) => document.getElementById(id);
const form = $("claim");
const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};

/* ---------- Books ---------- */
// Typographic cover with a colour derived from the title, used when no cover image exists.
function generated(b) {
  let h = 0;
  for (const c of b.title) h = (h * 31 + c.charCodeAt(0)) % 360;
  const d = el("span", "gen");
  d.style.background = `linear-gradient(155deg, hsl(${h} 42% 34%), hsl(${(h + 40) % 360} 46% 16%))`;
  d.append(el("b", "", b.title.split(":")[0]), el("i", "", b.author));
  return d;
}

function coverEl(b) {
  const box = el("span", "cover");
  const src = b.cover || (b.isbn ? `https://covers.openlibrary.org/b/isbn/${b.isbn}-L.jpg?default=false` : "");
  if (!src) { box.append(generated(b)); return box; }
  const img = document.createElement("img");
  img.alt = ""; img.decoding = "async"; img.src = src;
  img.onerror = () => img.replaceWith(generated(b));
  box.append(img);
  return box;
}

const { books } = GIVEAWAY;
const shortTitle = (t) => t.split(":")[0];

function renderBooks() {
  $("books").replaceChildren(...books.map((b) => {
    const label = el("label", "book");
    const input = el("input");
    input.type = "radio"; input.name = "book"; input.value = b.title;
    input.addEventListener("change", () => {
      $("picked").textContent = `${shortTitle(b.title)}. Good choice.`;
      $("e-book").textContent = "";
    });
    label.append(input, coverEl(b), el("span", "tick", "✓"),
      el("span", "t", shortTitle(b.title)), el("span", "a", b.author));
    return label;
  }));
}

/* ---------- Validation ---------- */
const digits = (v) => v.replace(/\D/g, "");
const mobileOf = (v) => {
  const d = digits(v);
  return d.length === 12 && d.startsWith("91") ? d.slice(2) : d.length === 11 && d.startsWith("0") ? d.slice(1) : d;
};

function readForm() {
  const d = Object.fromEntries(new FormData(form));
  for (const k in d) d[k] = d[k].trim();
  d.book = d.book || "";
  d.mobile = mobileOf(d.mobile);
  d.pin = d.pin.replace(/\s/g, "");
  return d;
}

const RULES = {
  book: (d) => d.book ? "" : "Pick a book first.",
  name: (d) => d.name.length > 1 ? "" : "Your name, so the courier can find you.",
  mobile: (d) => /^[6-9]\d{9}$/.test(d.mobile) ? "" : "Enter a 10-digit Indian mobile number.",
  email: (d) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email) ? "" : "That email doesn't look right.",
  address1: (d) => d.address1 ? "" : "Where exactly should it go?",
  area: (d) => d.area ? "" : "Add your area or locality.",
  city: (d) => d.city ? "" : "Add your city.",
  state: (d) => d.state ? "" : "Choose your state.",
  pin: (d) => /^[1-9]\d{5}$/.test(d.pin) ? "" : "A PIN code has 6 digits.",
  consent: (d) => d.consent ? "" : "Tick this so I can use your address.",
};

function show(name, message) {
  $(`e-${name}`).textContent = message;
  form.querySelectorAll(`[name="${name}"]`).forEach((i) => i.setAttribute("aria-invalid", String(!!message)));
}

function validate(d) {
  let first = null;
  for (const [name, rule] of Object.entries(RULES)) {
    const message = rule(d);
    show(name, message);
    if (message && !first) first = form.querySelector(`[name="${name}"]`);
  }
  if (first) first.focus();
  return !first;
}

// Clear a field's error once the person fixes it.
form.addEventListener("input", (e) => {
  const name = e.target.name;
  if (RULES[name] && e.target.getAttribute("aria-invalid") === "true") show(name, RULES[name](readForm()));
});

/* ---------- Submit ---------- */
const ERRORS = {
  already_claimed: "A claim has already been recorded. Message me if something needs changing.",
  bad_link: "This link isn't quite right. Open the exact link I sent you.",
};

async function send(data) {
  if (PRACTICE) return new Promise((done) => setTimeout(done, 900));
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" }, // avoids a CORS preflight
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(30000),
  });
  const out = await res.json();
  if (!out.ok) throw new Error(out.error);
}

function succeed(data) {
  const book = books.find((b) => b.title === data.book) || { title: data.book, author: "" };
  $("done-cover").replaceChildren(coverEl(book));
  $("done-text").textContent =
    `${shortTitle(data.book)} will be on its way to ${data.city}. Happy reading, ${data.name.split(" ")[0]}.`;
  if (PRACTICE) $("done-text").textContent += " (Practice only: nothing was sent.)";
  if (FULL_TEST) $("done-text").textContent += " (Test: saved in the Test claims tab.)";
  form.reset();
  form.hidden = true;
  $("notice").hidden = true;
  $("done").hidden = false;
  $("done").scrollIntoView({ block: "center" });
  $("done").focus({ preventScroll: true });
  burst(220);
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const data = readForm();
  $("status").textContent = "";
  if (!validate(data)) return;
  const button = $("submit");
  button.disabled = true;
  button.textContent = "Sending…";
  try {
    await send({ ...data, key: KEY });
    succeed(data);
  } catch (err) {
    console.error(err);
    $("status").textContent = ERRORS[err.message] ||
      "I couldn't confirm that went through. Please try again, or message me.";
    button.disabled = false;
    button.textContent = "Claim my book";
  }
});

/* ---------- Confetti ---------- */
const canvas = $("confetti");
const ctx = canvas.getContext("2d");
const COLORS = ["#e9c46a", "#fff0c2", "#c99a3b", "#f3f1ec", "#8c9bff"];
let bits = [], running = false;

function burst(count) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  canvas.width = innerWidth; canvas.height = innerHeight;
  for (let i = 0; i < count; i++) {
    const left = i % 2 === 0;
    bits.push({
      x: left ? 0 : canvas.width, y: canvas.height * 0.55,
      vx: (left ? 1 : -1) * (2 + Math.random() * 9) * Math.min(1, canvas.width / 900 + 0.3),
      vy: -6 - Math.random() * 11,
      w: 5 + Math.random() * 6, h: 3 + Math.random() * 4,
      a: Math.random() * 6.28, va: (Math.random() - 0.5) * 0.3,
      color: COLORS[i % COLORS.length],
    });
  }
  if (!running) { running = true; requestAnimationFrame(frame); }
}

function frame() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  for (const p of bits) {
    p.vy += 0.24; p.vx *= 0.985; p.vy *= 0.99;
    p.x += p.vx; p.y += p.vy; p.a += p.va;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.a);
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.a * 2)) + 1);
    ctx.restore();
  }
  bits = bits.filter((p) => p.y < canvas.height + 20);
  if (bits.length) requestAnimationFrame(frame);
  else running = false;
}

/* ---------- Start ---------- */
$("winner").textContent = GIVEAWAY.winner;
$("ticket-name").textContent = GIVEAWAY.winner;
for (const s of STATES) form.elements.state.append(new Option(s, s));
if (!KEY) {
  $("notice").textContent = "This link is missing its secret code. Open the exact link I sent you to claim.";
  $("notice").hidden = false;
  $("submit").disabled = true;
}
if (PRACTICE || FULL_TEST) {
  $("notice").textContent = PRACTICE
    ? "Practice mode. Fill in anything and claim: nothing is sent or saved."
    : "Test mode. This claim goes to the Test claims tab and doesn't use up the real one.";
  $("notice").hidden = false;
}
renderBooks();
setTimeout(() => burst(160), 500);
