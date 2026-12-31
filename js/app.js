// Main SPA shell, router, Splash, responsive Study Lamp Welcome, Home Dashboard, APK Download & Profile
import { Store, Formats } from "./store.js";
import { AppData, YEARS, YEAR_OPTIONS } from "./data.js";
import { Icons } from "./icons.js";
import { playSplash } from "./splash.js";
import { mountStudyLamp } from "./lamp.js";
import { renderHistory } from "./history.js";
import { renderDxCorrelator } from "./dx.js";
import { renderPatients } from "./patients.js";
import { renderQBank, recordQBankAnswer } from "./qbank.js";
import { QBankStore } from "./qbank_store.js";
import { renderExams, renderCalcs, renderGoals, renderLogbook, renderDuty, pauseExamTimer } from "./tools.js";

const GOAL_MINS = 15;
const APK_PATH = "downloads/Internify.apk";
const APK_VERSION = "v1.19";
const APK_SIZE = "2.2 MB";
const APK_SHA256 = "5e7dc880b874efc8ed3a749f819bd800cbc7e71a1db909be5d4305f0e12546b2";
const STUDY_ROUTES = new Set(["history", "dx", "exam", "patients", "qbank"]);

const esc = Formats.esc;
const fmt = Formats.fmtNum;

let route = "home";
let subId = "";
let resumedAt = Date.now();
let unmountLamp = null;
let toastTimer = null;

