// africa-jobs landing page: tabs, copy buttons, live numbers and an in-browser search over the public index.
// The index (./data/jobs.json) is read once from the same origin; nothing is sent anywhere.

const COUNTRY_NAMES = { EG: "Egypt", MA: "Morocco", BF: "Burkina Faso", CI: "Côte d'Ivoire", GM: "Gambia", GH: "Ghana", GN: "Guinea", ML: "Mali", NE: "Niger", NG: "Nigeria", SN: "Senegal", SL: "Sierra Leone", CM: "Cameroon", CD: "DR Congo", CF: "Central African Republic", ET: "Ethiopia", KE: "Kenya", RW: "Rwanda", TZ: "Tanzania", UG: "Uganda", MW: "Malawi", ZA: "South Africa" };
const ROLE_LABELS = { "software-engineering": "Software engineering", data: "Data & analytics", "ai-ml": "AI & machine learning", devops: "DevOps, cloud & infrastructure", security: "Security", qa: "QA & testing", "it-support": "IT & support", "hardware-engineering": "Hardware, electrical & embedded", "technical-sales": "Technical sales & solutions", product: "Product management", design: "Design", "technical-writing": "Technical writing", research: "Research", "program-management": "Program & project management", operations: "Operations", "customer-support": "Customer support & service", sales: "Sales & business development", marketing: "Marketing & growth", finance: "Finance & accounting", "risk-compliance": "Risk, compliance & legal", legal: "Legal", hr: "HR, talent & people", logistics: "Logistics & supply chain", "relationship-management": "Banking & relationship management", administration: "Administrative & office", executive: "Executive", other: "Other" };
const LEVELS = ["intern", "junior", "mid", "senior", "staff", "lead", "manager", "head", "executive"];
const WINDOW_DAYS = 90; // same default as the server's search_jobs

const $ = (s, r = document) => r.querySelector(s);
const el = (tag, attrs = {}, ...children) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") n.className = v;
    else if (k === "text") n.textContent = v;
    else if (k === "href") { n.href = v; n.target = "_blank"; n.rel = "noopener"; }
    else n.setAttribute(k, v);
  }
  for (const c of children) if (c != null) n.append(c);
  return n;
};

/* ---------- tabs ---------- */
const tabs = [...document.querySelectorAll("#connect-tabs .tab")];
const panels = [...document.querySelectorAll("#connect-tabs .tab-panel")];
function selectTab(tab) {
  tabs.forEach((t) => {
    const on = t === tab;
    t.setAttribute("aria-selected", String(on));
    t.tabIndex = on ? 0 : -1;
    document.getElementById(t.getAttribute("aria-controls")).hidden = !on;
  });
  tab.focus({ preventScroll: true });
}
tabs.forEach((t, i) => {
  t.addEventListener("click", () => selectTab(t));
  t.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") selectTab(tabs[(i + 1) % tabs.length]);
    if (e.key === "ArrowLeft") selectTab(tabs[(i - 1 + tabs.length) % tabs.length]);
  });
});

/* ---------- copy buttons ---------- */
async function copyText(text, button) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = el("textarea", { class: "sr-copy" }); ta.value = text; document.body.append(ta); ta.select();
    document.execCommand("copy"); ta.remove();
  }
  const original = button.textContent;
  button.textContent = "Copied ✓";
  button.disabled = true;
  setTimeout(() => { button.textContent = original; button.disabled = false; }, 1600);
}
document.querySelectorAll("[data-copy]").forEach((b) => b.addEventListener("click", () => copyText(b.closest(".tab-panel, .split > div").querySelector("pre code").textContent.trim(), b)));
const cta = $("[data-copy-target]");
if (cta) cta.addEventListener("click", () => copyText($(cta.dataset.copyTarget).textContent.trim(), cta));

/* ---------- index ---------- */
let jobs = [];
let asOf = null;

function fmtDate(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  return isNaN(d) ? "" : d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}
const ageDays = (iso) => (iso && asOf ? Math.floor((new Date(asOf).getTime() - new Date(iso).getTime()) / 86_400_000) : null);
// what search_jobs shows by default: not a talent-pool entry, within the window
const visibleByDefault = (j) => !j.open_application && (ageDays(j.posted_at) ?? ageDays(j.first_seen) ?? 0) <= WINDOW_DAYS;
const place = (j) => [j.city, j.country && COUNTRY_NAMES[j.country]].filter(Boolean).join(", ") || (j.scope === "remote_worldwide" ? "Remote, worldwide" : "Location unspecified");
const label = (role) => ROLE_LABELS[role] ?? role;

