/* Role Dictionary — MilTech / Defence · Capyba-RA
   Tree + search + role card. Static, GitHub Pages friendly. */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const LABELS = {
  core_role_in_product: "Роль у продукті",
  typical_responsibilities: "Типові задачі",
  typical_stack_and_tools: "Стек та інструменти",
  product_context: "Контекст Defense / MilTech",
  job_title_synonyms: "Як роль називають у вакансіях",
  recruiter_notes: "Нотатки для рекрутера",
  not_to_confuse: "Не плутати з",
  tags: "Теги"
};
const CONTENT_ORDER = [
  "core_role_in_product",
  "typical_responsibilities",
  "typical_stack_and_tools",
  "product_context"
];
const HIDDEN_TOP = new Set(["id", "title", "slug", "domain", "category_path", "summary", "content", "tags", "meta"]);
const DEFAULT_OPEN = ["all_roles_miltech_defense", "engineering_rd", "embedded_firmware_engineering"];
const CONTACT_URL = "https://www.linkedin.com/company/capyba-ra/";
const EXAMPLES = ["Embedded Engineer", "PX4", "FOC", "RF", "Computer Vision", "Product Manager"];

const state = {
  roles: [],
  byTitle: new Map(),
  bySlug: new Map(),
  pathByTitle: new Map(),   // role title -> [group keys]
  groupEls: new Map(),      // group key -> { li, btn, ul }
  roleBtns: new Map(),      // role title -> button
  salaries: null,           // salaries.json (optional)
  selected: null
};

