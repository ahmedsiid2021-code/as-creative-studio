/* ===== selftest.js — ?selftest=create | verify (headless journey test) ===== */
(function () {
  const params = new URLSearchParams(location.search);
  const mode = params.get('selftest');

  // dev hooks for screenshots: ?openPerson=p-1  ?openTask=t-1
  const openPerson = params.get('openPerson');
  const openTask = params.get('openTask');
  if (openPerson || openTask) {
    const fire = () => {
      document.documentElement.setAttribute('data-hook-fired', String(Date.now()));
      document.documentElement.setAttribute('data-hook-app', String(!!(window.App && window.App.openPersonCard)));
      if (openPerson && window.App && window.App.openPersonCard) window.App.openPersonCard(openPerson);
      if (openTask && window.App && window.App.openTaskModal) window.App.openTaskModal(openTask);
    };
    document.documentElement.setAttribute('data-hook-ready', document.readyState);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fire);
    else fire();
  }
  if (!mode) return;

  const App = window.App;
  const $ = (s, r) => (r || document).querySelector(s);
  const results = [];
  const out = () => {
    const payload = { mode: mode, ok: results.every((r) => r.ok), results: results };
    const pre = document.createElement('pre');
    pre.id = 'selftest-out';
    pre.textContent = JSON.stringify(payload, null, 1);
    document.body.appendChild(pre);
    document.title = 'SELFTEST ' + (payload.ok ? 'PASS' : 'FAIL');
    window.__selftest = payload;
  };
  const check = (name, fn) => {
    try {
      const v = fn();
      results.push({ name: name, ok: !!v, value: typeof v === 'object' ? undefined : v });
    } catch (e) {
      results.push({ name: name, ok: false, error: String(e && e.message || e) });
    }
  };
  const setVal = (el, v) => {
    if (!el) throw new Error('missing element');
    el.value = v;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  };

  function runCreate() {
    localStorage.removeItem(App.STORAGE_KEY);
    App.state = App.seed();
    App.save();
    App.renderAll();
    App.goto('board');

    const before = App.state.people.length;

    // 1) add a team member through the settings UI
    App.settingsTab = 'team';
    App.renderSettings();
    const addBtn = $('#btnAddPerson');
    check('settings add-person button exists', () => !!addBtn);
    addBtn.click();
    setVal($('#pName'), 'سلمى تجريبية');
    setVal($('#pRole'), 'أخصائية اختبار');
    setVal($('#pResp'), 'مهمة اختبار أولى\nمهمة اختبار ثانية');
    const deptSel = $('#pDept');
    setVal(deptSel, deptSel.options[1] ? deptSel.options[1].value : '');
    $('#pSave').click();

    const newPerson = App.state.people.find((p) => p.name === 'سلمى تجريبية');
    check('person added and saved', () => !!newPerson && App.state.people.length === before + 1);
    check('person persisted in localStorage', () => {
      const raw = JSON.parse(localStorage.getItem(App.STORAGE_KEY));
      return raw.people.some((p) => p.name === 'سلمى تجريبية');
    });
    check('person has responsibilities', () => !!newPerson && newPerson.responsibilities.length === 2);

    // 2) assign a task to that person through the task modal
    App.goto('board');
    $('#btnNewTask').click();
    setVal($('#tTitle'), 'مهمة اختبار الأتمتة');
    setVal($('#tProject'), 'اختبار النسخة الأولى');
    setVal($('#tOwner'), newPerson.id);
    setVal($('#tDue'), App.isoOffset(2));
    setVal($('#tOutput'), 'ملف PNG 1080×1080 + نسخة مربعة');
    $('#tSave').click();

    const task = App.state.tasks.find((t) => t.title === 'مهمة اختبار الأتمتة');
    check('task created with owner', () => !!task && task.ownerId === newPerson.id);
    check('task starts in new column', () => !!task && task.status === 'new');
    check('task appears on board DOM', () => !!$('[data-task="' + (task && task.id) + '"]'));

    // 3) move it to review through the card's status control
    const sel = $('.move-sel[data-task-id="' + task.id + '"]');
    check('card has move control', () => !!sel);
    setVal(sel, 'review');
    const moved = App.task(task.id);
    check('task moved to review', () => moved.status === 'review');
    check('status label is Arabic', () => App.statusLabel(moved.status) === 'بانتظار المراجعة');
    check('review shows in today panel', () => App.todayBuckets().decision.some((t) => t.id === task.id));

    // 4) record a handover
    App.addHandover(task.id, {
      fromPersonId: newPerson.id,
      toDeptId: App.state.departments[2].id,
      toPersonId: App.state.people[2].id,
      nextOwnerId: App.state.people[2].id,
      delivered: 'ملف مفتوح + ٣ مقاسات',
      note: 'اختبار'
    });
    const t2 = App.task(task.id);
    check('handover recorded', () => t2.handovers.length === 1 && t2.ownerId === App.state.people[2].id);

    // 5) persistence snapshot
    check('workspace saved to localStorage', () => {
      const raw = JSON.parse(localStorage.getItem(App.STORAGE_KEY));
      const t = raw.tasks.find((x) => x.title === 'مهمة اختبار الأتمتة');
      return !!t && t.status === 'review';
    });

    // 6) office scene built + clicking a character opens the card
    check('3D office initialised', () => !!(App.Office3D && App.Office3D.isReady()));
    App.goto('office');
    const pos = App.Office3D.screenPos(newPerson.id);
    check('character projected on screen', () => !!pos && pos.x > 0 && pos.y > 0);
    if (pos) {
      const cv = document.querySelector('#officeCanvas');
      const mk = (t) => new PointerEvent(t, { clientX: pos.x, clientY: pos.y, bubbles: true, pointerId: 1, button: 0, isPrimary: true });
      cv.dispatchEvent(mk('pointerdown'));
      cv.dispatchEvent(mk('pointerup'));
      check('clicking a character opens their card', () => {
        const dr = document.querySelector('#drawer');
        return !dr.hidden && dr.textContent.indexOf('سلمى تجريبية') >= 0;
      });
      const dr = document.querySelector('#drawer');
      if (dr) { dr.hidden = true; document.querySelector('#drawerScrim').hidden = true; }
    }
    check('no console errors captured', () => !(window.__errors && window.__errors.length));
    window.__testTaskId = task.id;
    window.__testPersonId = newPerson.id;
    out();
  }

  function runIO() {
    // export -> wipe -> import round trip
    const json = App.exportJSON();
    check('export produces JSON', () => json.length > 500 && JSON.parse(json).people.length > 0);
    const before = { people: App.state.people.length, tasks: App.state.tasks.length, leads: App.state.leads.length };
    localStorage.removeItem(App.STORAGE_KEY);
    App.state = App.seed();
    App.save();
    App.renderAll();
    check('storage wiped', () => JSON.parse(localStorage.getItem(App.STORAGE_KEY)).people.length === 8);
    App.importJSON(json);
    App.renderAll();
    const after = { people: App.state.people.length, tasks: App.state.tasks.length, leads: App.state.leads.length };
    check('import restores the same counts', () => before.people === after.people && before.tasks === after.tasks && before.leads === after.leads);
    check('imported task still in review', () => App.state.tasks.some((t) => t.title === 'مهمة اختبار الأتمتة' && t.status === 'review'));
    check('imported data persisted', () => JSON.parse(localStorage.getItem(App.STORAGE_KEY)).tasks.some((t) => t.title === 'مهمة اختبار الأتمتة'));
    check('no real client names in seed', () => {
      const seed = App.seed();
      const blob = JSON.stringify(seed);
      return !/Hawas|أكسونيد|axsonid|النور للمحاسبة|هالة/i.test(blob);
    });
    out();
  }

  function runVerify() {
    const raw = JSON.parse(localStorage.getItem(App.STORAGE_KEY) || 'null');
    check('storage readable after reload', () => !!raw);
    const person = raw && raw.people.find((p) => p.name === 'سلمى تجريبية');
    check('added person survived reload', () => !!person);
    const task = raw && raw.tasks.find((t) => t.title === 'مهمة اختبار الأتمتة');
    check('task survived reload', () => !!task);
    check('task still in review after reload', () => !!task && task.status === 'review');
    check('handover survived reload', () => !!task && task.handovers.length === 1);
    check('rendered card present after reload', () => !!task && !!document.querySelector('[data-task="' + task.id + '"]'));
    check('today panel counts review task', () => App.todayBuckets().decision.some((t) => task && t.id === task.id));
    out();
  }

  const go = () => {
    window.__errors = window.__errors || [];
    window.addEventListener('error', (e) => window.__errors.push(String(e.message)));
    setTimeout(() => {
      try {
        if (mode === 'create') runCreate();
        else if (mode === 'io') runIO();
        else if (mode === 'verify') runVerify();
        else out();
      } catch (e) {
        results.push({ name: 'fatal', ok: false, error: String(e && e.stack || e) });
        out();
      }
    }, 350);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(go, 50));
  else go();
})();