async function loadIndex() {
  try {
    const res = await fetch("./data/jobs.json", { cache: "no-cache" });
    if (!res.ok) throw new Error(String(res.status));
    const data = await res.json();
    jobs = data.jobs ?? [];
    asOf = data.as_of ?? null;
    renderStats(data.stats ?? {});
    renderHero();
    initFilters();
    renderResults();
  } catch (e) {
    $("#result-count").textContent = "The live index could not be loaded here. The numbers on this page are from the last published snapshot.";
    $("#hero-results").innerHTML = "";
    $("#hero-results").append(el("p", { class: "muted", text: "See the latest postings on GitHub." }));
  }
}

function renderStats(stats) {
  const set = (k, v) => document.querySelectorAll(`[data-stat="${k}"]`).forEach((n) => { if (v != null) n.textContent = v; });
  const companiesWithPostings = new Set(jobs.map((j) => j.company_slug)).size;
  set("postings", stats.postings_total ?? jobs.length);
  set("employers", stats.companies_with_postings ?? companiesWithPostings);
  set("countries", Object.keys(stats.by_country ?? {}).length);
  set("tech", stats.postings_tech_roles ?? jobs.filter((j) => j.tech).length);
  set("listed", stats.companies_in_sources);
  set("boards", stats.boards_total);
  if (asOf) { const t = fmtDate(asOf); $("#as-of").textContent = t; $("#as-of-footer").textContent = t; }

  const bars = (container, entries, nameOf, teal) => {
    const max = entries[0]?.[1] || 1;
    container.append(...entries.slice(0, 12).map(([k, n]) => el("div", { class: `bar${teal ? " teal" : ""}`, role: "listitem" },
      el("span", { class: "label", text: nameOf(k) }), el("span", { class: "track" }, el("span", { class: "fill" })), el("span", { class: "n", text: String(n) }))));
    requestAnimationFrame(() => container.querySelectorAll(".fill").forEach((f, i) => { f.style.width = `${(entries[i][1] / max) * 100}%`; }));
  };
  bars($("#bars-country"), Object.entries(stats.by_country ?? {}).sort((a, b) => b[1] - a[1]), (c) => COUNTRY_NAMES[c] ?? c, false);
  bars($("#bars-role"), Object.entries(stats.by_role ?? {}).sort((a, b) => b[1] - a[1]), label, true);

  const byCompany = new Map();
  for (const j of jobs) byCompany.set(j.company, (byCompany.get(j.company) ?? 0) + 1);
  $("#employer-chips").append(...[...byCompany.entries()].sort((a, b) => b[1] - a[1]).slice(0, 24).map(([name, n]) =>
    el("li", {}, el("a", { href: "https://github.com/alfredshingai/africa-jobs-mcp/blob/main/sources/companies.json", text: name }), el("span", { class: "count", text: String(n) }))));

  // keep the hero's "open postings" honest with the snapshot
  document.querySelectorAll('[data-stat="postings"]').forEach((n) => { n.textContent = stats.postings_total ?? jobs.length; });
}

function resultRow(j) {
  return el("div", { class: "result-row" },
    el("a", { href: j.url, text: j.title }),
    j.tech ? el("span", { class: "badge", text: label(j.role) }) : el("span", { class: "badge neutral", text: label(j.role) }),
    el("span", { class: "meta", text: `${j.company} · ${place(j)}${j.workplace ? ` · ${j.workplace}` : ""}${j.level ? ` · ${j.level}` : ""}` }));
}

function renderHero() {
  const box = $("#hero-results");
  box.innerHTML = "";
  // a small, real slice of the index: senior technical postings in Kenya or Nigeria, newest first, one per employer
  const seen = new Set();
  const picks = jobs
    .filter((j) => visibleByDefault(j) && j.tech && ["KE", "NG"].includes(j.country) && ["software-engineering", "data", "devops", "product", "design", "security", "ai-ml"].includes(j.role))
    .sort((a, b) => (b.posted_at ?? b.first_seen ?? "").localeCompare(a.posted_at ?? a.first_seen ?? ""))
    .filter((j) => (seen.has(j.company) ? false : seen.add(j.company)))
    .slice(0, 3);
  if (!picks.length) { box.append(el("p", { class: "muted", text: "No postings in the snapshot." })); return; }
  box.append(...picks.map(resultRow));
}