/* ---------- utils ---------- */
function esc(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
function prettyKey(key) {
  return LABELS[key] || String(key).replace(/_/g, " ").replace(/^\w/, (m) => m.toUpperCase());
}
// Display label for tree groups / breadcrumbs: no draft numbering, no "MASTER STRUCTURE".
function niceTitle(t) {
  return String(t ?? "")
    .replace(/^ALL ROLES\b.*$/i, "All roles")
    .replace(/^NON-ENGINEERING MASTER STRUCTURE$/i, "NON-ENGINEERING")
    .replace(/^\d+(\.\d+)*\.?\s+/, "");
}
function cleanPath(path) {
  return (Array.isArray(path) ? path : [])
    .filter((p) => !/^ALL ROLES/i.test(p))
    .map(niceTitle);
}
function plural(n, one, few, many) {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}
async function fetchJson(file) {
  const res = await fetch(new URL(file, window.location.href), { cache: "no-store" });
  if (!res.ok) throw new Error(`HTTP ${res.status} для ${file}`);
  return res.json();
}

/* ---------- data ---------- */
function indexRoles(roles) {
  for (const r of roles) {
    if (!r || !r.title) continue;
    if (!state.byTitle.has(r.title)) state.byTitle.set(r.title, r);
    if (r.slug && !state.bySlug.has(r.slug)) state.bySlug.set(r.slug, r);
  }
}
function countRoles(node) {
  if (node.type === "role") return 1;
  return (node.children || []).reduce((s, c) => s + countRoles(c), 0);
}

/* ---------- tree ---------- */
function setOpen(key, open) {
  const g = state.groupEls.get(key);
  if (!g) return;
  g.ul.hidden = !open;
  g.btn.setAttribute("aria-expanded", String(open));
  g.li.classList.toggle("open", open);
}
function buildNode(node, parents, depth) {
  const li = document.createElement("li");

  if (node.type === "group") {
    li.className = `tree-node tree-group-node depth-${depth}`;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "tree-group";
    btn.innerHTML = `<span class="chev" aria-hidden="true"></span><span class="label">${esc(niceTitle(node.title))}</span><span class="count">${countRoles(node)}</span>`;
    const ul = document.createElement("ul");
    ul.className = "tree-children";
    btn.addEventListener("click", () => setOpen(node.key, ul.hidden));
    state.groupEls.set(node.key, { li, btn, ul });
    for (const ch of node.children || []) ul.appendChild(buildNode(ch, [...parents, node.key], depth + 1));
    li.append(btn, ul);
    return li;
  }

  li.className = "tree-node tree-role-node";
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "tree-role";
  btn.textContent = node.title;
  const role = state.byTitle.get(node.title);
  if (!role) {
    btn.classList.add("no-card");
    btn.title = "Картка ще в роботі";
  }
  btn.addEventListener("click", () => role && go(role));
  state.roleBtns.set(node.title, btn);
  state.pathByTitle.set(node.title, parents);
  li.appendChild(btn);
  return li;
}
function renderTree(structure) {
  const tree = $("#tree");
  tree.innerHTML = "";
  const ul = document.createElement("ul");
  ul.className = "tree-root";
  ul.appendChild(buildNode(structure, [], 0));
  tree.appendChild(ul);
  for (const key of state.groupEls.keys()) setOpen(key, DEFAULT_OPEN.includes(key));
}
function revealInTree(title) {
  for (const key of state.pathByTitle.get(title) || []) setOpen(key, true);
  $$(".tree-role.is-selected").forEach((b) => b.classList.remove("is-selected"));
  const btn = state.roleBtns.get(title);
  if (btn) {
    btn.classList.add("is-selected");
    const panel = $("#treePanel");
    const top = btn.getBoundingClientRect().top - panel.getBoundingClientRect().top;
    if (top < 0 || top > panel.clientHeight - 40) btn.scrollIntoView({ block: "center" });
  }
}

/* ---------- role card ---------- */
function list(items) {
  if (!Array.isArray(items) || !items.length) return "";
  return `<ul class="bullets">${items.map((it) => `<li>${esc(typeof it === "string" ? it : JSON.stringify(it))}</li>`).join("")}</ul>`;
}
function section(title, body, cls = "") {
  return body ? `<section class="card-sec ${cls}"><h3>${esc(title)}</h3>${body}</section>` : "";
}
function confuseList(items) {
  if (!Array.isArray(items) || !items.length) return "";
  return `<ul class="confuse">${items.map((it) => {
    const name = typeof it === "string" ? it : it.role || "";
    const desc = typeof it === "object" && it.description ? it.description : "";
    const target = findRoleLoose(name);
    const nameHtml = target
      ? `<a href="#${esc(target.slug)}" class="role-link">${esc(name)}</a>`
      : `<span class="role-name">${esc(name)}</span>`;
    return `<li>${nameHtml}${desc ? `<span class="desc">${esc(desc)}</span>` : ""}</li>`;
  }).join("")}</ul>`;
}
function findRoleLoose(name) {
  if (!name) return null;
  if (state.byTitle.has(name)) return state.byTitle.get(name);
  const n = name.toLowerCase();
  return state.roles.find((r) => r.title.toLowerCase().startsWith(n)) || null;
}
function chips(items, cls = "chip") {
  if (!Array.isArray(items) || !items.length) return "";
  return `<div class="chips">${items.map((t) => `<span class="${cls}">${esc(t)}</span>`).join("")}</div>`;
}

/* ---------- salaries ---------- */
function fmtK(v) {
  const k = v / 1000;
  return Number.isInteger(k) ? String(k) : k.toFixed(1).replace(".0", "");
}
function fmtBand(lo, hi) {
  if (!lo && hi) return `до $${fmtK(hi)}k`;
  if (hi === null || hi === undefined) return `$${fmtK(lo)}k+`;
  return `$${fmtK(lo)}–${fmtK(hi)}k`;
}
const distTotal = (d) => d.bands.reduce((s, b) => s + b[2], 0);
function distSummary(d) {
  const bands = d.bands;
  const total = distTotal(d);
  let acc = 0, med = bands[bands.length - 1];
  for (const b of bands) { acc += b[2]; if (acc >= total / 2) { med = b; break; } }
  const lo = Math.min(...bands.map((b) => b[0]));
  const his = bands.map((b) => b[1]);
  const hi = his.includes(null) ? null : Math.max(...his);
  return { median: fmtBand(med[0], med[1]), span: fmtBand(lo, hi), single: bands.length === 1 };
}
function distBar(d, scaleMax, cls) {
  const total = distTotal(d);
  const segs = d.bands.map(([lo, hi, c]) => {
    const h = hi === null ? Math.min(lo + 1000, scaleMax) : Math.min(hi, scaleMax);
    const left = (lo / scaleMax) * 100;
    const width = Math.max(((h - lo) / scaleMax) * 100, 1.5);
    const op = 0.25 + 0.75 * (c / Math.max(...d.bands.map((b) => b[2])));
    return `<span class="seg" style="left:${left}%;width:${width}%;opacity:${op.toFixed(2)}" title="${fmtBand(lo, hi)}: ${Math.round((c / total) * 100)}%"></span>`;
  }).join("");
  return `<span class="bar ${cls}">${segs}</span>`;
}
function salaryLine(label, d, scaleMax, cls) {
  if (!d) return `<div class="sal-line muted-line"><span class="sal-k">${label}</span><span class="sal-na">немає даних</span></div>`;
  const s = distSummary(d);
  return `<div class="sal-line"><span class="sal-k">${label}</span>${distBar(d, scaleMax, cls)}
    <span class="sal-v"><b>${s.median}</b>${s.single ? "" : `<span class="span">розкид ${s.span}</span>`}</span></div>`;
}
function renderSalary(role) {
  const S = state.salaries;
  if (!S) return "";
  const poolId = S.roles?.[role.slug];
  const pool = poolId && S.pools?.[poolId];
  if (!pool) {
    return `<section class="card-sec sec-salary sec-salary-empty"><h3>Зарплатний орієнтир</h3>
      <p class="muted-note">Для цієї ролі зарплатний орієнтир з'явиться в наступних хвилях дослідження.</p></section>`;
  }
  let maxHi = 0;
  for (const l of pool.levels) for (const d of [l.current, l.expected]) if (d) for (const b of d.bands) maxHi = Math.max(maxHi, b[1] === null ? b[0] + 1000 : b[1]);
  const scaleMax = Math.ceil(maxHi / 1000) * 1000;
  const ticks = [];
  for (let v = 0; v <= scaleMax; v += scaleMax > 6000 ? 2000 : 1000) ticks.push(`<span style="left:${(v / scaleMax) * 100}%">$${fmtK(v)}k</span>`);
  const rows = pool.levels.map((l) => `<div class="sal-level">
      <div class="sal-name">${esc(l.level)}</div>
      <div class="sal-lines">${salaryLine("Зараз", l.current, scaleMax, "bar-cur")}${salaryLine("Очікують", l.expected, scaleMax, "bar-exp")}</div>
    </div>`).join("");
  return `<section class="card-sec sec-salary"><h3>Зарплатний орієнтир</h3>
    <p class="sal-pool">Група «${esc(pool.label)}»${pool.note ? ` · ${esc(pool.note)}` : ""} · ${esc(S.unit || "USD / місяць")}</p>
    <div class="sal-grid">${rows}<div class="sal-axis"><span class="sal-axis-pad"></span><span class="ticks">${ticks.join("")}</span></div></div>
    <p class="sal-foot">Жирним — медіанний діапазон, смуга показує розподіл відповідей (темніше — більше людей). Дані: ${esc(S.source)}. «Зараз → Очікують» описує розподіл по групі, а не зміну доходу кожного кандидата.</p>
  </section>`;
}

function renderRole(role) {
  const el = $("#role");
  const path = cleanPath(role.category_path);
  const track = path[0] || "";
  const s = role.summary || {};
  const c = role.content || {};

  const parts = [];
  parts.push(`<div class="card-head">
    ${path.length ? `<div class="crumbs">${path.map(esc).join('<span class="sep">/</span>')}</div>` : ""}
    <h2 class="role-title">${esc(role.title)}</h2>
    <div class="card-actions">
      ${track ? `<span class="track ${/^NON/i.test(track) ? "track-non" : "track-eng"}">${esc(track)}</span>` : ""}
      <button type="button" class="copy-link" data-slug="${esc(role.slug)}">Скопіювати посилання</button>
    </div>
  </div>`);

  if (s.role_snapshot) parts.push(`<p class="snapshot">${esc(s.role_snapshot)}</p>`);
  parts.push(renderSalary(role));
  if (Array.isArray(c.job_title_synonyms) && c.job_title_synonyms.length) {
    parts.push(section(prettyKey("job_title_synonyms"), chips(c.job_title_synonyms), "sec-synonyms"));
  }
  for (const k of CONTENT_ORDER) parts.push(section(prettyKey(k), list(c[k])));
  for (const [k, v] of Object.entries(c)) {
    if (CONTENT_ORDER.includes(k) || k === "job_title_synonyms" || k === "recruiter_notes") continue;
    parts.push(section(prettyKey(k), Array.isArray(v) ? list(v) : `<p>${esc(v)}</p>`));
  }
  parts.push(section(prettyKey("not_to_confuse"), confuseList(s.not_to_confuse), "sec-confuse"));
  for (const [k, v] of Object.entries(s)) {
    if (k === "role_snapshot" || k === "not_to_confuse") continue;
    parts.push(section(prettyKey(k), Array.isArray(v) ? list(v) : `<p>${esc(v)}</p>`));
  }
  parts.push(section(prettyKey("recruiter_notes"), list(c.recruiter_notes), "sec-notes"));
  for (const [k, v] of Object.entries(role)) {
    if (HIDDEN_TOP.has(k)) continue;
    parts.push(section(prettyKey(k), Array.isArray(v) ? list(v) : `<p>${esc(v)}</p>`));
  }
  parts.push(section(prettyKey("tags"), chips(role.tags, "tag"), "sec-tags"));
  parts.push(`<aside class="hire-note">
    <p><b>Шукаєте таку людину в команду?</b> Capyba-RA допомагає Defense Tech-компаніям закривати технічні й нетехнічні ролі. Напишіть нам, підкажемо, з чого почати)</p>
    <a href="${CONTACT_URL}" target="_blank" rel="noopener">Написати в LinkedIn →</a>
  </aside>`);

  el.innerHTML = `<article class="role-card">${parts.join("")}</article>`;
  el.scrollTop = 0;

  $(".copy-link", el)?.addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    const url = `${location.origin}${location.pathname}#${btn.dataset.slug}`;
    try { await navigator.clipboard.writeText(url); btn.textContent = "Скопійовано"; }
    catch { btn.textContent = url; }
    setTimeout(() => (btn.textContent = "Скопіювати посилання"), 1800);
  });
}