function isSetupReady() {
  const me = Store.getObj("me");
  return Boolean(me.name && me.college && YEARS[me.year]);
}
function plan() {
  const me = Store.getObj("me");
  return YEARS[me.year] || YEARS["Final MBBS"];
}
function flushStudyTime() {
  const now = Date.now();
  if (STUDY_ROUTES.has(route) && resumedAt > 0) {
    const secs = Math.min(1800, Math.max(0, Math.floor((now - resumedAt) / 1000)));
    if (secs > 0) {
      const time = Store.getObj("time");
      const k = Formats.todayIso();
      time[k] = (time[k] || 0) + secs;
      Store.set("time", time);
    }
  }
  resumedAt = now;
}
function studiedMins(iso) {
  return Math.floor((Store.getObj("time")[iso] || 0) / 60);
}
function studyStreak() {
  const d = new Date();
  const iso = (dt) => `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
  if (studiedMins(iso(d)) < GOAL_MINS) d.setDate(d.getDate() - 1);
  let n = 0;
  while (studiedMins(iso(d)) >= GOAL_MINS) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}
function dayLog(iso = Formats.todayIso()) {
  return Store.getObj("activity")[iso] || {};
}
function recordActivity(task, points, right = 0, tried = 0) {
  const all = Store.getObj("activity");
  const k = Formats.todayIso();
  const d = all[k] || {};
  const done = Array.isArray(d.done) ? [...d.done] : [];
  if (!done.includes(task)) done.push(task);
  all[k] = {
    done,
    points: (d.points || 0) + points,
    right: (d.right || 0) + right,
    tried: (d.tried || 0) + tried
  };
  Store.set("activity", all);
}

function toast(msg) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add("hidden"), 2500);
}
function copyText(text) {
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).then(() => toast("Copied")).catch(() => fallbackCopy(text));
  } else fallbackCopy(text);
}
function fallbackCopy(text) {
  const ta = document.createElement("textarea");
  ta.value = text;
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand("copy"); toast("Copied"); } catch { toast("Copy failed"); }
  ta.remove();
}

function openModal(html) {
  const root = document.getElementById("modal-root");
  root.innerHTML = `<div class="modal-panel">${html}</div>`;
  root.classList.remove("hidden");
  root.onclick = (e) => { if (e.target === root) closeModal(); };
  return root.querySelector(".modal-panel");
}
function closeModal() {
  document.getElementById("modal-root").classList.add("hidden");
}
function confirmModal(title, msg, confirmLabel, onYes) {
  const p = openModal(`
    <h3>${esc(title)}</h3>
    <p class="small muted mb-14">${esc(msg)}</p>
    <div class="grid-2">
      <button id="cm-no" class="btn btn-outline">Cancel</button>
      <button id="cm-yes" class="btn btn-danger">${esc(confirmLabel)}</button>
    </div>
  `);
  p.querySelector("#cm-no").onclick = closeModal;
  p.querySelector("#cm-yes").onclick = () => { closeModal(); onYes(); };
}
function openLightbox(src) {
  const lb = document.getElementById("lightbox-root");
  lb.innerHTML = `<img src="${esc(src)}" alt="Zoomed clinical image" /><button class="btn btn-outline">Close</button>`;
  lb.classList.remove("hidden");
  lb.onclick = () => lb.classList.add("hidden");
}
function isStandaloneApp() {
  return Boolean(
    window.matchMedia?.("(display-mode: standalone)")?.matches ||
    window.matchMedia?.("(display-mode: fullscreen)")?.matches ||
    window.navigator.standalone === true
  );
}

function isIOSDevice() {
  const ua = navigator.userAgent || "";
  return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function isIOSInAppOrOtherBrowser() {
  if (!isIOSDevice()) return false;
  const ua = navigator.userAgent || "";
  return /CriOS|FxiOS|EdgiOS|OPiOS|Instagram|FBAN|FBAV|WhatsApp|Line\/|GSA\//.test(ua);
}

const IOS_SHARE_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-3px;color:var(--tint);"><path d="M12 3v12"/><path d="M8 7l4-4 4 4"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>`;
const IOS_ADD_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-3px;color:var(--tint);"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 8v8M8 12h8"/></svg>`;

function openInstallGuide(preferredTab = "") {
  let tab = preferredTab || (isIOSDevice() ? "ios" : "android");
  const draw = () => {
    const isIos = tab === "ios";
    const nonSafari = isIOSInAppOrOtherBrowser();
    const p = openModal(`
      <h3>${isIos ? "Install Internify on iPhone / iPad" : "Install Internify Android APK"}</h3>
      <div class="grid-2 mb-10" style="gap:6px;">
        <button id="ig-tab-ios" class="btn ${isIos ? "btn-primary" : "btn-outline"} btn-sm">iPhone / iPad (iOS)</button>
        <button id="ig-tab-and" class="btn ${!isIos ? "btn-primary" : "btn-outline"} btn-sm">Android APK</button>
      </div>
      ${isIos ? `
        <p class="small muted mb-10">Install Internify right on your iOS Home Screen — full-screen, fast, and works offline (no App Store needed).</p>
        ${nonSafari ? `
          <div class="card warn mb-10" style="padding:9px 11px;">
            <span class="small"><strong>Open in Safari first:</strong> You&rsquo;re viewing this in another browser. Tap the menu/share icon and choose <strong>Open in Safari</strong> to see <em>Add to Home Screen</em>.</span>
          </div>
        ` : ""}
        <div class="install-step"><div class="install-num">1</div><div>Open this site in <strong>Safari</strong> on your iPhone or iPad.</div></div>
        <div class="install-step"><div class="install-num">2</div><div>Tap the <strong>Share</strong> icon ${IOS_SHARE_SVG} at the bottom of Safari (top-right on iPad).</div></div>
        <div class="install-step"><div class="install-num">3</div><div>Scroll down the share sheet and tap <strong>Add to Home Screen</strong> ${IOS_ADD_SVG}.</div></div>
        <div class="install-step" style="border-bottom:0;"><div class="install-num">4</div><div>Keep the name <strong>Internify</strong> and tap <strong>Add</strong> (top-right). Launch it from your Home Screen — it runs full-screen offline and hides install prompts automatically.</div></div>
        <button id="ig-copy-url" class="btn btn-outline btn-sm btn-full mt-10">Copy website link for Safari</button>
        <button id="ik-close" class="btn btn-primary btn-full mt-6">Got it</button>
      ` : `
        <p class="small muted mb-10">Direct download from this site · <strong>${APK_VERSION} · ${APK_SIZE}</strong> · Package: <code>com.ashcorp.internify</code></p>
        <div class="install-step"><div class="install-num">1</div><div>Tap <strong>Download APK (${APK_SIZE})</strong> below to save <code>Internify.apk</code> to your Android phone or tablet.</div></div>
        <div class="install-step"><div class="install-num">2</div><div>Open the downloaded file from your browser Downloads or Files app.</div></div>
        <div class="install-step"><div class="install-num">3</div><div>If Android asks, allow <strong>&ldquo;Install unknown apps&rdquo;</strong> for your browser/Files app, then tap <strong>Install</strong> (or <strong>Update</strong> over an older version).</div></div>
        <div class="install-step" style="border-bottom:0;"><div class="install-num">4</div><div>All <strong>100 virtual patients</strong>, history wizard, Diagnova v2.0, exams, calculators &amp; diary work offline inside the app.</div></div>
        <p class="tiny mono muted mt-6" style="word-break:break-all;">SHA-256: ${APK_SHA256}</p>
        <div class="grid-2 mt-10">
          <a class="btn btn-primary" href="${APK_PATH}" download="Internify.apk">${Icons.download} Download APK</a>
          <button id="ik-close" class="btn btn-outline">Close</button>
        </div>
        <button id="ik-sha" class="btn btn-outline btn-sm btn-full mt-6">Copy SHA-256 checksum</button>
      `}
    `);
    p.querySelector("#ig-tab-ios").onclick = () => { tab = "ios"; draw(); };
    p.querySelector("#ig-tab-and").onclick = () => { tab = "android"; draw(); };
    p.querySelector("#ik-close").onclick = closeModal;
    p.querySelector("#ik-sha")?.addEventListener("click", () => copyText(APK_SHA256));
    p.querySelector("#ig-copy-url")?.addEventListener("click", () => copyText(`${location.origin}${location.pathname}`));
  };
  draw();
}

const openApkInstallGuide = () => openInstallGuide();

function toggleTheme() {
  Store.setDark(!Store.isDark());
  render();
}
function navigate(newRoute, newSub = "") {
  flushStudyTime();
  if (newRoute !== "exam" || newSub !== "") pauseExamTimer();
  route = newRoute;
  subId = newSub;
  resumedAt = Date.now();
  const h = newSub ? `#${newRoute}/${encodeURIComponent(newSub)}` : `#${newRoute}`;
  if (location.hash !== h) history.replaceState(null, "", h);
  render(true);
}

