/* ===== coord.js — «طلب جديد للشركة»: منسّق يوزّع الطلب على الفريق وينفّذه بسلاسل تسليم ===== */
(function () {
  const App = (window.App = window.App || {});
  const esc = (s) => App.esc(s);
  const $$ = (sel, root) => Array.prototype.slice.call((root || document).querySelectorAll(sel));

  App.coord = { draft: '', campaign: false, brand: false, plan: null, running: false, status: '', err: '', result: null, image: null };
  App.coordImages = {};

  const deptName = (id) => {
    const d = (App.state.departments || []).find((x) => x.id === id);
    return d ? d.name : 'بدون قسم';
  };

  App.coordinatorPrompt = function (req) {
    const roster = App.state.people.map((p) => '- ' + p.name + ' — ' + (p.role || '') + ' — قسم: ' + deptName(p.deptId)).join('\n');
    const hints = [];
    if (App.coord.campaign) hints.push('صاحب الاستوديو حدّد إن ده حملة تسويقية: لازم فيها محتوى + تصميم + إعلانات.');
    if (App.coord.brand) hints.push('صاحب الاستوديو حدّد إن ده هوية بصرية: لازم فيها تصميم + محتوى يشرح الهوية.');
    if (App.coord.image) hints.push('مرفق مع الطلب صورة للمنتج، خدها في الحسبان في الخطة.');
    return [
      'أنت منسّق فريق A.S. Creative Studio: استوديو تصميم بالذكاء الاصطناعي في مصر (سوشيال ميديا، إعلانات جاهزة من صورة المنتج، ريتوش قبل/بعد، فيديو قصير).',
      'الفريق المتاح:',
      roster,
      '',
      'الطلب من صاحب الاستوديو: "' + req + '"',
      hints.join(' '),
      'مهمتك: تختار خطة تنفيذ من الفريق كله بالترتيب.',
      'لو الطلب مخرج واحد: خطة من مهمة واحدة بسلسلة 2 إلى 4 أشخاص مرتبين (اللي بيبدأ، اللي بيراجع ويحسّن، اللي بيسلّم).',
      'لو الطلب محتاج تخصصات متوازية: 2 إلى 3 مهام، كل واحدة بسلسلة، ومهمة أخيرة عنوانها يبدأ بـ«تجميع:» بتجمع شغل الكل.',
      'استخدم أسماء الفريق بالحرف زي ما هي مكتوبة. ممنوع تخترع أسماء أو تستخدم حد مش في القايمة. متكررش نفس الشخص في سلسلة واحدة.',
      'رجّع JSON بس، من غير أي كلام قبله أو بعده، بالشكل ده بالظبط:',
      '{"summary":"سطر واحد يوصف الخطة","tasks":[{"title":"عنوان المهمة","output":"المخرج المطلوب في سطر","chain":["اسم1","اسم2"]}]}'
    ].filter(Boolean).join('\n');
  };

  App.coordParse = function (text) {
    let s = String(text || '').replace(/```json/gi, '').replace(/```/g, '');
    const a = s.indexOf('{'), b = s.lastIndexOf('}');
    if (a < 0 || b <= a) return null;
    let raw = s.slice(a, b + 1);
    let obj = null;
    try { obj = JSON.parse(raw); } catch (e) { try { obj = JSON.parse(raw.replace(/,\s*([}\]])/g, '$1')); } catch (e2) { return null; } }
    if (!obj || !Array.isArray(obj.tasks)) return null;
    const byName = (n) => {
      const t = String(n || '').trim();
      if (!t) return '';
      const exact = App.state.people.find((x) => x.name === t);
      if (exact) return exact.id;
      const loose = App.state.people.find((x) => t.indexOf(x.name) > -1 || x.name.indexOf(t) > -1);
      return loose ? loose.id : '';
    };
    const tasks = obj.tasks.map((it) => {
      const ids = (it.chain || []).map(byName).filter((v, i, arr) => v && arr.indexOf(v) === i);
      return { title: String(it.title || '').trim(), output: String(it.output || '').trim(), ids: ids.slice(0, 4) };
    }).filter((it) => it.title && it.ids.length >= 2).slice(0, 3);
    if (!tasks.length) return null;
    return { summary: String(obj.summary || '').trim(), tasks: tasks };
  };

  function setStatus(msg, isErr) {
    App.coord.status = msg || '';
    App.coord.err = isErr ? (msg || '') : '';
    renderCoord();
  }

  App.coordSuggest = async function () {
    const req = (App.coord.draft || '').trim();
    const img = App.coord.image || null;
    if (req.length < 4) { setStatus('اكتب الطلب الأول (سطر واحد يكفي).', true); return; }
    if (App.coord.running) return;
    App.coord.plan = null; App.coord.result = null; App.coord.err = '';
    App.coord.status = 'المنسّق بيقرا الطلب ويختار الفريق…';
    renderCoord();
    try {
      const out = await App.geminiCall(App.coordinatorPrompt(req), {
        maxTokens: 1200,
        image: img,
        onStatus: (m) => setStatus('المنسّق بيقرا الطلب… ' + m)
      });
      const plan = App.coordParse(out);
      if (!plan) { setStatus('جيمناي رجّع خطة بصيغة مش مفهومة. جرّب «اقترح تاني».', true); App.coord.raw = String(out).slice(0, 600); renderCoord(); return; }
      plan.request = req;
      App.coord.plan = plan;
      App.coord.status = '';
      renderCoord();
    } catch (e) {
      setStatus(App.gemErrMsg(e), true);
    }
  };

  App.combinePrompt = function (mgr, req, parts) {
    return [
      'أنت ' + mgr.name + ' — ' + (mgr.role || '') + ' في A.S. Creative Studio.',
      'صاحب الاستوديو طلب: "' + req + '"',
      'الفريق قسّم الطلب على مهام، وده اللي كل واحد سلّمه:',
      parts.map((p, i) => (i + 1) + ') ' + p.title + ':\n' + String(p.text || '').slice(0, 1800)).join('\n\n'),
      'اكتب ملخص تنفيذي واحد للفريق بالمصري: إيه اللي اتعمل، والمخرج الموحّد اللي صاحب الاستوديو يراجعه، والخطوة الجاية. من غير أسئلة.'
    ].join('\n');
  };

  App.runPlan = async function (resume) {
    if (App.coord.running) return;
    if (!resume && !App.coord.plan) return;
    const plan = App.coord.plan;
    App.coord.running = true; App.coord.result = null; App.coord.err = ''; App.coord.stopped = false;
    let made = [];
    let startAt = 0;
    try {
      if (resume && App.coord.pending && App.coord.pending.length) {
        made = App.coord.pending;
        startAt = App.coord.idx || 0;
      }
      if (!made.length) for (const item of plan.tasks) {
        const first = App.person(item.ids[0]);
        const t = App.addTask({ title: item.title, project: 'طلب الشركة', ownerId: first.id, deptId: first.deptId, output: item.output || plan.request, status: 'new' });
        t.coordRequest = plan.request;
        if (App.coord.image) App.coordImages[t.id] = App.coord.image;
        t.coordSummary = plan.summary;
        made.push({ id: t.id, ids: item.ids, title: item.title });
      }
      App.coord.pending = made;
      App.save();
      App.renderAll();
      for (let k = startAt; k < made.length; k++) {
        const m = made[k];
        setStatus('بشتغل: ' + (k + 1) + ' من ' + made.length + ' — ' + m.title);
        await App.runChain(m.id, m.ids, false);
        const t = App.task(m.id);
        if (!t || t.status !== 'review') {
          App.coord.idx = k;
          App.coord.stopped = true;
          setStatus('وقفت عند «' + m.title + '». اللي خلص متحفوظ في اللوحة — دوس «كمّل الخطة» أو كمّل من بطاقة المهمة.', true);
          App.coord.running = false;
          App.renderAll();
          return;
        }
      }
      const parts = made.map((m) => {
        const t = App.task(m.id);
        const hs = (t.handovers || []).filter((h) => /^سلسلة/.test(h.note || ''));
        return { title: m.title, text: hs.length ? hs[hs.length - 1].delivered : '' };
      });
      let combine = '';
      if (made.length > 1) {
        const mgr = App.state.people.find((p) => /مدير/.test(p.role || '')) || App.person(made[0].ids[0]);
        setStatus('بجمّع شغل الفريق في ملخص واحد…');
        if (App.officeMark) App.officeMark(mgr.id, true, 'بيجمّع الشغل…');
        try {
          combine = await App.geminiCall(App.combinePrompt(mgr, plan.request, parts), { maxTokens: 1400, onStatus: (m) => setStatus('بجمّع شغل الفريق… ' + m) });
        } catch (e) {
          if (App.officeMark) App.officeMark(mgr.id, false);
          setStatus('المهام خلصت كلها، بس التجميع وقف: ' + App.gemErrMsg(e), true);
          App.coord.running = false;
          renderCoord();
          return;
        }
        if (App.officeMark) App.officeMark(mgr.id, false);
        const ct = App.addTask({ title: 'تجميع: ' + (plan.summary || plan.request).slice(0, 70), project: 'طلب الشركة', ownerId: mgr.id, deptId: mgr.deptId, output: 'ملخص تنفيذي واحد للفريق' });
        App.addHandover(ct.id, { fromPersonId: mgr.id, toPersonId: '', fromDeptId: mgr.deptId, toDeptId: mgr.deptId, nextOwnerId: '', delivered: combine, auto: false, note: 'سلسلة تسليم — تجميع نهائي بانتظار مراجعتك' });
        App.moveTask(ct.id, 'review');
        App.save();
      }
      App.coord.result = { tasks: made, combine: combine };
      App.coord.pending = null; App.coord.idx = 0; App.coord.stopped = false;
      App.coord.status = '';
      App.coord.running = false;
      App.renderAll();
      App.toast('الخطة خلصت، وكل المهام بانتظار مراجعتك');
    } catch (e) {
      App.coord.running = false;
      setStatus('حصل خطأ غير متوقع: ' + (e && e.message), true);
    }
  };

  function renderCoord() {
    const boxes = $$('[data-coord]');
    if (!boxes.length) return;
    const c = App.coord;
    const plan = c.plan;
    let html = '<div class="coord-head"><b>🏢 طلب جديد للشركة</b><span class="sub">اكتب الطلب مرة واحدة، والمنسّق يوزّعه على الفريق</span></div>' +
      '<textarea class="coord-ta" data-coord-input rows="2" placeholder="مثال: محتاج حملة إعلانية لمنتج عطر جديد، ٥ تصاميم ونصوص إعلانية، جاهزة الأسبوع الجاي">' + esc(c.draft) + '</textarea>' +
      '<div class="coord-opts">' +
      '<label><input type="checkbox" data-coord-campaign' + (c.campaign ? ' checked' : '') + '> حملة</label>' +
      '<label><input type="checkbox" data-coord-brand' + (c.brand ? ' checked' : '') + '> هوية بصرية</label>' +
      '<span class="sub">اختياري — يساعد المنسّق يختار الأقسام</span></div>' +
      '<div class="coord-img">' + (c.image
        ? '<img class="coord-thumb" src="' + esc(c.image.dataUrl) + '" alt="صورة الطلب"><span class="sub">صورة مرفقة: ' + esc(c.image.name || '') + '</span><button class="btn btn-sm" data-coord-img-clear>شيل الصورة</button>'
        : '<button class="btn btn-sm" data-coord-img-pick>📎 صورة للمنتج (اختياري)</button><input type="file" accept="image/*" data-coord-image hidden>') +
      '</div>';
    if (plan) {
      html += '<div class="coord-plan"><div class="sub" style="margin-bottom:6px">الخطة المقترحة' + (plan.summary ? ': ' + esc(plan.summary) : '') + '</div>' +
        plan.tasks.map((it, i) => '<div class="coord-task"><div class="coord-n">' + (i + 1) + '</div><div><b>' + esc(it.title) + '</b>' +
          (it.output ? '<div class="sub">' + esc(it.output) + '</div>' : '') +
          '<div class="coord-chain">' + it.ids.map((id, k) => '<span class="chip">' + (k + 1) + '. ' + esc(App.personName(id)) + ' · ' + esc((App.person(id) || {}).role || '') + '</span>').join('<span class="arrow">←</span>') + '</div></div></div>').join('') +
        '<div class="gem-actions"><button class="btn btn-primary btn-sm" data-coord-run>نفّذ الخطة</button>' +
        '<button class="btn btn-sm" data-coord-suggest>اقترح تاني</button>' +
        '<button class="btn btn-sm" data-coord-cancel>إلغاء</button></div></div>';
    } else {
      html += '<div class="gem-actions"><button class="btn btn-primary btn-sm" data-coord-suggest' + (c.running ? ' disabled' : '') + '>اقترح خطة الفريق</button></div>';
    }
    if (c.stopped && c.pending) html += '<div class="gem-actions"><button class="btn btn-primary btn-sm" data-coord-run-resume>كمّل الخطة</button><button class="btn btn-sm" data-coord-reset>طلب جديد</button></div>';
    if (c.status) html += '<div class="coord-status' + (c.err ? ' gem-err' : '') + '">' + (c.err ? '' : '<span class="gem-spin" aria-hidden="true"></span> ') + esc(c.status) + '</div>';
    if (c.result) {
      html += '<div class="coord-done"><b>خلصت الخطة.</b> كل المهام في «بانتظار المراجعة»:<ul>' +
        c.result.tasks.map((m) => '<li>' + esc(m.title) + ' — ' + esc(App.statusLabel((App.task(m.id) || {}).status || 'review')) + '</li>').join('') +
        '</ul><div class="gem-actions"><button class="btn btn-sm" data-coord-board>افتح اللوحة</button><button class="btn btn-sm" data-coord-reset>طلب جديد</button></div></div>';
    }
    html += '<p class="gem-note">مسودة جوه التطبيق بس: مفيش أي إرسال لأي حد، والمفتاح محفوظ في متصفحك. كل خطوة = طلب لجيمناي على الأقل، والخطة المجانية ليها حد يومي.</p>';
    boxes.forEach((b) => { b.innerHTML = html; });
  }
  App.renderCoord = renderCoord;

  document.addEventListener('input', (e) => {
    if (e.target.matches('[data-coord-input]')) {
      App.coord.draft = e.target.value;
      $$('[data-coord-input]').forEach((t) => { if (t !== e.target) t.value = e.target.value; });
    }
  });
  document.addEventListener('change', async (e) => {
    if (e.target.matches('[data-coord-image]')) {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      if (f.size > 4 * 1024 * 1024) { setStatus('الصورة كبيرة (أكبر من ٤ ميجا). اختار صورة أصغر.', true); return; }
      const dataUrl = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });
      App.coord.image = { dataUrl: dataUrl, name: f.name };
      renderCoord();
    }
    if (e.target.matches('[data-coord-campaign]')) App.coord.campaign = e.target.checked;
    if (e.target.matches('[data-coord-brand]')) App.coord.brand = e.target.checked;
  });
  document.addEventListener('click', (e) => {
    let b;
    if ((b = e.target.closest('[data-coord-suggest]'))) { e.preventDefault(); App.coordSuggest(); }
    else if ((b = e.target.closest('[data-coord-run]'))) { e.preventDefault(); App.runPlan(); }
    else if ((b = e.target.closest('[data-coord-run-resume]'))) { e.preventDefault(); App.runPlan(true); }
    else if ((b = e.target.closest('[data-coord-img-pick]'))) { e.preventDefault(); const inp = document.querySelector('[data-coord-image]'); if (inp) inp.click(); }
    else if ((b = e.target.closest('[data-coord-img-clear]'))) { e.preventDefault(); App.coord.image = null; renderCoord(); }
    else if ((b = e.target.closest('[data-coord-cancel]'))) { e.preventDefault(); App.coord.plan = null; App.coord.status = ''; App.coord.err = ''; renderCoord(); }
    else if ((b = e.target.closest('[data-coord-board]'))) { e.preventDefault(); App.goto('board'); App.renderBoard(); }
    else if ((b = e.target.closest('[data-coord-reset]'))) { e.preventDefault(); App.coord = { draft: '', campaign: false, brand: false, plan: null, running: false, status: '', err: '', result: null }; renderCoord(); }
  });
})();