function renderWelcome() {
  $("#role").innerHTML = `<div class="welcome">
    <h2>Знайдіть роль за назвою вакансії</h2>
    <p>У Defense Tech одна роль має десятки назв, а за однією назвою часто ховаються різні ролі. Довідник зводить їх до однієї карти: напрям → домен → піддомен → роль.</p>
    <p>Оберіть роль у дереві або введіть у пошук назву посади, технологію чи синонім. Наприклад:</p>
    <div class="chips examples">${EXAMPLES.map((x) => `<button type="button" class="chip chip-btn" data-q="${esc(x)}">${esc(x)}</button>`).join("")}</div>
    <p class="muted">У картці ролі: що людина робить у продукті, типові задачі, стек, контекст Defense / MilTech, синоніми з вакансій і з якими ролями її не плутати.</p>
  </div>`;
  $$(".chip-btn", $("#role")).forEach((b) => b.addEventListener("click", () => {
    const input = $("#search");
    input.value = b.dataset.q;
    input.dispatchEvent(new Event("input"));
    input.focus();
  }));
}

/* ---------- navigation ---------- */
function go(role) {
  if (location.hash.slice(1) !== role.slug) location.hash = role.slug;
  else show(role);
}
function show(role) {
  state.selected = role;
  renderRole(role);
  revealInTree(role.title);
  $$(".search-hit").forEach((b) => b.classList.toggle("is-selected", b.dataset.slug === role.slug));
  document.title = `${role.title} · Role Dictionary · Capyba-RA`;
  document.body.classList.add("has-role");
  if (window.matchMedia("(max-width: 900px)").matches) $("#rolePanel").scrollIntoView({ behavior: "smooth", block: "start" });
}
function fromHash() {
  const slug = decodeURIComponent(location.hash.slice(1));
  const role = slug && state.bySlug.get(slug);
  if (role) show(role);
  else {
    state.selected = null;
    $$(".is-selected").forEach((b) => b.classList.remove("is-selected"));
    document.body.classList.remove("has-role");
    document.title = "Role Dictionary — MilTech / Defence · Capyba-RA";
    renderWelcome();
  }
}

