// Internify offline-ready service worker (GitHub Pages subpath safe)
const CACHE_NAME = "internify-v1.19-pwa";
const APP_SHELL = [
  "./",
  "./index.html",
  "./manifest.json",
  "./css/styles.css",
  "./assets/apple-touch-icon.png",
  "./assets/ic_ashcorp_logo.png",
  "./assets/ic_brand.png",
  "./assets/icon.png",
  "./assets/tool_diagnova.png",
  "./assets/tool_qbank.png",
  "./assets/tool_exam.png",
  "./assets/tool_patients.png",
  "./assets/tool_calc.png",
  "./assets/tool_logbook.png",
  "./assets/tool_duty.png",
  "./assets/tool_qb_perf.png",
  "./assets/exam_general.png",
  "./assets/exam_systemic.png",
  "./assets/exam_rs.png",
  "./assets/exam_cvs.png",
  "./assets/exam_abdomen.png",
  "./assets/exam_cns.png",
  "./assets/diary_goals.png",
  "./assets/diary_reminder.png",
  "./assets/calc_bmi.png",
  "./assets/calc_bsa.png",
  "./assets/calc_egfr.png",
  "./assets/calc_crcl.png",
  "./assets/calc_calcium.png",
  "./assets/calc_sodium.png",
  "./assets/calc_aniongap.png",
  "./assets/calc_map.png",
  "./assets/calc_fluids.png",
  "./assets/calc_drip.png",
  "./assets/calc_parkland.png",
  "./assets/calc_gcs.png",
  "./assets/calc_curb.png",
  "./assets/calc_edd.png",
  "./assets/calc_childwt.png",
  "./js/app.js",
  "./js/data.js",
  "./js/dx.js",
  "./js/engine.js",
  "./js/history.js",
  "./js/icons.js",
  "./js/lamp.js",
  "./js/ml_engine.js",
  "./js/patients.js",
  "./js/qbank.js",
  "./js/qbank_store.js",
  "./js/splash.js",
  "./js/store.js",
  "./js/tools.js",
  "./data/dx_model.json",
  "./data/history.json",
  "./data/patients.json"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  // Never intercept APK downloads, update manifest, or non-HTTP requests
  if (url.protocol !== "http:" && url.protocol !== "https:") return;
  if (url.pathname.includes("/downloads/") || url.pathname.endsWith(".apk") || url.pathname.endsWith("/version.json")) return;

  // Same-origin app shell & data: network-first so updates arrive immediately when online,
  // with cached fallback for offline PWA usage on iOS and Android.
  if (url.origin === self.location.origin) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit || (req.mode === "navigate" ? caches.match("./index.html") : undefined)))
    );
  }
});
