// Unified data definitions & lazy JSON loaders matching AppData.kt
const roundDec = (x, d = 1) => {
  const p = Math.pow(10, d);
  const r = Math.round(x * p) / p;
  return d === 0 || Number.isInteger(r) ? String(Math.trunc(r)) : String(r);
};

export const YEAR_OPTIONS = [
  { id: "1st MBBS", label: "1st Year MBBS" },
  { id: "2nd MBBS", label: "2nd Year MBBS" },
  { id: "3rd MBBS part 1", label: "3rd Year MBBS" },
  { id: "Final MBBS", label: "Final Year MBBS" },
  { id: "Intern", label: "Intern" },
  { id: "Other", label: "Other" }
];

export const EXAMS = [
  {
    id: "general", name: "General physical",
    groups: [
      ["Before you start", ["Wash hands, introduce yourself, take consent", "Good light, adequate exposure, chaperone when needed"]],
      ["General", ["Consciousness, orientation, build and nourishment", "Height, weight, BMI"]],
      ["Signs", ["Pallor", "Icterus", "Cyanosis", "Clubbing", "Lymphadenopathy", "Pedal oedema"]],
      ["Vitals", ["Pulse: rate, rhythm, volume, character, all peripheral pulses", "Blood pressure, both arms", "Respiratory rate and type", "Temperature, SpO2", "JVP"]]
    ],
    present: "Patient is conscious, cooperative and oriented, moderately built and nourished. There is no pallor, icterus, cyanosis, clubbing, lymphadenopathy or oedema. Pulse __/min, regular, normal volume. BP __/__ mmHg in the right arm, supine. RR __/min. Afebrile. JVP not raised."
  },
  {
    id: "cvs", name: "Cardiovascular",
    groups: [
      ["Inspection", ["Shape of precordium, scars", "Apical impulse", "Other pulsations: parasternal, epigastric, suprasternal"]],
      ["Palpation", ["Locate apex beat and its character", "Parasternal heave", "Thrills in all areas", "Palpable P2"]],
      ["Percussion", ["Left and right heart borders"]],
      ["Auscultation", ["Mitral, tricuspid, aortic, pulmonary, Erb's areas", "S1, S2 and splitting", "Added sounds: S3, S4, click, snap", "Murmur: timing, grade, pitch, radiation, posture, respiration", "Lung bases for crepitations"]]
    ],
    present: "On inspection the precordium is normal. Apex beat is in the left 5th intercostal space, half an inch medial to the midclavicular line. No heave or thrill. S1 and S2 heard normally in all areas. No added sounds or murmurs."
  },
  {
    id: "rs", name: "Respiratory",
    groups: [
      ["Inspection", ["Upper airway", "Shape and symmetry of chest", "Position of trachea and apex", "Movements, accessory muscles, scars"]],
      ["Palpation", ["Confirm trachea and apex", "Chest expansion", "Vocal fremitus, area by area"]],
      ["Percussion", ["Compare both sides: front, axilla, back", "Liver and cardiac dullness"]],
      ["Auscultation", ["Breath sounds: intensity and type", "Added sounds: crepitations, wheeze, rub", "Vocal resonance"]]
    ],
    present: "Trachea is central. Chest is bilaterally symmetrical and moves equally. Percussion note is resonant. Normal vesicular breath sounds are heard equally on both sides with no added sounds. Vocal resonance is normal."
  },
  {
    id: "abdomen", name: "Abdomen",
    groups: [
      ["Inspection", ["Shape, flanks, umbilicus", "Movement with respiration", "Scars, sinuses, veins, visible peristalsis", "Hernial orifices with cough"]],
      ["Palpation", ["Warm hands; watch the face; painful area last", "Superficial: tenderness, guarding, rigidity", "Deep: mass", "Liver, spleen, kidneys"]],
      ["Percussion", ["Liver span", "Shifting dullness or fluid thrill"]],
      ["Auscultation", ["Bowel sounds", "Bruit"]],
      ["Complete the examination", ["External genitalia", "Offer per rectal examination"]]
    ],
    present: "Abdomen is scaphoid, umbilicus central and inverted, all quadrants move with respiration. Soft and non-tender. No organomegaly or mass. No free fluid. Bowel sounds heard. Hernial orifices are free."
  },
  {
    id: "cns", name: "Nervous system",
    groups: [
      ["Higher functions", ["Consciousness (GCS), orientation", "Memory, speech, handedness"]],
      ["Cranial nerves", ["I to VI", "VII to XII"]],
      ["Motor", ["Bulk", "Tone", "Power, MRC grade", "Superficial and deep reflexes, plantar", "Involuntary movements"]],
      ["Sensory", ["Pain, temperature, touch", "Vibration, joint position", "Cortical sensations"]],
      ["Cerebellum and gait", ["Finger-nose, heel-shin, dysdiadochokinesia", "Gait, Romberg"]],
      ["Also check", ["Signs of meningeal irritation", "Skull and spine"]]
    ],
    present: "Conscious, oriented, with normal speech. Cranial nerves intact. Bulk, tone and power are normal in all limbs. Deep tendon reflexes 2+ and plantars flexor bilaterally. Sensations intact. No cerebellar signs or signs of meningeal irritation."
  }
];

