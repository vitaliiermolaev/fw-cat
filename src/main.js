// FW Cat: the latest open issues and pull requests in busy-app/busybar-firmware.

const APP_ID = "io.github.vitaliiermolaev.fw_cat";
const DRAW = "http://localhost/api/display/draw";
const FEED =
  "https://api.github.com/repos/busy-app/busybar-firmware/issues" +
  "?state=open&sort=created&direction=desc&per_page=5";
const REFRESH_MS = 10 * 60 * 1000;
const RETRY_MS = 60 * 1000;
const INTRO_MS = 3000;
const SCROLL_PX_PER_MIN = 1500;
const CHAR_PX = 4;

const GREEN = "#3FB950FF";
const PURPLE = "#A371F7FF";
const WHITE = "#FFFFFFFF";
const GRAY = "#9AA0A6FF";

const HEAD = "! XPM2\n28 16 8 1\na c none\nb c #2B2525\nc c #504646\nd c #C66144\ne c #D69A7C\nf c #FCC9A7\ng c #FDD6BB\nh c #FFFFFF\naaaaabbaaaaaaaaaaaaaabbaaaaa\naaaaabcccbbccccccbbcccbaaaaa\naaaaabccccccccccccccccbaaaaa\naaaaaaccccccccccccccccaaaaaa\naaaaabccccccccccccccccbaaaaa\naaaaabccccccccccccccccbaaaaa\naaaabccccbbbccccbbbccccbaaaa\naaaabcceeffffffffffeeccbaaaa\naaaabcbfghgffffffghgfbcbaaaa\naaaabcbfhhdffffffdhhfbcbaaaa\naabbbbbfhddffffffddhfbbbbbaa\nbbaaabbfhdeffffffedhfbbaaabb\nabbaaabfffffdffdfffffbaaabba\nbaaaaabbefffeddefffebbaaaaab\naabbaaaabbbbbbbbbbbbaaaaaaaa\nababcbaaaabccccccbaaaaaaaaaa";

let items = [];
let next = 0;
let status = "Loading...";
let screenTimer = null;
let refreshTimer = null;
let running = true;

function draw(elements) {
  return fetch(DRAW, {
    method: "POST",
    body: JSON.stringify({ application_name: APP_ID, elements: elements }),
  });
}

function remove(ids) {
  return fetch(DRAW, {
    method: "DELETE",
    body: JSON.stringify({ application_name: APP_ID, element_ids: ids }),
  });
}

function text(id, x, y, value, font, color, extra) {
  const element = { id: id, type: "text", x: x, y: y, text: value, font: font, color: color };
  for (const key in extra || {}) element[key] = extra[key];
  return element;
}

// Fonts on the bar are bitmap ASCII without a backtick: drop anything else.
function ascii(value) {
  const clean = String(value)
    .replace(/`/g, "'")
    .replace(/[^\x20-\x7E]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return clean.length > 0 ? clean.slice(0, 160) : "(no title)";
}

function showBack() {
  return draw([
    { id: "cat", type: "animation", path: "animations/octo.anim", loop: true, x: 4, y: 20, display: "back" },
    text("b1", 56, 26, "BUSY FW", "bold", WHITE, { display: "back" }),
    text("b2", 56, 40, "issues & PRs", "small", WHITE, { display: "back" }),
  ]);
}

function showIntro() {
  return draw([
    { id: "head", type: "xpmbitmap", x: 0, y: 0, data: HEAD },
    text("l1", 31, 1, "BUSY FW", "small", WHITE),
    text("l2", 31, 9, "issues+PRs", "tiny", GRAY),
  ]);
}

function showStatus() {
  return draw([
    text("l1", 31, 1, "BUSY FW", "small", WHITE),
    text("l2", 31, 9, status, "tiny", GRAY, { width: 41, scroll_rate: SCROLL_PX_PER_MIN }),
  ]);
}

function showItem(item, position) {
  const label = item.pr ? "#" + item.number + " PR" : "#" + item.number + " issue";
  return draw([
    text("l1", 0, 1, label, "small", item.pr ? PURPLE : GREEN),
    text("n", 71, 1, position + "/" + items.length, "tiny", GRAY, { align: "top_right" }),
    text("l2", 0, 9, item.title, "small", WHITE, {
      width: 72,
      scroll_rate: SCROLL_PX_PER_MIN,
      scroll_start_delay: 1200,
      scroll_repeat_delay: 1500,
    }),
  ]);
}

// Long enough to read the title once: the start delay, the scroll and a short pause.
function readingTime(title) {
  const overflow = Math.max(0, title.length * CHAR_PX - 72);
  const ms = 1200 + (overflow / SCROLL_PX_PER_MIN) * 60000 + 1500;
  return Math.min(20000, Math.max(4000, ms));
}

function schedule(fn, ms) {
  if (screenTimer !== null) clearTimeout(screenTimer);
  screenTimer = setTimeout(fn, ms);
}

async function cycle() {
  if (!running) return;
  if (items.length === 0) {
    await showStatus();
    schedule(cycle, 5000);
    return;
  }
  const position = (next % items.length) + 1;
  const item = items[next % items.length];
  next += 1;
  await showItem(item, position);
  schedule(cycle, readingTime(item.title));
}

async function refresh() {
  let wait = REFRESH_MS;
  try {
    const response = await fetch(FEED, {
      headers: { "User-Agent": "fw-cat-busy-bar", Accept: "application/vnd.github+json" },
    });
    if (response.status === 200) {
      const data = JSON.parse(await response.text());
      items = data.map((issue) => ({
        number: issue.number,
        title: ascii(issue.title),
        pr: issue.pull_request !== undefined,
      }));
      status = items.length > 0 ? "" : "No open issues";
    } else {
      status = "GitHub " + response.status;
      wait = RETRY_MS;
    }
  } catch (error) {
    console.log("refresh failed:", error);
    if (items.length === 0) status = "No connection";
    wait = RETRY_MS;
  }
  if (running) refreshTimer = setTimeout(refresh, wait);
}

function stop() {
  running = false;
  if (screenTimer !== null) clearTimeout(screenTimer);
  if (refreshTimer !== null) clearTimeout(refreshTimer);
  unbind();
}

function onInput(event) {
  if (event.action !== "short") return;
  if (event.key === "back") stop();
  if (event.key === "ok" && items.length > 0) cycle();
}

const unbind = listen("input", onInput);

async function main() {
  await showBack();
  await showIntro();
  const loading = refresh();
  await new Promise((resolve) => setTimeout(resolve, INTRO_MS));
  await loading;
  await remove(["head"]);
  cycle();
}

main();