/* ---------- search ---------- */
function setupSearch() {
  const input = $("#search");
  const clear = $("#clearSearch");
  const results = $("#results");
  const tree = $("#tree");
  const actions = $("#treeActions");

  const run = () => {
    const q = input.value.trim().toLowerCase();
    clear.hidden = !q;
    if (!q) {
      results.hidden = true;
      tree.hidden = false;
      actions.hidden = false;
      return;
    }
    const tokens = q.split(/\s+/).filter(Boolean);
    const allIn = (hay) => tokens.every((tk) => hay.includes(tk));
    const hits = [];
    for (const r of state.roles) {
      const syn = (r.content?.job_title_synonyms || []).map(String);
      const tags = (Array.isArray(r.tags) ? r.tags : []).map(String);
      const path = cleanPath(r.category_path).join(" / ").toLowerCase();
      const snap = (r.summary?.role_snapshot || "").toLowerCase();
      let score = 0, match = "";
      const t = r.title.toLowerCase();
      if (t === q) score = 100;
      else if (t.startsWith(q)) score = 80;
      else if (t.includes(q)) score = 60;
      if (!score) {
        const s = syn.find((x) => x.toLowerCase().includes(q));
        if (s) { score = 50; match = s; }
      }
      if (!score && tokens.length > 1 && allIn(t)) score = 45;
      if (!score && tokens.length > 1 && allIn([t, ...syn].join(" ").toLowerCase())) {
        score = 40;
        match = syn.find((x) => tokens.some((tk) => x.toLowerCase().includes(tk))) || "";
      }
      if (!score) {
        const g = tags.find((x) => x.toLowerCase().includes(q));
        if (g) { score = 20; match = `#${g}`; }
      }
      if (!score && path.includes(q)) { score = 15; match = "розділ: " + cleanPath(r.category_path).slice(1).join(" / "); }
      if (!score && (snap.includes(q) || (tokens.length > 1 && allIn(snap)))) { score = 10; match = "згадується в описі"; }
      if (score) hits.push({ r, score, match });
    }
    hits.sort((a, b) => b.score - a.score || a.r.title.localeCompare(b.r.title));

    tree.hidden = true;
    actions.hidden = true;
    results.hidden = false;
    results.innerHTML = hits.length
      ? `<div class="results-meta">${hits.length} ${plural(hits.length, "роль", "ролі", "ролей")}</div>` +
        hits.slice(0, 60).map(({ r, match }) => `<button type="button" class="search-hit${state.selected === r ? " is-selected" : ""}" data-slug="${esc(r.slug)}">
          <span class="hit-title">${esc(r.title)}</span>
          <span class="hit-cat">${esc(cleanPath(r.category_path).slice(1).join(" / "))}</span>
          ${match && !match.startsWith("розділ") ? `<span class="hit-match">${match.startsWith("#") || match.startsWith("згад") ? esc(match) : `у вакансіях: «${esc(match)}»`}</span>` : ""}
        </button>`).join("")
      : `<div class="empty">Нічого не знайдено за запитом «${esc(input.value.trim())}». Спробуйте коротшу назву або технологію (наприклад, «PX4», «RF», «Linux»).</div>`;
    $$(".search-hit", results).forEach((b) => b.addEventListener("click", () => {
      const role = state.bySlug.get(b.dataset.slug);
      if (role) go(role);
    }));
  };

  input.addEventListener("input", run);
  input.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { input.value = ""; run(); }
    if (e.key === "Enter") $(".search-hit", results)?.click();
  });
  clear.addEventListener("click", () => { input.value = ""; run(); input.focus(); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "/" && document.activeElement !== input) { e.preventDefault(); input.focus(); }
  });
}

