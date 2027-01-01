// Runs src/content.js against a minimal fake DOM and chrome API. Usage: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source = readFileSync(new URL("../src/content.js", import.meta.url), "utf8");
const MARQUEE_CSS2 =
  "https://fonts.googleapis.com/css2?family=Roboto:wght@300;400;500;700&family=YouTube+Marquee:opsz,wdth,wght@9..72,25..125,300..800&display=swap";

function fakeElement(attrs = {}) {
  return {
    nodeType: 1,
    disabled: false,
    attrs,
    getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; },
    setAttribute(k, v) { this.attrs[k] = String(v); },
    removeAttribute(k) { delete this.attrs[k]; },
    hasAttribute(k) { return k in this.attrs; },
    matches(sel) {
      return sel.includes("fonts.googleapis.com") && String(this.attrs.href ?? "").includes("fonts.googleapis.com");
    },
    querySelectorAll: () => [],
    get href() { return this.attrs.href; },
  };
}

/** Loads the script with the given saved setting; returns links, root and a function to change the setting. */
async function load(hrefs, saved = {}) {
  const links = hrefs.map((href) => fakeElement({ href }));
  const root = fakeElement();
  root.matches = () => false;
  root.querySelectorAll = (sel) =>
    sel.startsWith("[") ? links.filter((l) => l.hasAttribute(sel.slice(1, -1))) : links.filter((l) => l.matches(sel));

  const styles = [];
  root.append = (el) => styles.push(el);

  const requests = [];
  let onChanged;
  const context = {
    URL,
    Node: { ELEMENT_NODE: 1 },
    location: { href: "https://www.youtube.com/" },
    document: {
      documentElement: root,
      createElement: () => ({ textContent: "", remove() { styles.splice(styles.indexOf(this), 1); } }),
    },
    fetch: async (url, options) => (requests.push(options), { ok: true, text: async () => "@font-face { font-family: 'YouTube Sans'; }" }),
    console,
    MutationObserver: class { observe() {} },
    chrome: {
      storage: {
        sync: { get: async (defaults) => ({ ...defaults, ...saved }) },
        onChanged: { addListener: (fn) => (onChanged = fn) },
      },
    },
  };
  vm.runInNewContext(source, context);
  await new Promise((r) => setImmediate(r));
  const choose = async (font) => {
    onChanged({ font: { newValue: font } }, "sync");
    await new Promise((r) => setImmediate(r));
  };
  return { links, root, styles, requests, choose };
}

test("removes Marquee from a css2 request and keeps Roboto", async () => {
  const { links: [l], root } = await load([MARQUEE_CSS2]);
  const url = new URL(l.href);
  assert.deepEqual(url.searchParams.getAll("family"), ["Roboto:wght@300;400;500;700"]);
  assert.equal(url.searchParams.get("display"), "swap");
  assert.equal(root.getAttribute("data-change-youtube-font"), "sans");
});

test("disables a link that only loads Marquee", async () => {
  const { links: [l] } = await load(["https://fonts.googleapis.com/css2?family=YouTube+Marquee:wght@600"]);
  assert.equal(l.disabled, true);
});

test("handles the legacy pipe-separated css API", async () => {
  const { links: [l] } = await load(["https://fonts.googleapis.com/css?family=Roboto:400|YouTube+Marquee:600"]);
  assert.equal(new URL(l.href).searchParams.get("family"), "Roboto:400");
});

test("leaves unrelated font links alone", async () => {
  const href = "https://fonts.googleapis.com/css?family=Roboto+Mono:400";
  const { links: [l] } = await load([href]);
  assert.equal(l.href, href);
  assert.equal(l.disabled, false);
});

test("Marquee leaves the page unchanged and downloads nothing", async () => {
  const { links: [l], root, styles, requests } = await load([MARQUEE_CSS2], { font: "marquee" });
  assert.equal(l.href, MARQUEE_CSS2);
  assert.equal(root.hasAttribute("data-change-youtube-font"), false);
  assert.equal(styles.length + requests.length, 0);
});

test("Roboto removes Marquee and downloads nothing", async () => {
  const { links: [l], styles, requests } = await load([MARQUEE_CSS2], { font: "roboto" });
  assert.ok(!l.href.includes("Marquee"));
  assert.equal(styles.length + requests.length, 0);
});

test("YouTube Sans is requested without cookies or referrer and aliased", async () => {
  const { styles, requests } = await load([MARQUEE_CSS2]);
  assert.equal(requests[0].credentials, "omit");
  assert.equal(requests[0].referrerPolicy, "no-referrer");
  assert.match(styles[0].textContent, /"YouTube Marquee"/);
});

test("the old off setting becomes Marquee", async () => {
  const { links: [l] } = await load([MARQUEE_CSS2], { enabled: false });
  assert.equal(l.href, MARQUEE_CSS2);
});

test("switching between fonts updates the page live", async () => {
  const marqueeOnly = "https://fonts.googleapis.com/css2?family=YouTube+Marquee:wght@600";
  const { links: [a, b], styles, choose } = await load([MARQUEE_CSS2, marqueeOnly]);

  await choose("marquee");
  assert.equal(a.href, MARQUEE_CSS2);
  assert.equal(b.disabled, false);
  assert.equal(styles.length, 0);

  await choose("roboto");
  assert.equal(b.disabled, true);
  assert.equal(styles.length, 0);

  await choose("sans");
  assert.equal(styles.length, 1);
});