const SEX_OPTS = [["m", "Male"], ["f", "Female"]];

export const CALCS = [
  {
    id: "bmi", name: "Body mass index", note: "Asian Indian cut-offs: normal 18.5–22.9, overweight 23–24.9, obese 25 or more.",
    fields: [{ type: "number", id: "wt", label: "Weight (kg)" }, { type: "number", id: "ht", label: "Height (cm)" }],
    run: (v) => {
      const b = Number(v.wt) / Math.pow(Number(v.ht) / 100, 2);
      const br = Math.round(b * 10) / 10;
      const cat = br < 18.5 ? "Underweight" : br < 23 ? "Normal" : br < 25 ? "Overweight" : "Obese";
      return [`BMI ${roundDec(br)} kg/m²`, cat];
    }
  },
  {
    id: "bsa", name: "Body surface area", note: "Mosteller formula.",
    fields: [{ type: "number", id: "wt", label: "Weight (kg)" }, { type: "number", id: "ht", label: "Height (cm)" }],
    run: (v) => [`BSA ${roundDec(Math.sqrt(Number(v.ht) * Number(v.wt) / 3600), 2)} m²`]
  },
  {
    id: "egfr", name: "eGFR (CKD-EPI 2021)", note: "Adults only. Not valid when creatinine is changing quickly.",
    fields: [
      { type: "number", id: "age", label: "Age (years)" },
      { type: "choice", id: "sex", label: "Sex", options: SEX_OPTS },
      { type: "number", id: "cr", label: "Serum creatinine (mg/dL)" }
    ],
    run: (v) => {
      const f = v.sex === "f";
      const x = Number(v.cr) / (f ? 0.7 : 0.9);
      const g = 142 * Math.pow(Math.min(x, 1), f ? -0.241 : -0.302) * Math.pow(Math.max(x, 1), -1.2) * Math.pow(0.9938, Number(v.age)) * (f ? 1.012 : 1);
      const cat = g >= 90 ? "G1" : g >= 60 ? "G2" : g >= 45 ? "G3a" : g >= 30 ? "G3b" : g >= 15 ? "G4" : "G5";
      return [`eGFR ${Math.round(g)} mL/min/1.73m²`, `Category ${cat}`];
    }
  },
  {
    id: "crcl", name: "Creatinine clearance", note: "Cockcroft-Gault. Often used for drug dose adjustment.",
    fields: [
      { type: "number", id: "age", label: "Age (years)" },
      { type: "choice", id: "sex", label: "Sex", options: SEX_OPTS },
      { type: "number", id: "wt", label: "Weight (kg)" },
      { type: "number", id: "cr", label: "Serum creatinine (mg/dL)" }
    ],
    run: (v) => {
      const crcl = (140 - Number(v.age)) * Number(v.wt) / (72 * Number(v.cr)) * (v.sex === "f" ? 0.85 : 1);
      return [`CrCl ${Math.round(crcl)} mL/min`];
    }
  },
  {
    id: "calcium", name: "Corrected calcium", note: "Ca + 0.8 × (4 − albumin). Measure ionised calcium if critically ill.",
    fields: [{ type: "number", id: "ca", label: "Total calcium (mg/dL)" }, { type: "number", id: "alb", label: "Albumin (g/dL)" }],
    run: (v) => [`Corrected calcium ${roundDec(Number(v.ca) + 0.8 * (4 - Number(v.alb)))} mg/dL`]
  },
  {
    id: "sodium", name: "Corrected sodium", note: "Adds 1.6 mmol/L for every 100 mg/dL of glucose above 100.",
    fields: [{ type: "number", id: "na", label: "Sodium (mmol/L)" }, { type: "number", id: "glu", label: "Glucose (mg/dL)" }],
    run: (v) => [`Corrected sodium ${roundDec(Number(v.na) + 1.6 * Math.max(0, Number(v.glu) - 100) / 100)} mmol/L`]
  },
  {
    id: "aniongap", name: "Anion gap", note: "Na − (Cl + HCO3). Usual range about 8–12; check your lab.",
    fields: [{ type: "number", id: "na", label: "Sodium (mmol/L)" }, { type: "number", id: "cl", label: "Chloride (mmol/L)" }, { type: "number", id: "hco", label: "Bicarbonate (mmol/L)" }],
    run: (v) => [`Anion gap ${roundDec(Number(v.na) - Number(v.cl) - Number(v.hco))} mmol/L`]
  },
  {
    id: "map", name: "Mean arterial pressure", note: "(SBP + 2 × DBP) ÷ 3.",
    fields: [{ type: "number", id: "s", label: "Systolic (mmHg)" }, { type: "number", id: "d", label: "Diastolic (mmHg)" }],
    run: (v) => [`MAP ${Math.round((Number(v.s) + 2 * Number(v.d)) / 3)} mmHg`]
  },
  {
    id: "fluids", name: "Maintenance fluids", note: "Holliday-Segar. A starting estimate, not for neonates, renal or cardiac failure.",
    fields: [{ type: "number", id: "wt", label: "Weight (kg)" }],
    run: (v) => {
      const w = Number(v.wt);
      const day = w <= 10 ? w * 100 : w <= 20 ? 1000 + (w - 10) * 50 : 1500 + (w - 20) * 20;
      return [`${Math.round(day)} mL in 24 hours`, `${Math.round(day / 24)} mL/hour`];
    }
  },
  {
    id: "drip", name: "IV drip rate", note: "Check the drop factor printed on the IV set.",
    fields: [
      { type: "number", id: "vol", label: "Volume (mL)" },
      { type: "number", id: "hr", label: "Over (hours)" },
      { type: "choice", id: "df", label: "Drop factor", options: [["20", "20 drops/mL"], ["15", "15 drops/mL"], ["60", "60 drops/mL (microdrip)"]] }
    ],
    run: (v) => {
      const vol = Number(v.vol), hr = Number(v.hr), df = Number(v.df);
      return [`${Math.round(vol * df / (hr * 60))} drops per minute`, `${Math.round(vol / hr)} mL/hour`];
    }
  },
  {
    id: "parkland", name: "Burns fluid (Parkland)", note: "4 mL × kg × %TBSA, second and third degree burns. Time counts from the burn. Titrate to urine output.",
    fields: [{ type: "number", id: "wt", label: "Weight (kg)" }, { type: "number", id: "tb", label: "Burnt area (% TBSA)" }],
    run: (v) => {
      const t = 4 * Number(v.wt) * Number(v.tb);
      return [`${Math.round(t)} mL Ringer lactate in 24 hours`, `${Math.round(t / 2)} mL in first 8 hours`, `${Math.round(t / 2)} mL in next 16 hours`];
    }
  },
  {
    id: "gcs", name: "Glasgow coma scale", note: "Record as E, V, M separately. Intubated patients: write VT.",
    fields: [
      { type: "choice", id: "e", label: "Eye opening", options: [["4", "4 Spontaneous"], ["3", "3 To speech"], ["2", "2 To pain"], ["1", "1 None"]] },
      { type: "choice", id: "vv", label: "Verbal", options: [["5", "5 Oriented"], ["4", "4 Confused"], ["3", "3 Words"], ["2", "2 Sounds"], ["1", "1 None"]] },
      { type: "choice", id: "m", label: "Motor", options: [["6", "6 Obeys"], ["5", "5 Localises"], ["4", "4 Withdraws"], ["3", "3 Flexion"], ["2", "2 Extension"], ["1", "1 None"]] }
    ],
    run: (v) => {
      const e = Number(v.e), vv = Number(v.vv), m = Number(v.m);
      return [`GCS ${e + vv + m} / 15`, `E${e} V${vv} M${m}`];
    }
  },
  {
    id: "curb", name: "CURB-65", note: "Severity in community acquired pneumonia. Use with clinical judgement.",
    fields: [
      { type: "check", id: "c", label: "New confusion" },
      { type: "check", id: "u", label: "Urea above 42 mg/dL (7 mmol/L)" },
      { type: "check", id: "r", label: "Respiratory rate 30 or more" },
      { type: "check", id: "b", label: "SBP below 90 or DBP 60 or less" },
      { type: "check", id: "a", label: "Age 65 or more" }
    ],
    run: (v) => {
      const s = ["c", "u", "r", "b", "a"].filter((k) => v[k] === "1").length;
      const risk = s <= 1 ? "Low risk" : s === 2 ? "Moderate: consider admission" : "Severe: admit, consider ICU";
      return [`Score ${s} / 5`, risk];
    }
  },
  {
    id: "edd", name: "EDD and gestational age", note: "Naegele rule, assumes a 28 day cycle. Confirm with early scan.",
    fields: [{ type: "date", id: "lmp", label: "First day of last period" }],
    run: (v) => {
      const lmp = new Date(v.lmp + "T00:00:00");
      const edd = new Date(lmp.getTime() + 280 * 86400000);
      const today = new Date(); today.setHours(0, 0, 0, 0);
      const days = Math.round((today - lmp) / 86400000);
      const eddStr = edd.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
      const ga = days >= 0 && days <= 308 ? `Today: ${Math.floor(days / 7)} weeks ${days % 7} days` : "LMP is outside a current pregnancy";
      return [`EDD ${eddStr}`, ga];
    }
  },
  {
    id: "childwt", name: "Child weight estimate", note: "Use only when the child cannot be weighed.",
    fields: [{ type: "number", id: "age", label: "Age" }, { type: "choice", id: "unit", label: "Age is in", options: [["y", "Years (1–12)"], ["m", "Months (3–11)"]] }],
    run: (v) => {
      const a = Number(v.age);
      if (v.unit === "m") {
        return a >= 3 && a < 12 ? [`About ${roundDec((a + 9) / 2)} kg`] : ["Enter 3 to 11 months"];
      }
      if (a >= 1 && a <= 6) return [`About ${roundDec(a * 2 + 8)} kg`];
      if (a > 6 && a <= 12) return [`About ${roundDec((a * 7 - 5) / 2)} kg`];
      return ["Enter 1 to 12 years"];
    }
  }
];

