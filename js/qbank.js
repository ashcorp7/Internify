// QBank page — Premium coming soon placeholder for the web app

export function renderQBank(root, _subId, ctx) {
  root.innerHTML = `
    <div class="page-head">
      <h1>QBank</h1>
      <p>Practice MCQs, PYQs &amp; custom modules</p>
    </div>

    <div class="card accent" style="padding:26px 20px;text-align:center;">
      <span class="badge solid" style="margin-bottom:12px;letter-spacing:0.08em;">PREMIUM · COMING SOON</span>
      <h2 style="margin:6px 0 8px;font-size:24px;font-weight:800;letter-spacing:-0.02em;">QBank is coming in Premium</h2>
      <p class="small muted" style="max-width:440px;margin:0 auto 18px;line-height:1.55;">
        We&rsquo;re preparing a dedicated Premium QBank experience for the web app. Until launch, all clinical history taking, virtual patients, exams, calculators, diary, and duty roster remain completely free here.
      </p>

      <div class="card plain" style="text-align:left;max-width:460px;margin:0 auto 18px;">
        <div class="tiny muted" style="font-weight:700;letter-spacing:0.06em;margin-bottom:8px;">PLANNED FOR PREMIUM</div>
        <div class="check-item" style="cursor:default;"><span>•</span><span>Subject-wise &amp; chapter-wise MBBS MCQ banks</span></div>
        <div class="check-item" style="cursor:default;"><span>•</span><span>Previous Year Questions (PYQs) &amp; image explanations</span></div>
        <div class="check-item" style="cursor:default;"><span>•</span><span>Custom module builder (5 / 10 / 25 / 50 Qs) with randomizer</span></div>
        <div class="check-item" style="cursor:default;"><span>•</span><span>Wrong-questions bank, accuracy tracking &amp; daily Question of the Day</span></div>
      </div>

      <div class="grid-2" style="max-width:460px;margin:0 auto;">
        <button id="qb-go-pts" class="btn btn-primary">Virtual patients</button>
        <button id="qb-go-hx" class="btn btn-outline">History taking</button>
      </div>
    </div>

    <div class="card row" style="margin-top:12px;flex-wrap:wrap;gap:10px;">
      <div class="flex-1">
        <strong style="font-size:15px;display:block;">Want to keep practicing right now?</strong>
        <span class="small muted">Run through 100 virtual OPD &amp; ward cases or guided EN / HI / MR histories.</span>
      </div>
      <button id="qb-go-exam" class="btn btn-outline btn-sm">Clinical exams</button>
    </div>
  `;

  root.querySelector("#qb-go-pts").onclick = () => ctx.navigate("patients", "");
  root.querySelector("#qb-go-hx").onclick = () => ctx.navigate("history", "");
  root.querySelector("#qb-go-exam").onclick = () => ctx.navigate("exam", "");
}
