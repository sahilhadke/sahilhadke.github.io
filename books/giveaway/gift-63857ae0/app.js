const EXPIRES = new Date("2027-01-02T23:59:00+05:30"); // the link stops working after this
// Claims are saved and emailed by december-26/Code.gs. Without a key, the page only offers Copy.
const CLAIM_KEY = "df7e41012fb1403ea9d1bda18f3bc883";
const ENDPOINT = "https://script.google.com/macros/s/AKfycbz4RAPCDvUwwR1hFBRNP2RnmUnMFuFmJp0w5rwVnGSrwAhbbnxp7vTp4JfE7oPhpf15/exec";
const KEY = CLAIM_KEY || new URLSearchParams(location.hash.slice(1)).get("k");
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
  if (KEY) {
    $("lede").textContent = "Pick one book, add your address and tap Send.";
    $("privacy").textContent = "Saved in my private sheet, used only to post your book.";
    $("step3").textContent = "Send it";
    $("how").textContent = "It comes straight to me.";
    $("send").textContent = "Send my details";
  }
  form.hidden = false;
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (expired()) return close();
    const data = Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, v.trim()]));
    const text = Object.entries(data).filter(([k]) => k !== "Consent").map(([k, v]) => `${k}: ${v}`).join("\n");
    if (KEY) {
      $("send").disabled = true;
      $("out").textContent = "Sending…";
      try {
        const res = await fetch(ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({
            key: KEY, consent: "on", name: data.Name, mobile: data.Mobile.replace(/\D/g, "").slice(-10), email: data.Email,
            book: data.Book, address1: data.Address, area: data.Area, city: data.City, state: data.State, pin: data.PIN,
          }),
          signal: AbortSignal.timeout(30000),
        });
        const out = await res.json();
        if (!out.ok) throw new Error(out.error);
        form.remove();
        $("lede").textContent = "Got it. Your book will be on its way. Happy reading!";
        return;
      } catch (err) {
        console.error(err);
        $("send").disabled = false;
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      $("out").textContent = `${KEY ? "That didn't send. " : ""}Copied. Now paste it into our Instagram chat.\n\n${text}`;
    } catch {
      $("out").textContent = `${KEY ? "That didn't send. " : ""}Press and hold to copy this, then paste it into our chat:\n\n${text}`;
    }
  });
}

expired() ? close() : start();