/* ---------- in-browser search ---------- */
const f = { country: $("#f-country"), role: $("#f-role"), level: $("#f-level"), workplace: $("#f-workplace"), q: $("#f-q"), tech: $("#f-tech") };
let shown = 10;

function initFilters() {
  const count = (fn) => { const m = new Map(); for (const j of jobs) { const v = fn(j); if (v) m.set(v, (m.get(v) ?? 0) + 1); } return [...m.entries()].sort((a, b) => b[1] - a[1]); };
  for (const [code, n] of count((j) => j.country)) f.country.append(el("option", { value: code, text: `${COUNTRY_NAMES[code] ?? code} (${n})` }));
  for (const [role, n] of count((j) => j.role)) f.role.append(el("option", { value: role, text: `${label(role)} (${n})` }));
  for (const level of LEVELS) { const n = jobs.filter((j) => j.level === level).length; if (n) f.level.append(el("option", { value: level, text: `${level[0].toUpperCase()}${level.slice(1)} (${n})` })); }
  for (const control of Object.values(f)) control.addEventListener("input", () => { shown = 10; renderResults(); });
  $("#filters").addEventListener("submit", (e) => e.preventDefault());
  $("#more").addEventListener("click", () => { shown += 10; renderResults(); });
}

function renderResults() {
  const q = f.q.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const hits = jobs.filter((j) => {
    if (!visibleByDefault(j)) return false;
    if (f.tech.checked && !j.tech) return false;
    if (f.country.value && j.country !== f.country.value && !(j.countries ?? []).includes(f.country.value)) return false;
    if (f.role.value && j.role !== f.role.value) return false;
    if (f.level.value && j.level !== f.level.value) return false;
    if (f.workplace.value && j.workplace !== f.workplace.value && !(f.workplace.value === "remote" && j.scope === "remote_worldwide")) return false;
    if (q.length) {
      const hay = `${j.title} ${j.company} ${(j.skills ?? []).join(" ")} ${place(j)} ${j.role_label ?? ""}`.toLowerCase();
      if (!q.every((t) => hay.includes(t))) return false;
    }
    return true;
  });
  // spread across employers, like the server does
  const queues = new Map();
  for (const j of hits) { if (!queues.has(j.company_slug)) queues.set(j.company_slug, []); queues.get(j.company_slug).push(j); }
  const ordered = [];
  for (let round = 0; ordered.length < hits.length; round++) for (const list of queues.values()) { const j = list[round]; if (j) ordered.push(j); }

  const list = $("#results");
  list.innerHTML = "";
  const page = ordered.slice(0, shown);
  list.append(...page.map((j) => el("li", {},
    el("span", { class: "title" }, el("a", { href: j.url, text: j.title })),
    el("span", { class: "badges" }, el("span", { class: `badge${j.tech ? "" : " neutral"}`, text: label(j.role) }), j.workplace ? el("span", { class: "badge teal", text: j.workplace }) : null, j.level ? el("span", { class: "badge neutral", text: j.level }) : null),
    el("span", { class: "meta" }, el("span", { text: j.company }), el("span", { text: place(j) }), j.posted_at ? el("span", { text: `posted ${fmtDate(j.posted_at)}` }) : null, j.salary ? el("span", { text: `${j.salary.currency} ${j.salary.min.toLocaleString()}${j.salary.max ? "–" + j.salary.max.toLocaleString() : ""} / ${j.salary.period}` }) : null))));
  if (!page.length) list.append(el("li", { class: "empty", text: "Nothing matches these filters. Try another country, clear the keyword, or untick “technical roles only”." }));
  $("#result-count").textContent = `${hits.length} posting${hits.length === 1 ? "" : "s"}${page.length < hits.length ? ` · showing ${page.length}` : ""}`;
  $("#more").hidden = page.length >= hits.length;
}

loadIndex();