const ctx = {
  navigate,
  toast,
  copyText,
  openModal,
  closeModal,
  confirmModal,
  openLightbox,
  plan,
  dayLog,
  recordActivity,
  openApkInstallGuide
};

function renderChrome(isWelcome) {
  const topbar = document.getElementById("topbar");
  const bottom = document.getElementById("bottom-nav");
  document.body.classList.toggle("welcome-mode", isWelcome);

  if (isWelcome) {
    topbar.classList.add("hidden");
    bottom.classList.add("hidden");
    return;
  }
  topbar.classList.remove("hidden");
  bottom.classList.remove("hidden");

  const standalone = isStandaloneApp();
  const isIos = isIOSDevice();
  const showBack = Boolean(subId) || ["data", "exam"].includes(route);
  const topPill = standalone
    ? ""
    : isIos
      ? `<button id="tb-install-ios" class="apk-pill-btn" title="Install Internify on iPhone / iPad">${Icons.download}<span>Install</span></button>`
      : `<a class="apk-pill-btn" href="${APK_PATH}" download="Internify.apk" title="Download Internify Android APK (${APK_VERSION})">${Icons.download}<span>APK</span></a>`;
  topbar.innerHTML = `
    <div class="topbar-inner">
      ${showBack ? `<button id="tb-back" class="icon-btn" aria-label="Back">${Icons.back}</button>` : ""}
      <button id="tb-home" class="brand-btn">
        <img class="brand-logo" src="assets/ic_brand.png" alt="Internify" />
        <span class="brand-text"><strong>internify</strong><span>by ashcorp</span></span>
      </button>
      ${topPill}
      <button id="tb-theme" class="icon-btn" aria-label="Toggle theme">${Store.isDark() ? Icons.sun : Icons.moon}</button>
      <button id="tb-menu" class="icon-btn" aria-label="Menu">${Icons.menu}</button>
    </div>
  `;
  topbar.querySelector("#tb-back")?.addEventListener("click", () => {
    if (subId) navigate(route, "");
    else navigate("home", "");
  });
  topbar.querySelector("#tb-home").onclick = () => navigate("home", "");
  topbar.querySelector("#tb-install-ios")?.addEventListener("click", () => openInstallGuide("ios"));
  topbar.querySelector("#tb-theme").onclick = toggleTheme;
  topbar.querySelector("#tb-menu").onclick = openMenu;

  const tabs = [
    ["home", "Home", Icons.home],
    ["history", "History", Icons.note],
    ["qbank", "QBank", Icons.qbank],
    ["patients", "Patients", Icons.chat],
    ["calc", "Calc", Icons.calc],
    ["logbook", "Diary", Icons.book]
  ];
  const activeTab = ["data", "exam"].includes(route) ? "home" : (route === "duty" || route === "goals") ? "logbook" : route === "dx" ? "history" : route;
  bottom.innerHTML = `<div class="bottom-nav-inner">${tabs.map(([id, title, ic]) => `
    <button class="nav-tab ${id === "qbank" ? "gold-tab" : ""} ${activeTab === id ? "active" : ""}" data-nav="${id}">
      <span class="tab-bar"></span>
      ${ic}
      <span>${title}</span>
    </button>`).join("")}</div>`;
  bottom.querySelectorAll("[data-nav]").forEach((b) => {
    b.onclick = () => navigate(b.dataset.nav, "");
  });
}

function openMenu() {
  const standalone = isStandaloneApp();
  const isIos = isIOSDevice();
  const items = [
    ["Home", () => navigate("home")],
    ["History (EN/HI/MR)", () => navigate("history")],
    ["Diagnosis Finder", () => navigate("dx")],
    ["QBank (Premium packs)", () => navigate("qbank")],
    ["Virtual patients (100 cases)", () => navigate("patients")],
    ["Clinical examination", () => navigate("exam")],
    ["Calculators (15)", () => navigate("calc")],
    ["Diary: Study goals", () => navigate("goals")],
    ["Diary: Duty & reminders", () => navigate("duty")],
    ["Diary: Logbook", () => navigate("logbook")],
    ["Profile & backup", () => navigate("data")],
    ...(standalone ? [] : [[
      isIos ? "Install on iPhone / iPad (iOS)" : `Download Android APK (${APK_VERSION} · ${APK_SIZE})`,
      () => openInstallGuide(isIos ? "ios" : "android")
    ]]),
    [Store.isDark() ? "Switch to light mode" : "Switch to dark mode", toggleTheme]
  ];
  const p = openModal(`
    <h3>Internify</h3>
    <div style="margin-bottom:8px;">
      ${items.map(([lbl], i) => `<button class="modal-list-btn" data-mi="${i}"><span>${esc(lbl)}</span><span class="muted">›</span></button>`).join("")}
    </div>
    <button id="mn-close" class="btn btn-outline btn-full">Close</button>
  `);
  p.querySelectorAll("[data-mi]").forEach((b) => {
    b.onclick = () => { closeModal(); items[Number(b.dataset.mi)][1](); };
  });
  p.querySelector("#mn-close").onclick = closeModal;
}

