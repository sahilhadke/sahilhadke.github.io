const EXPIRES = new Date("2027-01-02T23:59:00+05:30"); // the link stops working after this
const BOOKS = [
  ["The Three-Body Problem", "Liu Cixin", "9780765382030"],
  ["Project Hail Mary", "Andy Weir", "9780593135204"],
  ["Sapiens", "Yuval Noah Harari", "9780099590088"],
  ["Before the Coffee Gets Cold", "Toshikazu Kawaguchi", "9781529029581"],
  ["The Dark Forest", "Liu Cixin", "9780765377081"],
  ["The Exorcist", "William Peter Blatty", "9780552166775"],
];
const $ = (id) => document.getElementById(id);
const form = $("gift");
const expired = () => Date.now() > EXPIRES.getTime();

function close() {
  form.remove();
  $("lede").textContent = "";
  $("until").textContent = "";
  $("notice").textContent = "This link has expired.";
  $("notice").hidden = false;
}

function start() {
  for (const [title, author, isbn] of BOOKS) {
    const label = document.createElement("label");
    label.className = "book";
    label.innerHTML = `<input type="radio" name="Book" required><span class="cover"><img alt="" src="https://covers.openlibrary.org/b/isbn/${isbn}-L.jpg"></span><span class="tick">✓</span><span class="t"></span><span class="a"></span>`;
    label.querySelector("input").value = `${title} by ${author}`;
    label.querySelector(".t").textContent = title;
    label.querySelector(".a").textContent = author;
    $("books").append(label);
  }
  $("until").textContent = "This link works until 2 January 2027, 11:59 pm IST.";
  form.hidden = false;
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (expired()) return close();
    const text = [...new FormData(form)].map(([k, v]) => `${k}: ${v.trim()}`).join("\n");
    try {
      await navigator.clipboard.writeText(text);
      $("out").textContent = `Copied. Now paste it into our Instagram chat.\n\n${text}`;
    } catch {
      $("out").textContent = `Press and hold to copy this, then paste it into our chat:\n\n${text}`;
    }
  });
}

expired() ? close() : start();