export const YEARS = {
  "1st MBBS": { line: "Normal findings and history basics first.", exams: ["general", "cvs", "rs"], cases: ["breathless", "chestpain", "cough"], calcs: ["bmi", "bsa", "map", "gcs"] },
  "2nd MBBS": { line: "Ward postings: history and systemic examination.", exams: ["general", "cvs", "rs", "abdomen"], cases: ["breathless", "chestpain", "cough", "abdomen"], calcs: ["bmi", "map", "drip", "gcs", "crcl"] },
  "3rd MBBS part 1": { line: "Wider postings, including obstetrics and paediatrics.", exams: ["general", "rs", "cvs", "abdomen"], cases: ["cough", "abdomen", "diarrhoea", "pregnancy"], calcs: ["edd", "childwt", "fluids", "curb", "bmi"] },
  "Final MBBS": { line: "Long cases, short cases and every system.", exams: EXAMS.map((e) => e.id), cases: ["breathless", "chestpain", "cough", "abdomen", "diarrhoea", "pregnancy"], calcs: ["egfr", "aniongap", "calcium", "sodium", "curb", "edd", "fluids"] },
  "Intern": { line: "Duties, logbook and bedside numbers first.", exams: ["general", "cns", "abdomen"], cases: ["breathless", "chestpain", "cough", "abdomen", "diarrhoea", "pregnancy"], calcs: ["fluids", "drip", "parkland", "gcs", "edd", "childwt"] },
  "Other": { line: "All systems, cases and bedside tools.", exams: EXAMS.map((e) => e.id), cases: ["breathless", "chestpain", "cough", "abdomen", "diarrhoea", "pregnancy"], calcs: ["bmi", "map", "egfr", "fluids", "gcs", "edd"] }
};