/* ---------- stats ---------- */
function renderStats(structure) {
  const tracks = (structure.children || []).filter((n) => n.type === "group");
  const domains = tracks.reduce((s, t) => s + (t.children || []).filter((n) => n.type === "group").length, 0);
  const roles = countRoles(structure);
  const rolesRounded = roles >= 20 ? `${Math.floor(roles / 10) * 10}+` : String(roles);
  $("#stats").innerHTML = [
    [tracks.length, plural(tracks.length, "напрям", "напрями", "напрямів")],
    [domains, plural(domains, "домен", "домени", "доменів")],
    [rolesRounded, "ролей"]
  ].map(([n, l]) => `<span class="stat"><b>${n}</b> ${l}</span>`).join("");
}

/* ---------- main ---------- */
async function main() {
  try {
    const [structure, payload, salaries] = await Promise.all([
      fetchJson("structure.json"),
      fetchJson("roles.json"),
      fetchJson("salaries.json").catch(() => null)
    ]);
    state.salaries = salaries;
    const roles = Array.isArray(payload) ? payload : payload?.roles;
    if (!Array.isArray(roles)) throw new Error("roles.json має бути масивом або { roles: [...] }");
    state.roles = roles.filter((r) => r && r.title);
    indexRoles(state.roles);
    renderTree(structure);
    renderStats(structure);
    setupSearch();

    $("#expandAll").addEventListener("click", () => { for (const k of state.groupEls.keys()) setOpen(k, true); });
    $("#collapseAll").addEventListener("click", () => {
      for (const k of state.groupEls.keys()) setOpen(k, k === "all_roles_miltech_defense");
    });
    $("#role").addEventListener("click", (e) => {
      const a = e.target.closest("a.role-link");
      if (a) { e.preventDefault(); const r = state.bySlug.get(a.getAttribute("href").slice(1)); if (r) go(r); }
    });
    $("#backToTree")?.addEventListener("click", () => $("#treePanel").scrollIntoView({ behavior: "smooth" }));

    window.addEventListener("hashchange", fromHash);
    fromHash();
  } catch (e) {
    console.error(e);
    $("#tree").innerHTML = `<div class="empty">Не вдалося завантажити дані довідника. Оновіть сторінку.<br><small>${esc(e.message)}</small></div>`;
  }
}

document.addEventListener("DOMContentLoaded", main);