function renderWelcome(root) {
  const me = Store.getObj("me");
  const curYr = YEAR_OPTIONS.some((y) => y.id === me.year) ? me.year : "";
  const standalone = isStandaloneApp();
  const isIos = isIOSDevice();
  const welcomeInstallBtn = standalone
    ? ""
    : isIos
      ? `<button id="w-install-ios" class="w-alt-btn">${Icons.download} Install iOS</button>`
      : `<a class="w-alt-btn" href="${APK_PATH}" download="Internify.apk">${Icons.download} Get APK</a>`;
  root.innerHTML = `
    <div class="welcome-layout">
      <div class="lamp-col">
        <canvas id="lamp-canvas"></canvas>
        <p class="lamp-hint">Tap the lamp to toggle light</p>
      </div>
      <div class="welcome-card">
        <div class="welcome-brand">
          <img src="assets/ic_brand.png" alt="Internify" />
          <span>INTERNIFY</span>
        </div>
        <h1>Welcome</h1>
        <p class="welcome-sub">Set up your profile to personalize your study space</p>
        <label class="w-label" for="w-name">Your name</label>
        <input id="w-name" class="w-input" placeholder="e.g. Ananya Deshmukh" value="${esc(me.name || "")}" />
        <label class="w-label" for="w-college">College name</label>
        <input id="w-college" class="w-input" placeholder="e.g. Grant Medical College" value="${esc(me.college || "")}" />
        <label class="w-label" for="w-year">Year</label>
        <select id="w-year" class="w-select">
          <option value="">Select year…</option>
          ${YEAR_OPTIONS.map((y) => `<option value="${esc(y.id)}" ${curYr === y.id ? "selected" : ""}>${esc(y.label)}</option>`).join("")}
        </select>
        <button id="w-start" class="w-cta">${route === "welcome" && isSetupReady() ? "Save &amp; continue  →" : "Start learning  →"}</button>
        <div class="w-divider">OR</div>
        <div class="w-alt-row" style="${standalone ? "grid-template-columns:1fr;" : ""}">
          <button id="w-restore" class="w-alt-btn">${route === "welcome" && isSetupReady() ? "Back to profile" : "Restore backup"}</button>
          ${welcomeInstallBtn}
        </div>
        <div class="w-ash"><img src="assets/ic_ashcorp_logo.png" alt="AshCorp" /></div>
      </div>
    </div>
  `;
  unmountLamp = mountStudyLamp(root.querySelector("#lamp-canvas"));
  root.querySelector("#w-start").onclick = () => {
    const name = root.querySelector("#w-name").value.trim();
    const college = root.querySelector("#w-college").value.trim();
    const year = root.querySelector("#w-year").value;
    if (!name || !college || !year) { toast("Enter your name, college name and year"); return; }
    Store.set("me", { name, college, year });
    navigate("home", "");
  };
  root.querySelector("#w-restore").onclick = () => navigate("data", "");
  root.querySelector("#w-install-ios")?.addEventListener("click", () => openInstallGuide("ios"));
}

