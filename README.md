# Internify Web App (GitHub Pages)

Full web port of **Internify v1.6** by **AshCorp** with exact feature parity and a built-in **Download Android APK** button so students can install the Android app directly from the site.

## Features
- **Animated Splash Screen** — Cyan-to-navy gradient, spring-in Internify logo with pulse ring & shimmer glint, ECG pulse sweep, `INTERNIFY · CLINICAL PREP`, and AshCorp logo.
- **Responsive Study-Lamp Welcome Screen** — Works seamlessly in both **portrait** and **landscape**; asks for Name, College name, and Year (`1st`, `2nd`, `3rd`, `Final`, `Intern`, `Other`). Tap the lamp to toggle its light beam!
- **Home Dashboard** — Study streak, today's minutes, histories completed, Continue History card, **Diagnosis Finder** & **golden QBank** quick cards, **Download Android APK (`v1.19 · 2.2 MB`)** banner + install guide (including iOS Safari Add to Home Screen), icon-card **Other tools** section, weekly goal dots, Google Calendar reminder, Share, and **AshCorp branding footer with Instagram (`@ashcorp._`)**.
- **PWA & iOS Home Screen Support** — Includes `manifest.json` (fixed `192x192` & `512x512` `any`/`maskable` icons), dedicated `180x180` `apple-touch-icon.png`, iOS standalone meta tags, safe-area top/bottom padding, and an offline-ready `sw.js` service worker.
- **Guided History Taking (EN / HI / MR) + Diagnostic Engine (`Diagnova v2.0`)** — Complete Devanagari Hindi & Roman Marathi translations across all **947 `trDict` entries**, `opening`, `kb.findings`, and cards. Calibrated client-side ML engine (`js/ml_engine.js`, weights in `data/dx_model.json`, trained with `scripts/train_dx_model.py`) over **559 condition entries (554 unique diseases), 629 findings, 178 complaints, and 48 urgent red flags**. Features IDF-aware MAP Naive Bayes + label-smoothed contrastive softmax logistic regression + temperature scaling (`T=0.80`), semantic finding aliases, disease-name probability pooling, live Shannon Entropy / Expected Information Gain (`EIG`) questioning, and side-by-side classic comparison.
- **Diagnosis Finder (`#dx`)** — Standalone fast tool to select complaints, age, sex, and Yes/No findings and watch calibrated probabilities update in real time.
- **QBank (Premium Locked · Multi-Pack Importer)** — No paid QBank data is bundled in the site or APK. Students purchase QBank dataset packs (`.zip` or `.json`) directly and import them inside the app to unlock subjects, PYQs, custom modules (5/10/25/50 Qs), wrong-questions bank, performance tracking, Question of the Day, and image explanations. Includes `scripts/build_qbank_pack.py` to package any QBank folder into a sellable `.zip`.
- **100 Virtual Patients (100 Unique Diagnoses)** — Indian OPD/ward/casualty scenarios, predefined categorized question buttons, optional Hinglish free-text input, Random & Mix-and-Match generator, diagnosis MCQ, presentation notes.
- **Clinical Exams** — 5 systemic checklists with live stopwatch and normal presentation templates.
- **15 Bedside Calculators** — Searchable (BMI Asian cut-offs, BSA, eGFR CKD-EPI 2021, CrCl, Ca, Na, Anion gap, MAP, Fluids, Drip rate, Parkland, GCS, CURB-65, EDD, Child weight).
- **Diary (Logbook & Duty)** — Case/procedure/learning-point logbook with **CSV export** (formula-injection safe) and monthly duty calendar with postings, attendance %, and **.ics calendar export**.
- **Profile & Backup** — Hero card with live stats, Year dropdown (`Other` included), Light/Dark mode toggle, JSON backup/restore **100% compatible with the Android app**, and direct APK download + SHA-256 verification.

## Deploy to GitHub Pages (2 minutes, zero build step)
1. Create a new GitHub repository (e.g., `internify`).
2. Push this entire folder's contents to the `main` branch:
   ```bash
   git add .
   git commit -m "Deploy Internify web app v1.6 with APK download"
   git branch -M main
   git remote add origin https://github.com/<your-username>/internify.git
   git push -u origin main
   ```
3. In GitHub, open **Settings → Pages → Build and deployment**:
   - **Source:** `Deploy from a branch`
   - **Branch:** `main` / `/ (root)`
   - Click **Save**.
4. Your site will be live at `https://<your-username>.github.io/internify/` — and students can download and install `downloads/Internify.apk` directly from the site!

## Updating the APK Later
Replace `downloads/Internify.apk` with a newer signed build, bump `versionCode` / `versionName` / `sha256` in `version.json` (which triggers automatic notifications in installed Android apps), and update `APK_VERSION`, `APK_SIZE`, and `APK_SHA256` at the top of `js/app.js`.
