// localStorage store — 100% backup-compatible with the native Internify Android app
const PREFIX = "ashintern.";
const LIST_KEYS = new Set(["log", "duties", "postings", "qb_modules", "study_goals"]);
const BACKUP_KEYS = [
  "me", "log", "duties", "postings", "scores", "activity",
  "quiz", "sum", "hx2", "time", "hxDone", "qb_stats", "qb_wrong", "qb_modules",
  "study_goals", "goal_meta", "duty_reminder"
];

export const Store = {
  getObj(key) {
    try {
      const raw = localStorage.getItem(PREFIX + key);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  },
  getArr(key) {
    try {
      const raw = localStorage.getItem(PREFIX + key);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  },
  set(key, val) {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(val));
    } catch (e) {
      console.warn("Storage write failed:", e);
    }
  },
  remove(key) {
    localStorage.removeItem(PREFIX + key);
  },
  isDark() {
    return localStorage.getItem(PREFIX + "theme") === "dark";
  },
  setDark(dark) {
    localStorage.setItem(PREFIX + "theme", dark ? "dark" : "light");
    document.body.classList.toggle("dark", dark);
  },
  exportBackupJson() {
    const data = {};
    for (const k of BACKUP_KEYS) {
      const raw = localStorage.getItem(PREFIX + k);
      if (raw == null) continue;
      try {
        const parsed = JSON.parse(raw);
        if (k === "hx2" && parsed && parsed.p) {
          const cleanP = { ...parsed.p };
          ["patient_name", "address", "religion", "gender_identity"].forEach((f) => delete cleanP[f]);
          data[k] = { ...parsed, p: cleanP };
        } else {
          data[k] = parsed;
        }
      } catch {
        // skip corrupted key
      }
    }
    return JSON.stringify({ app: "Internify", version: 2, data }, null, 1);
  },
  importBackupJson(rawText) {
    const root = JSON.parse(rawText);
    if (root?.app !== "Internify" && root?.app !== "AshIntern") {
      throw new Error("Not an Internify backup");
    }
    const data = root.data;
    if (!data || typeof data !== "object") throw new Error("Missing data");
    for (const k of BACKUP_KEYS) {
      if (!(k in data)) continue;
      if (LIST_KEYS.has(k)) {
        if (!Array.isArray(data[k])) throw new Error(`Invalid ${k}`);
        if (k === "log" || k === "duties" || k === "postings") {
          for (const e of data[k]) {
            if (!e || typeof e !== "object" || !e.id) throw new Error(`Invalid item in ${k}`);
            if (k === "duties" && !["Day", "Night", "24 hour"].includes(e.shift)) {
              throw new Error("Invalid shift");
            }
            if (!e.date && !e.from) throw new Error(`Missing date in ${k}`);
          }
        }
      } else if (!data[k] || typeof data[k] !== "object" || Array.isArray(data[k])) {
        throw new Error(`Invalid ${k}`);
      }
      localStorage.setItem(PREFIX + k, JSON.stringify(data[k]));
    }
  }
};

export const Formats = {
  todayIso() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  },
  epochDay() {
    const d = new Date();
    const utc = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
    return Math.floor(utc / 86400000);
  },
  niceDate(iso) {
    try {
      const [y, m, d] = iso.split("-").map(Number);
      const dt = new Date(y, m - 1, d);
      return dt.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
    } catch {
      return iso;
    }
  },
  monthTitle(year, month1) {
    return new Date(year, month1 - 1, 1).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
  },
  uid() {
    return Date.now().toString(36) + Math.floor(Math.random() * 1600000).toString(36);
  },
  fmtNum(n) {
    return Number(n || 0).toLocaleString("en-US");
  },
  esc(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  },
  csvForLog(log) {
    const cols = ["date", "type", "dept", "title", "role", "by", "notes"];
    const cell = (v) => {
      const s = String(v ?? "");
      const safe = s.length && ["=", "+", "-", "@"].includes(s[0]) ? "'" + s : s;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const lines = [cols.join(",")];
    for (const e of log) lines.push(cols.map((c) => cell(e[c])).join(","));
    return "\uFEFF" + lines.join("\r\n");
  },
  icsForDuties(duties, leadMins = 120) {
    const clean = (s) => String(s ?? "").replace(/([\\;,])/g, "\\$1").replace(/\n/g, " ");
    const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
    const mins = Math.max(15, Number(leadMins) || 120);
    const trigger = mins % 60 === 0 ? `-PT${mins / 60}H` : `-PT${mins}M`;
    const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Internify//EN"];
    for (const d of duties) {
      if (!d.date || !/^\d{4}-\d{2}-\d{2}$/.test(d.date)) continue;
      const day = d.date.replace(/-/g, "");
      const dt = new Date(d.date + "T00:00:00");
      dt.setDate(dt.getDate() + 1);
      const next = `${dt.getFullYear()}${String(dt.getMonth() + 1).padStart(2, "0")}${String(dt.getDate()).padStart(2, "0")}`;
      let from = `${day}T080000`;
      let to = `${day}T200000`;
      if (d.shift === "Night") { from = `${day}T200000`; to = `${next}T080000`; }
      else if (d.shift === "24 hour") { from = `${day}T080000`; to = `${next}T080000`; }
      const summary = clean(`${d.shift || "Day"} duty${d.place ? ", " + d.place : ""}`);
      lines.push(
        "BEGIN:VEVENT",
        `UID:${d.id}@ashintern`,
        `DTSTAMP:${stamp}`,
        `DTSTART:${from}`,
        `DTEND:${to}`,
        `SUMMARY:${summary}`,
        "BEGIN:VALARM",
        "ACTION:DISPLAY",
        "DESCRIPTION:Internify duty reminder",
        `TRIGGER:${trigger}`,
        "END:VALARM",
        "END:VEVENT"
      );
    }
    lines.push("END:VCALENDAR");
    return lines.join("\r\n");
  },
  downloadFile(name, mime, text) {
    const blob = new Blob([text], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
};