export const AppData = {
  historyDb: null,
  dxModel: null,
  patients: [],
  depts: [],
  settings: ["OPD", "Ward", "Casualty"],
  allTags: [],

  async init() {
    const [hRes, pRes, mRes] = await Promise.all([
      fetch("data/history.json").then((r) => r.json()),
      fetch("data/patients.json").then((r) => r.json()),
      fetch("data/dx_model.json").then((r) => (r.ok ? r.json() : null)).catch(() => null)
    ]);
    this.historyDb = hRes;
    this.patients = pRes.patients || [];
    this.dxModel = mRes;

    const deptOrder = [
      "Medicine", "Respiratory", "Infectious", "GI", "Surgery",
      "Neurology", "Endocrine/Renal", "Paediatrics", "OBG", "ENT/Eye", "Skin", "Psych/Tox"
    ];
    const present = new Set(this.patients.map((x) => x.dept));
    this.depts = deptOrder.filter((d) => present.has(d)).concat([...present].filter((d) => !deptOrder.includes(d)).sort());
    this.settings = ["OPD", "Ward", "Casualty"].filter((s) => this.patients.some((x) => x.setting === s));

    const tagCounts = {};
    this.patients.forEach((p) => (p.tags || []).forEach((t) => { tagCounts[t] = (tagCounts[t] || 0) + 1; }));
    this.allTags = Object.entries(tagCounts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map((x) => x[0]);
  },

  filterCases(dept = "All", setting = "All", tag = "All", query = "") {
    const q = query.trim().toLowerCase();
    return this.patients.filter((c) => {
      if (dept !== "All" && c.dept !== dept) return false;
      if (setting !== "All" && c.setting !== setting) return false;
      if (tag !== "All" && !(c.tags || []).includes(tag)) return false;
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        c.who.toLowerCase().includes(q) ||
        c.dept.toLowerCase().includes(q) ||
        c.setting.toLowerCase().includes(q) ||
        (c.tags || []).some((t) => t.toLowerCase().includes(q))
      );
    });
  },

  pickRandomCase(pool, practicedIds, excludeId = null) {
    if (!pool.length) return null;
    const fresh = pool.filter((c) => !practicedIds.has(c.id) && c.id !== excludeId);
    if (fresh.length) return fresh[Math.floor(Math.random() * fresh.length)];
    const others = pool.filter((c) => c.id !== excludeId);
    return others.length ? others[Math.floor(Math.random() * others.length)] : pool[Math.floor(Math.random() * pool.length)];
  },

  matchQuestion(c, text) {
    const cleaned = " " + text.toLowerCase().replace(/[^a-z0-9]+/g, " ") + " ";
    let best = [];
    let top = 0;
    const stop = new Set(["have", "been", "with", "your", "that", "this", "from", "what", "when", "does", "they", "them", "some", "more", "about", "there", "before", "after"]);
    c.questions.forEach((q, i) => {
      let score = (q.keywords || []).reduce((acc, w) => {
        const key = w.replace(/\s*\?$/, " ").toLowerCase();
        return acc + (key.trim() && cleaned.includes(" " + key) ? key.trim().length : 0);
      }, 0);
      if (score === 0) {
        const words = [...new Set((q.label + " " + q.ask).toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !stop.has(w)))];
        score = words.reduce((acc, w) => acc + (cleaned.includes(" " + w) ? w.length : 0), 0);
      }
      if (score > top) { top = score; best = [i]; }
      else if (score > 0 && score === top) best.push(i);
    });
    return best;
  }
};