async function renderHome(root) {
  const me = Store.getObj("me");
  const rawName = (me.name || "").replace(/^dr\.?\s+/i, "").trim();
  const mins = studiedMins(Formats.todayIso());
  const streak = studyStreak();
  const hxDone = Store.getObj("hxDone").n || 0;
  const hx = Store.getObj("hx2");
  const going = ((hx.cc || []).length > 0) || Object.values(hx.p || {}).some(Boolean);
  const hxMsg = going ? ((hx.at || 0) + 1 >= (hx.len || 1) ? "Case sheet ready to review" : `In progress: question ${(hx.at || 0) + 1} of ${hx.len || 1}`) : "Guided EN / HI / MR clinical history";
  const todayStr = mins < 60 ? `${mins}m` : `${Math.floor(mins / 60)}h ${mins % 60}m`;
  const yrLabel = YEAR_OPTIONS.find((y) => y.id === me.year)?.label || me.year || "MBBS";

  const now = new Date();
  const dow = (now.getDay() + 6) % 7;
  const monday = new Date(now); monday.setDate(now.getDate() - dow);
  const weekDays = ["M", "T", "W", "T", "F", "S", "S"].map((letter, idx) => {
    const d = new Date(monday); d.setDate(monday.getDate() + idx);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    return { letter, done: studiedMins(iso) >= GOAL_MINS, isToday: iso === Formats.todayIso() };
  });
  const doneDays = weekDays.filter((x) => x.done).length;

  root.innerHTML = `
    <div class="hello-row">
      <div>
        <div class="small muted">${esc(yrLabel)}</div>
        <h1>${rawName ? `Hello, Dr. ${esc(rawName)}` : "Hello, Doctor"}</h1>
      </div>
      <button id="hm-avatar" class="avatar" aria-label="Profile">${esc((rawName[0] || "D").toUpperCase())}</button>
    </div>

    <div class="card">
      <div class="stat-strip">
        <div class="stat-cell">${Icons.streak}<strong>${streak}</strong><span>Day streak</span></div>
        <div class="stat-cell">${Icons.today}<strong>${todayStr}</strong><span>Today</span></div>
        <div class="stat-cell">${Icons.done}<strong>${hxDone}</strong><span>Histories</span></div>
      </div>
    </div>

    <div id="hm-hx" class="hero-history" role="button" tabindex="0">
      <span class="kicker">${going ? "CONTINUE HISTORY" : "START CLINICAL HISTORY"}</span>
      <h2>History Taking</h2>
      <p>${esc(hxMsg)}</p>
    </div>

    <div class="grid-2 mb-10">
      <button id="hm-dx" class="home-feature-card">
        <img class="home-feature-icon" src="assets/tool_diagnova.png" alt="" />
        <div class="home-feature-meta">
          <strong>Diagnosis Finder</strong>
          <span>Diagnova v2.0</span>
        </div>
      </button>
      <button id="hm-qb" class="home-feature-card gold">
        <img class="home-feature-icon" src="assets/tool_qbank.png" alt="" />
        <div class="home-feature-meta">
          <strong>QBank</strong>
          <span id="hm-qb-sub">Premium · Import pack</span>
        </div>
      </button>
    </div>

    <div id="hm-qotd"></div>

    ${isStandaloneApp() ? "" : isIOSDevice() ? `
    <div class="apk-banner">
      <div>
        <h3>Install on iPhone / iPad</h3>
        <p>Add Internify to your Home Screen · Full-screen &amp; offline</p>
      </div>
      <div class="apk-banner-actions">
        <button id="hm-apk-help" class="btn btn-cyan btn-sm">${Icons.download} How to install</button>
      </div>
    </div>` : `
    <div class="apk-banner">
      <div>
        <h3>Get the Android App</h3>
        <p>Internify ${APK_VERSION} APK (${APK_SIZE}) · Install &amp; study offline</p>
      </div>
      <div class="apk-banner-actions">
        <a class="btn btn-cyan btn-sm" href="${APK_PATH}" download="Internify.apk">${Icons.download} Download APK</a>
        <button id="hm-apk-help" class="btn btn-glass btn-sm">How to install</button>
      </div>
    </div>`}

    <div class="sec-head"><h2>Other tools</h2></div>
    <div class="tools-list mb-14">
      <button class="tool-card" data-r="exam">
        <img class="tool-card-icon" src="assets/tool_exam.png" alt="" />
        <div class="tool-card-body"><strong>Clinical Examination</strong><span>General (PICKLE) &amp; Systemic guides</span></div>
        <span class="tool-card-chev" aria-hidden="true">›</span>
      </button>
      <button class="tool-card" data-r="patients">
        <img class="tool-card-icon" src="assets/tool_patients.png" alt="" />
        <div class="tool-card-body"><strong>Practice Patients</strong><span>${AppData.patients.length} cases · ${new Set(AppData.patients.map((x) => x.dxId)).size} dx</span></div>
        <span class="tool-card-chev" aria-hidden="true">›</span>
      </button>
      <button class="tool-card" data-r="calc">
        <img class="tool-card-icon" src="assets/tool_calc.png" alt="" />
        <div class="tool-card-body"><strong>Calculators</strong><span>15 formulas · color-coded results</span></div>
        <span class="tool-card-chev" aria-hidden="true">›</span>
      </button>
      <button class="tool-card" data-r="goals">
        <img class="tool-card-icon" src="assets/diary_goals.png" alt="" />
        <div class="tool-card-body"><strong>Study Goals</strong><span>Daily hours &amp; subject targets</span></div>
        <span class="tool-card-chev" aria-hidden="true">›</span>
      </button>
      <button class="tool-card" data-r="duty">
        <img class="tool-card-icon" src="assets/diary_reminder.png" alt="" />
        <div class="tool-card-body"><strong>Duty &amp; Reminders</strong><span>Shift alerts, calendar &amp; attendance</span></div>
        <span class="tool-card-chev" aria-hidden="true">›</span>
      </button>
      <button class="tool-card" data-r="logbook">
        <img class="tool-card-icon" src="assets/tool_logbook.png" alt="" />
        <div class="tool-card-body"><strong>Logbook</strong><span>Cases, procedures &amp; quick logs</span></div>
        <span class="tool-card-chev" aria-hidden="true">›</span>
      </button>
    </div>

    <div class="sec-head"><h2>This week</h2><span>${doneDays} of 5 days goal</span></div>
    <div class="card">
      <div class="week-dots">
        ${weekDays.map((d) => `<div class="week-dot-cell"><span class="week-dot ${d.done ? "done" : ""} ${d.isToday ? "today" : ""}"></span><span>${d.letter}</span></div>`).join("")}
      </div>
    </div>
    <p class="tiny muted mb-14">A circle fills on each day you study for ${GOAL_MINS} minutes.</p>

    <div class="grid-2">
      <button id="hm-cal" class="card clickable" style="margin:0;text-align:left;">
        <strong class="small" style="display:block;">Daily reminder at 7 pm</strong>
        <span class="tiny" style="color:var(--tint);font-weight:700;">Add to Google Calendar</span>
      </button>
      <button id="hm-share" class="card clickable" style="margin:0;text-align:left;">
        <strong class="small" style="display:block;">Share Internify</strong>
        <span class="tiny" style="color:var(--tint);font-weight:700;">Tell your batchmates</span>
      </button>
    </div>

    <footer class="card mt-14" style="text-align:center;padding:18px 14px;background:linear-gradient(135deg,#0B1220 0%,#0F2954 100%);border-color:rgba(255,255,255,0.12);color:#F1F5F9;">
      <img src="assets/ic_ashcorp_logo.png" alt="AshCorp" style="height:28px;width:auto;margin:0 auto 6px;display:block;object-fit:contain;" />
      <p class="tiny" style="margin:0 0 11px;color:#B8CDE8;">Developed with intention by <strong style="color:#FFFFFF;">AshCorp</strong></p>
      <div class="row" style="justify-content:center;gap:8px;flex-wrap:wrap;">
        <a class="btn btn-glass btn-sm" href="https://www.instagram.com/ashcorp._?knvt=dGk0dDBsN3cxNWw2" target="_blank" rel="noopener noreferrer" style="display:inline-flex;align-items:center;gap:6px;color:#FFFFFF;border-color:rgba(255,255,255,0.28);">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="0.8" fill="currentColor" stroke="none"/></svg>
          <span>@ashcorp._</span>
        </a>
        <a class="btn btn-glass btn-sm" href="https://ashcorp7.github.io/ashcorp/" target="_blank" rel="noopener noreferrer" style="color:#FFFFFF;border-color:rgba(255,255,255,0.28);">AshCorp Site</a>
      </div>
    </footer>
  `;

  root.querySelector("#hm-avatar").onclick = () => navigate("data", "");
  root.querySelector("#hm-hx").onclick = () => navigate("history", "");
  root.querySelector("#hm-dx").onclick = () => navigate("dx", "");
  root.querySelector("#hm-qb").onclick = () => navigate("qbank", "");
  root.querySelector("#hm-apk-help")?.addEventListener("click", () => openInstallGuide(isIOSDevice() ? "ios" : "android"));
  root.querySelectorAll("[data-r]").forEach((b) => {
    b.onclick = () => navigate(b.dataset.r, "");
  });
  root.querySelector("#hm-cal").onclick = () => {
    const stamp = Formats.todayIso().replace(/-/g, "");
    const url = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent("Study on Internify")}&dates=${stamp}T190000/${stamp}T191500&recur=RRULE:FREQ%3DDAILY`;
    window.open(url, "_blank", "noopener");
  };
  root.querySelector("#hm-share").onclick = () => {
    const text = `Internify — clinical study companion for MBBS students and interns (by AshCorp). Web app + Android APK: ${location.origin}${location.pathname}`;
    if (navigator.share) navigator.share({ title: "Internify", text }).catch(() => {});
    else copyText(text);
  };

  QBankStore.getActivePack().then(async (pack) => {
    if (!pack || route !== "home") return;
    const sub = root.querySelector("#hm-qb-sub");
    if (sub) sub.textContent = `${fmt(pack.totalQuestions + pack.totalPyqs)} Qs · ${pack.name}`;
    const slot = root.querySelector("#hm-qotd");
    if (!slot) return;
    const epochDay = Math.floor(Date.now() / 86400000);
    const qotd = await QBankStore.pickQotd(pack, epochDay);
    if (!qotd || route !== "home") return;
    const ak = `qb_${pack.id}_ans_${qotd.kind === "pyq" ? "pq" : "qb"}_${qotd.slug}`;
    const ansObj = Store.getObj(ak);
    const draw = () => {
      const picked = ansObj[String(qotd.entry.idx)];
      const LETTERS = ["A", "B", "C", "D", "E", "F"];
      slot.innerHTML = `
        <div class="qbank-theme">
          <div class="card accent mb-10">
            <div class="row mb-6" style="align-items:center;">
              <span class="tiny" style="color:var(--gold);font-weight:800;letter-spacing:0.06em;flex:1;">QUESTION OF THE DAY</span>
              <span class="tiny muted">${esc(qotd.subjectName)}</span>
            </div>
          <p style="font-size:14.5px;font-weight:700;margin:0 0 8px;line-height:1.45;">${esc(qotd.entry.q)}</p>
          ${qotd.entry.o.map((opt, i) => {
            const isRight = picked !== undefined && i === Number(qotd.entry.a);
            const isWrong = picked !== undefined && i === picked && i !== Number(qotd.entry.a);
            return `<button class="card clickable mb-6 ${isRight ? "good" : isWrong ? "bad" : ""}" style="width:100%;text-align:left;padding:9px 11px;font-size:13.5px;" data-qo="${i}" ${picked !== undefined ? "disabled" : ""}><strong>${LETTERS[i] || i + 1}.</strong> ${esc(opt)}${isRight ? " ✓" : isWrong ? " ✕" : ""}</button>`;
          }).join("")}
          ${picked !== undefined ? `<p class="tiny muted" style="margin:6px 0 0;">${picked === Number(qotd.entry.a) ? "Correct! Daily question completed." : `Answer: ${LETTERS[qotd.entry.a] || qotd.entry.a + 1} (saved to Wrong bank)`}</p>` : ""}
          </div>
        </div>
      `;
      slot.querySelectorAll("[data-qo]").forEach((b) => {
        b.onclick = () => {
          const ch = Number(b.dataset.qo);
          ansObj[String(qotd.entry.idx)] = ch;
          recordQBankAnswer(pack.id, { kind: qotd.kind, slug: qotd.slug, idx: qotd.entry.idx }, qotd.entry, ch, qotd.entries, recordActivity);
          draw();
        };
      });
    };
    draw();
  }).catch(() => {});
}

function renderProfile(root) {
  const me = Store.getObj("me");
  const rawName = (me.name || "").replace(/^dr\.?\s+/i, "").trim();
  const displayName = rawName ? `Dr. ${rawName}` : "Doctor";
  const college = me.college || "College not set";
  const yrLabel = YEAR_OPTIONS.find((y) => y.id === me.year)?.label || me.year || "MBBS";
  const streak = studyStreak();
  const todayMins = studiedMins(Formats.todayIso());
  const patientsDone = Object.keys(Store.getObj("scores")).filter((k) => AppData.patients.some((c) => c.id === k)).length;
  const hxDone = Object.keys(Store.getObj("hxDone")).length;

  root.innerHTML = `
    <div class="page-head"><h1>Profile &amp; backup</h1></div>
    <div class="profile-hero">
      <div class="profile-top">
        <div class="profile-avatar">${esc((rawName[0] || "D").toUpperCase())}</div>
        <div>
          <h2>${esc(displayName)}</h2>
          <p>${esc(college)}</p>
          <span class="profile-yr">${esc(yrLabel)}</span>
        </div>
      </div>
      <div class="profile-stats">
        <div><strong>${streak}d</strong><span>Streak</span></div>
        <div><strong>${todayMins}m</strong><span>Today</span></div>
        <div><strong>${patientsDone}/${AppData.patients.length}</strong><span>Patients</span></div>
        <div><strong>${hxDone}</strong><span>Histories</span></div>
      </div>
    </div>

    <div class="card">
      <strong style="font-size:16px;display:block;margin-bottom:10px;">Edit details</strong>
      <label class="field-label">Your name</label>
      <input id="pr-name" class="input mb-10" value="${esc(me.name || "")}" />
      <label class="field-label">Medical college</label>
      <input id="pr-col" class="input mb-10" value="${esc(me.college || "")}" />
      <label class="field-label">Study year</label>
      <select id="pr-yr" class="select mb-10">
        ${YEAR_OPTIONS.map((y) => `<option value="${esc(y.id)}" ${me.year === y.id ? "selected" : ""}>${esc(y.label)}</option>`).join("")}
      </select>
      <button id="pr-save" class="btn btn-primary btn-full">Save profile</button>
    </div>

    <div class="card row">
      <div class="flex-1">
        <strong style="font-size:15px;display:block;">Appearance</strong>
        <span class="small muted">${Store.isDark() ? "Dark mode active" : "Light mode active"}</span>
      </div>
      <button id="pr-theme" class="btn btn-outline btn-sm">${Store.isDark() ? "Switch to light" : "Switch to dark"}</button>
    </div>

    ${isStandaloneApp() ? "" : isIOSDevice() ? `
    <div class="card accent">
      <strong style="font-size:16px;display:block;margin-bottom:4px;">Install on iPhone / iPad (iOS)</strong>
      <p class="small muted mb-10" style="margin-top:0;">Add Internify to your iOS Home Screen for full-screen, offline access — no App Store needed.</p>
      <button id="pr-apk-help" class="btn btn-primary btn-full">${Icons.download} iOS install tutorial</button>
    </div>` : `
    <div class="card accent">
      <strong style="font-size:16px;display:block;margin-bottom:4px;">Android App (APK)</strong>
      <p class="small muted mb-10" style="margin-top:0;">Install Internify ${APK_VERSION} (${APK_SIZE}) directly on your Android device — offline 100 patients, history wizard, Diagnova v2.0, exams, calculators &amp; more.</p>
      <div class="grid-2">
        <a class="btn btn-primary" href="${APK_PATH}" download="Internify.apk">${Icons.download} Download APK</a>
        <button id="pr-apk-help" class="btn btn-outline">Install guide</button>
      </div>
    </div>`}

    <div class="card">
      <strong style="font-size:16px;display:block;margin-bottom:4px;">Backup &amp; restore</strong>
      <p class="small muted mb-10" style="margin-top:0;">Saved only on this device. Fully compatible with the Internify Android app JSON backups. Sensitive particulars are stripped.</p>
      <button id="bk-dl" class="btn btn-primary btn-full mb-6">Download backup file (.json)</button>
      <button id="bk-cp" class="btn btn-outline btn-full mb-10">Copy backup text</button>
      <label class="field-label">Restore from backup file</label>
      <input id="bk-file" type="file" accept=".json,application/json" class="input mb-10" />
      <label class="field-label">Or paste backup text</label>
      <textarea id="bk-paste" class="textarea mb-6" placeholder="Paste Internify JSON backup here"></textarea>
      <button id="bk-res" class="btn btn-outline btn-full">Restore</button>
      <p class="tiny muted mt-6">Restoring replaces what is saved now.</p>
    </div>

    <div class="card">
      <strong style="font-size:16px;display:block;margin-bottom:4px;">About Internify</strong>
      <p class="small muted mb-10" style="margin-top:0;">A study companion for MBBS students and interns by AshCorp. Cases, questions and checklists are for learning. Confirm any calculated value with your senior before acting on a real patient.</p>
      <div class="grid-2">
        <button id="ab-splash" class="btn btn-outline">Replay intro</button>
        <button id="ab-welcome" class="btn btn-outline">Welcome screen</button>
      </div>
    </div>
  `;

  root.querySelector("#pr-save").onclick = () => {
    const name = root.querySelector("#pr-name").value.trim();
    const college = root.querySelector("#pr-col").value.trim();
    const year = root.querySelector("#pr-yr").value;
    if (!name || !college) { toast("Enter your name and college"); return; }
    Store.set("me", { name, college, year });
    toast("Profile updated");
    renderProfile(root);
  };
  root.querySelector("#pr-theme").onclick = toggleTheme;
  root.querySelector("#pr-apk-help")?.addEventListener("click", () => openInstallGuide(isIOSDevice() ? "ios" : "android"));
  root.querySelector("#bk-dl").onclick = () => Formats.downloadFile("ashintern-backup.json", "application/json", Store.exportBackupJson());
  root.querySelector("#bk-cp").onclick = () => copyText(Store.exportBackupJson());
  root.querySelector("#bk-file").onchange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      Store.importBackupJson(await file.text());
      toast("Backup restored");
      render(true);
    } catch { toast("That is not an Internify backup"); }
  };
  root.querySelector("#bk-res").onclick = () => {
    try {
      Store.importBackupJson(root.querySelector("#bk-paste").value);
      toast("Backup restored");
      render(true);
    } catch { toast("That is not an Internify backup"); }
  };
  root.querySelector("#ab-splash").onclick = () => playSplash();
  root.querySelector("#ab-welcome").onclick = () => navigate("welcome", "");
}

function render(scrollTop = false) {
  if (unmountLamp) { unmountLamp(); unmountLamp = null; }
  const isWelcome = (!isSetupReady() && route !== "data") || route === "welcome";
  renderChrome(isWelcome);
  const root = document.getElementById("main-content");
  root.classList.toggle("qbank-theme", !isWelcome && route === "qbank");

  if (isWelcome) {
    renderWelcome(root);
  } else {
    switch (route) {
      case "home": renderHome(root); break;
      case "history": renderHistory(root, ctx); break;
      case "dx": renderDxCorrelator(root, subId, ctx); break;
      case "patients": renderPatients(root, subId, ctx); break;
      case "qbank": renderQBank(root, subId, ctx); break;
      case "exam": renderExams(root, subId, ctx); break;
      case "calc": renderCalcs(root, subId, ctx); break;
      case "goals": renderGoals(root, ctx); break;
      case "logbook": renderLogbook(root, ctx); break;
      case "duty": renderDuty(root, ctx); break;
      case "data": renderProfile(root); break;
      default: renderHome(root);
    }
  }
  if (scrollTop) window.scrollTo({ top: 0, behavior: "instant" });
}

function parseHash() {
  const raw = location.hash.replace(/^#/, "");
  if (!raw) return;
  const idx = raw.indexOf("/");
  if (idx >= 0) {
    route = raw.slice(0, idx);
    subId = decodeURIComponent(raw.slice(idx + 1));
  } else {
    route = raw;
    subId = "";
  }
}

async function boot() {
  Store.setDark(Store.isDark());
  parseHash();
  window.addEventListener("hashchange", () => {
    parseHash();
    render(true);
  });
  window.addEventListener("visibilitychange", () => {
    if (document.hidden) flushStudyTime();
    else resumedAt = Date.now();
  });
  window.matchMedia?.("(display-mode: standalone)")?.addEventListener?.("change", () => render(false));
  playSplash();
  try {
    await AppData.init();
  } catch (e) {
    document.getElementById("main-content").innerHTML = `<div class="card bad"><strong>Failed to load data</strong><p class="small muted">Please host this site over HTTP/HTTPS (e.g. GitHub Pages or a local server) rather than opening <code>index.html</code> directly via <code>file://</code>.</p></div>`;
    return;
  }
  render(true);
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
}

boot();
