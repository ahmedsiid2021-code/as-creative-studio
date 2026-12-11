/* ===== ui2.js — settings, person drawer, modals ===== */
(function () {
  const App = (window.App = window.App || {});
  const esc = (s) => App.esc(s);
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.prototype.slice.call((root || document).querySelectorAll(sel));

  App.settingsTab = 'team';

  /* ---------- generic modal ---------- */
  App.openModal = function (html, onMount) {
    const root = $('#modalRoot');
    root.innerHTML = '<div class="modal" role="dialog" aria-modal="true">' + html + '</div>';
    root.hidden = false;
    document.body.style.overflow = 'hidden';
    if (onMount) onMount(root);
    $$('[data-close]', root).forEach((b) => b.addEventListener('click', App.closeModal));
  };
  App.closeModal = function () {
    const root = $('#modalRoot');
    if (!root) return;
    root.hidden = true;
    root.innerHTML = '';
    document.body.style.overflow = '';
  };

  /* ---------- person drawer ---------- */
  App.openPersonCard = function (pid) {
    const p = App.person(pid);
    if (!p) return;
    const drawer = $('#drawer');
    const scrim = $('#drawerScrim');
    const dept = App.dept(p.deptId) || {};
    const tasks = App.state.tasks.filter((t) => t.ownerId === pid);
    const open = tasks.filter((t) => t.status !== 'done');
    const type = App.PERSON_TYPES[p.type] || App.PERSON_TYPES.character;
    const last = App.personLastUpdate(pid);
    const handovers = App.state.tasks.filter((t) => (t.handovers || []).some((h) => h.toPersonId === pid || h.fromPersonId === pid));

    drawer.innerHTML =
      '<div class="drawer-head">' +
      '<div class="drawer-avatar" style="background:' + esc(p.color) + '">' + esc(App.initial(p.name)) + '</div>' +
      '<div style="min-width:0"><h3>' + esc(p.name) + '</h3><div class="role">' + esc(p.role || 'بدون دور محدد') + '</div>' +
      '<div style="margin-top:6px;display:flex;gap:5px;flex-wrap:wrap">' +
      '<span class="badge ' + type.cls + '">' + esc(type.label) + '</span>' +
      '<span class="badge" style="background:#eef1f6;color:#4a5a78">' + esc(dept.name || 'بدون قسم') + '</span>' +
      (p.sample ? '<span class="badge sample">بيانات تجريبية</span>' : '') +
      '</div></div>' +
      '<button class="close-x" data-close-drawer aria-label="إغلاق">×</button></div>' +
      '<div class="drawer-body">' +
      '<div class="dsec"><h4>حالة التوفر (تُضبط يدويًا)</h4>' +
      '<select id="drawerAvail" aria-label="حالة التوفر">' + App.AVAILABILITY.map((a) =>
        '<option value="' + esc(a) + '"' + (a === p.availability ? ' selected' : '') + '>' + esc(a) + '</option>').join('') + '</select></div>' +
      (function () {
        const se = App.sharedByPerson ? App.sharedByPerson(p) : null;
        if (!se) return '';
        const st = App.sharedStatus(se);
        const idx = (App.shared.employees || []).indexOf(se);
        return '<div class="dsec sh-dsec"><h4>من التشغيل الخارجي</h4>' +
          '<div class="sh-line"><span class="sh-pill ' + st.cls + '">' + esc(st.label) + '</span>' +
          (se.currentTask ? '<b>' + esc(se.currentTask.title || '') + '</b>' : '') + '</div>' +
          (se.lastDelivery
            ? '<p class="sub">آخر تسليم: ' + esc(se.lastDelivery.title || '') + ' — ' + esc(App.fmtSharedWhen(se.lastDelivery.at)) + '</p>' +
              '<button class="btn btn-sm" id="drawerShOpen" data-sh-idx="' + idx + '">افتح التسليم</button>'
            : '<p class="sub">مفيش تسليم من التشغيل الخارجي لسه.</p>') +
          (se.handedTo ? '<p class="sub">↪ سلّم لـ ' + esc(se.handedTo.name || '') + (se.handedTo.why ? ' — ' + esc(se.handedTo.why) : '') + '</p>' : '') +
          '</div>';
      })() +
      '<div class="dsec"><h4>المسؤوليات</h4>' +
      ((p.responsibilities && p.responsibilities.length) ? '<ul>' + p.responsibilities.map((r) => '<li>' + esc(r) + '</li>').join('') + '</ul>' : '<p class="sub">لم تُسجل مسؤوليات بعد.</p>') +
      '</div>' +
      '<div class="dsec"><h4>تعليمات ثابتة</h4><textarea id="drawerStanding" rows="3" placeholder="مثال: اكتب بنبرة ودودة، ما تذكرش أسعار، استخدم أرقام" style="width:100%">' + esc(p.standing || '') + '</textarea>' +
      '<div style="display:flex;gap:8px;align-items:center;margin-top:6px"><button class="btn btn-sm" id="drawerStandingSave">حفظ التعليمات</button></div>' +
      '<p class="sub" style="margin-top:4px">محفوظة في متصفحك بس (وبتدخل في ملف التصدير)، وبتتضاف لبرومبت ' + esc(p.name) + ' في كل تشغيل.</p></div>' +
      '<div class="dsec"><h4>المهام الحالية (' + open.length + ')</h4>' +
      (open.length ? open.map((t) => '<div class="mini-row"><button class="task-mini" data-open-task="' + esc(t.id) + '"><b>' + esc(t.title) + '</b>' +
        '<small>' + esc(App.statusLabel(t.status)) + ' · ' + esc(t.due ? App.fmtDate(t.due) : 'بدون تاريخ') + '</small></button>' +
        '<a class="wa-run sm" href="' + esc(App.waLink(t)) + '" target="_blank" rel="noopener noreferrer"' +
        ' data-wa-task="' + esc(t.id) + '" title="يفتح واتساب برسالة جاهزة — لا يُرسل شيئًا تلقائيًا" aria-label="نفّذ المهمة عبر واتساب">نفّذ</a></div>').join('')
        : '<p class="sub">لا مهام مفتوحة الآن.</p>') +
      '</div>' +
      (handovers.length ? '<div class="dsec"><h4>تسليمات مرتبطة</h4>' + handovers.map((t) => {
        const h = t.handovers.filter((x) => x.toPersonId === pid || x.fromPersonId === pid).slice(-1)[0];
        return '<div class="handover"><div class="h-top"><span>' + esc(t.title) + '</span><span>' + esc(App.fmtDate(App.toISO(new Date(h.at)))) + '</span></div>' +
          '<p>من ' + esc(App.personName(h.fromPersonId)) + ' إلى ' + esc(App.personName(h.toPersonId)) + '</p>' +
          '<p>' + esc(h.delivered) + '</p></div>';
      }).join('') + '</div>' : '') +
      '<div class="dsec"><h4>آخر تحديث</h4>' +
      (last ? '<div class="drow"><span>' + esc(last.text) + '</span><span>' + esc(App.fmtWhen(last.at)) + '</span></div>' : '<p class="sub">لا تحديثات مسجلة.</p>') +
      '<p class="sub" style="margin-top:6px">كل تحديث هنا سجّله أنت يدويًا. لا يوجد مساعد متصل يعدّل المهام.</p>' +
      '</div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
      '<button class="btn btn-primary" id="drawerAddTask">إسناد مهمة</button>' +
      '<button class="btn" id="drawerEdit">تعديل البيانات</button>' +
      '<button class="btn" id="drawerFocus">إظهار في المكتب</button>' +
      '</div></div>';

    drawer.hidden = false;
    scrim.hidden = false;
    const close = () => { drawer.hidden = true; scrim.hidden = true; };
    $('[data-close-drawer]', drawer).addEventListener('click', close);
    scrim.onclick = close;
    $('#drawerAvail', drawer).addEventListener('change', (e) => {
      App.updatePerson(pid, { availability: e.target.value });
      App.renderNav();
      App.toast('حالة ' + p.name + ': ' + e.target.value);
    });
    $('#drawerStandingSave', drawer).addEventListener('click', () => {
      App.updatePerson(pid, { standing: $('#drawerStanding', drawer).value.trim() });
      App.toast('اتحفظت التعليمات الثابتة لـ' + p.name);
    });
    $('#drawerAddTask', drawer).addEventListener('click', () => { close(); App.openTaskModal(null, { ownerId: pid }); });
    $('#drawerEdit', drawer).addEventListener('click', () => { close(); App.openPersonModal(pid); });
    $('#drawerFocus', drawer).addEventListener('click', () => {
      close();
      App.goto('office');
      if (App.Office3D && App.Office3D.isReady()) App.Office3D.focusPerson(pid);
    });
    $$('[data-open-task]', drawer).forEach((b) => b.addEventListener('click', () => { close(); App.openTaskModal(b.getAttribute('data-open-task')); }));
    $$('[data-sh-idx]', drawer).forEach((b) => b.addEventListener('click', () => { close(); App.openSharedDelivery(Number(b.getAttribute('data-sh-idx'))); }));
  };

  /* ---------- delivery thread: «ناقش» and «حوّل» on every delivery card ---------- */
  App.dhBusy = App.dhBusy || {};

  App.deliveryPair = function (taskId, hId) {
    const t = App.task(taskId);
    const h = t ? (t.handovers || []).filter((x) => x.id === hId)[0] : null;
    return { t: t, h: h };
  };

  App.openDeliveryThread = function (taskId, hId) {
    const pr = App.deliveryPair(taskId, hId);
    if (!pr.t || !pr.h) { App.toast('التسليم ده مش موجود'); return; }
    const t = pr.t, h = pr.h;
    const person = App.person(h.fromPersonId) || { name: 'الموظف', role: '' };
    h.thread = h.thread || [];
    const busy = !!App.dhBusy[h.id];
    const rows = h.thread.map((m) => {
      const mine = m.who === 'owner';
      return '<div class="dh-msg ' + (mine ? 'me' : 'them') + '">' +
        '<b>' + esc(mine ? 'أنت' : person.name) + '</b>' +
        (m.text ? '<p>' + esc(m.text).replace(/\n/g, '<br>') + '</p>' : '') +
        (!mine && m.ok === false ? '<p class="dh-err">' + esc(m.error || 'فشل الطلب') + (m.model ? ' — الموديل: ' + esc(m.model) : '') + '</p>' : '') +
        (!mine && m.ok && m.model ? '<small>الموديل: ' + esc(m.model) + '</small>' : '') +
        '</div>';
    }).join('');
    const html =
      '<div class="modal-head"><h3>نقاش التسليم — ' + esc(person.name) + '</h3><button class="close-x" data-close aria-label="إغلاق">×</button></div>' +
      '<div class="modal-body">' +
      '<p class="sub">التسليم: ' + esc(String(h.delivered || '').slice(0, 180)) + (String(h.delivered || '').length > 180 ? '…' : '') + '</p>' +
      '<div class="dh-list">' + (rows || '<p class="sub">لسه مفيش كلام. اسأله عن أي حاجة في التسليم.</p>') + '</div>' +
      (busy ? '<p class="sub dh-wait">بيكتب…</p>' : '') +
      '<div class="field"><label for="dhText">رسالتك لـ' + esc(person.name) + '</label><textarea id="dhText" style="min-height:70px" placeholder="مثال: المقاس ده مناسب للستوري؟ ولو محتاج نسخة مربعة إيه رأيك؟"></textarea></div>' +
      '<p class="sub">كل رسالة = طلب واحد لجيمناي.</p>' +
      '</div>' +
      '<div class="modal-foot"><button class="btn btn-primary" id="dhSend"' + (busy ? ' disabled' : '') + '>ابعت</button><span class="spacer"></span><button class="btn btn-ghost" data-close>إغلاق</button></div>';
    App.openModal(html, (root) => {
      const btn = $('#dhSend', root);
      if (btn) btn.addEventListener('click', () => App.sendDeliveryMessage(taskId, h.id));
      const ta = $('#dhText', root);
      if (ta) {
        ta.focus();
        ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) App.sendDeliveryMessage(taskId, h.id); });
      }
      const list = $('.dh-list', root);
      if (list) list.scrollTop = list.scrollHeight;
    });
  };

  App.sendDeliveryMessage = async function (taskId, hId) {
    const pr = App.deliveryPair(taskId, hId);
    if (!pr.t || !pr.h) return;
    const t = pr.t, h = pr.h;
    const ta = document.getElementById('dhText');
    const text = ta ? String(ta.value || '').trim() : '';
    if (!text) { App.toast('اكتب رسالتك الأول'); return; }
    if (App.dhBusy[h.id]) return;
    if (!App.geminiKey()) { App.toast('حط مفتاح جيمناي في الإعدادات ← جيمناي الأول'); App.settingsTab = 'gemini'; App.goto('settings'); return; }
    h.thread = h.thread || [];
    h.thread.push({ who: 'owner', text: text.slice(0, 2000), at: new Date().toISOString() });
    App.dhBusy[h.id] = true;
    App.save();
    App.openDeliveryThread(taskId, h.id);
    try {
      const person = App.person(h.fromPersonId) || { name: 'الموظف', role: '' };
      const reply = await App.geminiCall(App.deliveryThreadPrompt(person, t, h, h.thread), { maxTokens: 520 });
      h.thread.push({ who: 'person', text: String(reply || '').slice(0, 2500), ok: true, model: App.geminiUsed || '', at: new Date().toISOString() });
    } catch (e) {
      h.thread.push({ who: 'person', text: '', ok: false, error: App.gemErrMsg(e), model: App.geminiFailedModel || App.geminiUsed || '', at: new Date().toISOString() });
    } finally {
      App.dhBusy[h.id] = false;
      App.save();
      App.openDeliveryThread(taskId, h.id);
    }
  };

  App.openForwardDelivery = function (taskId, hId) {
    const pr = App.deliveryPair(taskId, hId);
    if (!pr.t || !pr.h) { App.toast('التسليم ده مش موجود'); return; }
    const t = pr.t, h = pr.h;
    const others = App.workPeople().filter((p) => p.id !== h.fromPersonId);
    if (!others.length) { App.toast('مفيش موظف تاني تحوّل له'); return; }
    const html =
      '<div class="modal-head"><h3>تحويل التسليم</h3><button class="close-x" data-close aria-label="إغلاق">×</button></div>' +
      '<div class="modal-body">' +
      '<p class="sub">التسليم الأصلي بيفضل زي ما هو. التحويل بيعمل مهمة جديدة للموظف اللي تختاره، والتسليم القديم يمشي معاها كمدخل.</p>' +
      '<div class="field"><label for="fwTo">حوّل إلى</label><select id="fwTo">' + others.map((p) => '<option value="' + esc(p.id) + '">' + esc(p.name) + ' — ' + esc(App.deptName(p.deptId)) + '</option>').join('') + '</select></div>' +
      '<div class="field"><label for="fwNote">ملاحظة (اختياري)</label><input id="fwNote" type="text" placeholder="مثال: كمّل على نفس الاتجاه بس بمقاس مربع"></div>' +
      '<p class="sub">من: ' + esc(App.personName(h.fromPersonId)) + ' · التسليم: ' + esc(String(h.delivered || '').slice(0, 140)) + '</p>' +
      '</div>' +
      '<div class="modal-foot"><button class="btn btn-primary" id="fwSend">حوّل واعمل مهمة</button><span class="spacer"></span><button class="btn btn-ghost" data-close>إلغاء</button></div>';
    App.openModal(html, (root) => {
      const btn = $('#fwSend', root);
      if (btn) btn.addEventListener('click', () => {
        const pid = $('#fwTo', root).value;
        const note = String($('#fwNote', root).value || '').trim();
        const person = App.person(pid);
        if (!person) { App.toast('اختار موظف'); return; }
        const fromName = App.personName(h.fromPersonId);
        const nt = App.addTask({
          title: 'متابعة: ' + t.title,
          project: t.project,
          ownerId: pid,
          deptId: person.deptId,
          due: App.isoISO ? App.isoISO(3) : App.isoOffset(3),
          status: 'new',
          output: t.output,
          notes: 'مُحوّل من تسليم ' + fromName + ' في مهمة "' + t.title + '".\n\nالتسليم السابق:\n' + String(h.delivered || '') + (note ? '\n\nملاحظة التحويل: ' + note : ''),
          carry: { fromName: fromName, fromTaskId: t.id, why: note || '', delivered: String(h.delivered || '') }
        });
        t.forwards = t.forwards || [];
        t.forwards.push({ handoverId: h.id, fromPersonId: h.fromPersonId, toPersonId: pid, note: note, newTaskId: nt.id, at: new Date().toISOString() });
        App.log('delivery-forward', 'حوّلت تسليم "' + t.title + '" من ' + fromName + ' إلى ' + App.personName(pid), pid);
        App.save();
        App.closeModal();
        App.renderAll();
        App.toast('اتعملت مهمة جديدة لـ' + person.name);
        App.openTaskModal(t.id);
      });
    });
  };

  /* ---------- task modal ---------- */
  App.openTaskModal = function (taskId, defaults) {
    defaults = defaults || {};
    const t = taskId ? App.task(taskId) : null;
    const isNew = !t;
    const d = t || {
      id: '', title: '', project: '', ownerId: defaults.ownerId || (App.state.people[0] || {}).id || '',
      deptId: '', due: App.isoOffset(3), status: 'new', output: '', decision: false, notes: '', handovers: []
    };
    const peopleOpts = (cur) => '<option value="">بدون مسؤول</option>' + App.state.people.map((p) =>
      '<option value="' + esc(p.id) + '"' + (p.id === cur ? ' selected' : '') + '>' + esc(p.name) + ' — ' + esc(App.deptName(p.deptId)) + '</option>').join('');
    const deptOpts = (cur) => '<option value="">بدون قسم</option>' + App.state.departments.map((x) =>
      '<option value="' + esc(x.id) + '"' + (x.id === cur ? ' selected' : '') + '>' + esc(x.name) + '</option>').join('');
    const statusOpts = (cur) => App.STATUSES.map((s) =>
      '<option value="' + s.id + '"' + (s.id === cur ? ' selected' : '') + '>' + esc(s.label) + '</option>').join('');

    const handovers = (d.handovers || []).map((h) =>
      '<div class="handover"><div class="h-top"><span>تسليم إلى ' + esc(App.deptName(h.toDeptId)) + '</span><span>' + esc(App.fmtDate(App.toISO(new Date(h.at)))) + '</span></div>' +
      '<p>من: ' + esc(App.personName(h.fromPersonId)) + ' → إلى: ' + esc(App.personName(h.toPersonId)) + '</p>' +
      '<p>ما تم تسليمه: ' + esc(h.delivered || '—') + '</p>' +
      '<p>المسؤول عن الخطوة التالية: ' + esc(App.personName(h.nextOwnerId)) + '</p>' +
      (h.model ? '<p>الموديل اللي نفّذ: ' + esc(h.model) + '</p>' : '') +
      (h.note ? '<p>ملاحظة: ' + esc(h.note) + '</p>' : '') +
      '<div class="h-acts"><button class="btn btn-sm" data-dh-ask="' + esc(h.id) + '">ناقش</button>' +
      '<details class="h-more"><summary>تحويل يدوي</summary><button class="btn btn-sm" data-dh-fwd="' + esc(h.id) + '">حوّل التسليم لزميل</button></details></div>' +
      ((d.forwards || []).filter((f) => f.handoverId === h.id).map((f) => {
        const st = App.forwardStatus(f);
        const nm = App.personName(f.toPersonId);
        const tail = st === 'ran' ? ' — واتشغلت' : (st === 'gone' ? ' — المهمة دي اتحذفت' : ' — لسه محتاجة تشغيل (مش اتشغلت لوحدها)');
        return '<p class="h-fwd">↪ اتعملت مهمة متابعة لـ ' + esc(nm) + (f.auto ? ' (تحويل تلقائي)' : ' (تحويل يدوي)') + esc(tail) + (f.note ? ' — ' + esc(f.note) : '') + '</p>' +
          (st === 'pending' ? '<p class="h-fwd"><button class="btn btn-sm" data-open-task="' + esc(f.newTaskId) + '">افتح مهمة ' + esc(nm) + '</button></p>' : '');
      }).join('')) +
      (h.autoNote ? '<p class="h-fwd h-stop">' + esc(h.autoNote) + '</p>' : '') +
      '</div>').join('');

    const html =
      '<div class="modal-head"><h3>' + (isNew ? 'مهمة جديدة' : 'تفاصيل المهمة') + '</h3>' +
      '<button class="close-x" data-close aria-label="إغلاق">×</button></div>' +
      '<div class="modal-body">' +
      '<div class="field"><label for="tTitle">عنوان المهمة</label><input id="tTitle" type="text" value="' + esc(d.title) + '" placeholder="مثال: تصميم ٥ إعلانات لمنتج عطر"></div>' +
      '<div class="row2">' +
      '<div class="field"><label for="tProject">المشروع</label><input id="tProject" type="text" value="' + esc(d.project) + '" placeholder="اسم المشروع أو العميل"></div>' +
      '<div class="field"><label for="tDue">تاريخ التسليم</label><input id="tDue" type="date" value="' + esc(d.due) + '"></div>' +
      '</div>' +
      '<div class="row2">' +
      '<div class="field"><label for="tOwner">المسؤول عن التسليم (واحد)</label><select id="tOwner">' + peopleOpts(d.ownerId) + '</select></div>' +
      '<div class="field"><label for="tDept">القسم</label><select id="tDept">' + deptOpts(d.deptId) + '</select></div>' +
      '</div>' +
      '<div class="row2">' +
      '<div class="field"><label for="tStatus">الحالة</label><select id="tStatus">' + statusOpts(d.status) + '</select></div>' +
      '<div class="field"><label for="tDecision">يحتاج قرارك</label><select id="tDecision"><option value="no"' + (!d.decision ? ' selected' : '') + '>لا</option><option value="yes"' + (d.decision ? ' selected' : '') + '>نعم، ينتظر قراري</option></select></div>' +
      '</div>' +
      '<div class="field"><label for="tOutput">المخرج المطلوب</label><textarea id="tOutput" placeholder="ما الذي يجب أن يُسلَّم بالضبط؟ المقاس، الصيغة، عدد الملفات">' + esc(d.output) + '</textarea></div>' +
      '<div class="field"><label for="tNotes">ملاحظات</label><textarea id="tNotes" style="min-height:60px">' + esc(d.notes || '') + '</textarea></div>' +
      (isNew ? '' :
        '<div class="dsec" style="margin-top:6px"><h4>سجل التسليم بين الأقسام</h4>' +
        (handovers || '<p class="sub">لا تسليمات مسجلة بعد.</p>') +
        '<details style="margin-top:8px"><summary style="cursor:pointer;font-size:13px;font-weight:700;color:#12695a">تسجيل تسليم جديد</summary>' +
        '<div style="margin-top:10px">' +
        '<div class="row2"><div class="field"><label for="hFrom">من (الشخص الذي سلّم)</label><select id="hFrom">' + peopleOpts(d.ownerId) + '</select></div>' +
        '<div class="field"><label for="hTo">إلى قسم</label><select id="hToDept">' + deptOpts(d.deptId) + '</select></div></div>' +
        '<div class="row2"><div class="field"><label for="hToPerson">إلى (الشخص المستلم)</label><select id="hToPerson">' + peopleOpts('') + '</select></div>' +
        '<div class="field"><label for="hNext">المسؤول عن الخطوة التالية</label><select id="hNext">' + peopleOpts('') + '</select></div></div>' +
        '<div class="field"><label for="hDelivered">ما تم تسليمه</label><textarea id="hDelivered" style="min-height:60px" placeholder="مثال: ٥ صور جاهزة بمقاس 1080×1350 + الملف المفتوح"></textarea></div>' +
        '<div class="field"><label for="hNote">ملاحظة التسليم</label><input id="hNote" type="text" placeholder="اختياري"></div>' +
        '<button class="btn btn-primary btn-sm" id="hSave">تسجيل التسليم</button>' +
        '</div></details></div>') +
      '</div>' +
      '<div class="modal-foot">' +
      '<button class="btn btn-primary" id="tSave">' + (isNew ? 'إضافة المهمة' : 'حفظ التغييرات') + '</button>' +
      (isNew ? '' : '<button class="btn btn-danger" id="tDelete">حذف</button>') +
      '<span class="spacer"></span>' +
      '<button class="btn btn-ghost" data-close>إغلاق</button>' +
      '</div>';

    App.openModal(html, (root) => {
      $$('[data-dh-ask]', root).forEach((b) => b.addEventListener('click', () => App.openDeliveryThread(d.id, b.getAttribute('data-dh-ask'))));
      $$('[data-dh-fwd]', root).forEach((b) => b.addEventListener('click', () => App.openForwardDelivery(d.id, b.getAttribute('data-dh-fwd'))));
      $$('[data-open-task]', root).forEach((b) => b.addEventListener('click', () => App.openTaskModal(b.getAttribute('data-open-task'))));
      const ownerSel = $('#tOwner', root);
      ownerSel.addEventListener('change', () => {
        const p = App.person(ownerSel.value);
        if (p && p.deptId) $('#tDept', root).value = p.deptId;
      });
      const hToDept = $('#hToDept', root);
      if (hToDept) {
        const fillTo = () => {
          const list = App.peopleOfDept(hToDept.value);
          const opts = '<option value="">بدون مستلم محدد</option>' + list.map((p) => '<option value="' + esc(p.id) + '">' + esc(p.name) + '</option>').join('');
          $('#hToPerson', root).innerHTML = opts;
          $('#hNext', root).innerHTML = opts;
        };
        hToDept.addEventListener('change', fillTo);
        fillTo();
      }
      const hSave = $('#hSave', root);
      if (hSave) {
        hSave.addEventListener('click', () => {
          const delivered = $('#hDelivered', root).value.trim();
          if (!delivered) { App.toast('اكتب ما تم تسليمه أولًا'); return; }
          App.addHandover(d.id, {
            fromPersonId: $('#hFrom', root).value,
            toDeptId: $('#hToDept', root).value,
            toPersonId: $('#hToPerson', root).value,
            nextOwnerId: $('#hNext', root).value,
            delivered: delivered,
            note: $('#hNote', root).value
          });
          App.closeModal();
          App.renderAll();
          App.toast('تم تسجيل التسليم وتحديث المسؤول');
          App.openTaskModal(d.id);
        });
      }
      $('#tSave', root).addEventListener('click', () => {
        const payload = {
          title: $('#tTitle', root).value.trim(),
          project: $('#tProject', root).value.trim(),
          ownerId: $('#tOwner', root).value,
          deptId: $('#tDept', root).value,
          due: $('#tDue', root).value,
          status: $('#tStatus', root).value,
          output: $('#tOutput', root).value.trim(),
          decision: $('#tDecision', root).value === 'yes',
          notes: $('#tNotes', root).value.trim()
        };
        if (!payload.title) { App.toast('العنوان مطلوب'); return; }
        if (!payload.ownerId) { App.toast('اختر مسؤولًا واحدًا للتسليم'); return; }
        if (!payload.deptId) {
          const p = App.person(payload.ownerId);
          payload.deptId = p ? p.deptId : '';
        }
        if (isNew) {
          const created = App.addTask(payload);
          App.closeModal();
          App.renderAll();
          App.toast('أُضيفت المهمة وأُسندت إلى ' + App.personName(created.ownerId));
        } else {
          App.updateTask(d.id, payload);
          App.log('task-edit', 'عدّلت مهمة "' + payload.title + '"', payload.ownerId);
          App.save();
          App.closeModal();
          App.renderAll();
          App.toast('تم الحفظ');
        }
      });
      const del = $('#tDelete', root);
      if (del) del.addEventListener('click', () => {
        if (confirm('حذف هذه المهمة نهائيًا؟')) {
          App.deleteTask(d.id);
          App.closeModal();
          App.renderAll();
        }
      });
    });
  };

  /* ---------- person modal ---------- */
  App.openPersonModal = function (pid) {
    const p = pid ? App.person(pid) : null;
    const isNew = !p;
    const d = p || { name: '', role: '', deptId: (App.state.departments[0] || {}).id || '', type: 'character', availability: 'متاح', responsibilities: [], color: '#12695a', accountEmail: '', note: '' };
    const typeOpts = Object.keys(App.PERSON_TYPES).map((k) => {
      const ty = App.PERSON_TYPES[k];
      const disabled = k === 'assistant' && !App.INTEGRATIONS.some((i) => i.id === 'ai' && i.connected);
      return '<option value="' + k + '"' + (k === d.type ? ' selected' : '') + (disabled ? ' disabled' : '') + '>' + esc(ty.label) + (disabled ? ' (غير متاح — لا يوجد تكامل مربوط)' : '') + '</option>';
    }).join('');
    const html =
      '<div class="modal-head"><h3>' + (isNew ? 'إضافة شخص للفريق' : 'تعديل: ' + esc(d.name)) + '</h3><button class="close-x" data-close aria-label="إغلاق">×</button></div>' +
      '<div class="modal-body">' +
      '<div class="row2"><div class="field"><label for="pName">الاسم</label><input id="pName" type="text" value="' + esc(d.name) + '"></div>' +
      '<div class="field"><label for="pRole">الدور</label><input id="pRole" type="text" value="' + esc(d.role) + '" placeholder="مثال: مساعد التصميم البصري"></div></div>' +
      '<div class="row2"><div class="field"><label for="pDept">القسم</label><select id="pDept"><option value="">بدون قسم</option>' +
      App.state.departments.map((x) => '<option value="' + esc(x.id) + '"' + (x.id === d.deptId ? ' selected' : '') + '>' + esc(x.name) + '</option>').join('') + '</select></div>' +
      '<div class="field"><label for="pType">نوع الشخص</label><select id="pType">' + typeOpts + '</select>' +
      '<span class="hint" id="pTypeHint">' + esc((App.PERSON_TYPES[d.type] || {}).hint || '') + '</span></div></div>' +
      '<div class="row2"><div class="field"><label for="pAvail">حالة التوفر</label><select id="pAvail">' +
      App.AVAILABILITY.map((a) => '<option value="' + esc(a) + '"' + (a === d.availability ? ' selected' : '') + '>' + esc(a) + '</option>').join('') + '</select></div>' +
      '<div class="field"><label for="pColor">لون التمييز في المكتب</label><input id="pColor" type="color" value="' + esc(d.color) + '" style="height:40px;padding:3px"></div></div>' +
      '<div class="field" id="pEmailWrap" style="' + (d.type === 'human' ? '' : 'display:none') + '"><label for="pEmail">بريد الشخص (إن وجد)</label><input id="pEmail" type="text" value="' + esc(d.accountEmail || '') + '" placeholder="name@example.com"></div>' +
      '<div class="field"><label for="pResp">المسؤوليات (سطر لكل مسؤولية)</label><textarea id="pResp" style="min-height:90px">' + esc((d.responsibilities || []).join('\n')) + '</textarea></div>' +
      '<div class="field"><label for="pNote">ملاحظة</label><input id="pNote" type="text" value="' + esc(d.note || '') + '"></div>' +
      (isNew ? '<div class="notice">سيُضاف كشخصية عرض افتراضيًا. لا يمكن اختيار "مساعد ذكاء اصطناعي متصل" قبل ربط تكامل فعلي.</div>' : '') +
      '</div>' +
      '<div class="modal-foot"><button class="btn btn-primary" id="pSave">' + (isNew ? 'إضافة' : 'حفظ') + '</button>' +
      (isNew ? '' : '<button class="btn btn-danger" id="pDelete">حذف من الفريق</button>') +
      '<span class="spacer"></span><button class="btn btn-ghost" data-close>إغلاق</button></div>';

    App.openModal(html, (root) => {
      const typeSel = $('#pType', root);
      typeSel.addEventListener('change', () => {
        $('#pTypeHint', root).textContent = (App.PERSON_TYPES[typeSel.value] || {}).hint || '';
        $('#pEmailWrap', root).style.display = typeSel.value === 'human' ? '' : 'none';
      });
      $('#pSave', root).addEventListener('click', () => {
        const payload = {
          name: $('#pName', root).value.trim(),
          role: $('#pRole', root).value.trim(),
          deptId: $('#pDept', root).value,
          type: $('#pType', root).value,
          availability: $('#pAvail', root).value,
          color: $('#pColor', root).value,
          responsibilities: $('#pResp', root).value.split('\n').map((s) => s.trim()).filter(Boolean),
          accountEmail: $('#pEmail', root).value.trim(),
          note: $('#pNote', root).value.trim()
        };
        if (!payload.name) { App.toast('الاسم مطلوب'); return; }
        if (isNew) {
          App.addPerson(payload);
          App.closeModal();
          App.renderAll();
          App.toast('أُضيف ' + payload.name + ' إلى الفريق');
        } else {
          App.updatePerson(pid, payload);
          App.closeModal();
          App.renderAll();
          App.toast('تم حفظ بيانات ' + payload.name);
        }
      });
      const del = $('#pDelete', root);
      if (del) del.addEventListener('click', () => {
        if (confirm('حذف ' + d.name + ' من الفريق؟ ستبقى مهامه لكن بدون مسؤول.')) {
          App.deletePerson(pid);
          App.closeModal();
          App.renderAll();
        }
      });
    });
  };

  /* ---------- department modal ---------- */
  App.openDeptModal = function (did) {
    const d = did ? App.dept(did) : null;
    const isNew = !d;
    const cur = d || { name: '', color: '#12695a', note: '' };
    const html =
      '<div class="modal-head"><h3>' + (isNew ? 'قسم جديد' : 'تعديل قسم') + '</h3><button class="close-x" data-close aria-label="إغلاق">×</button></div>' +
      '<div class="modal-body">' +
      '<div class="field"><label for="dName">اسم القسم</label><input id="dName" type="text" value="' + esc(cur.name) + '"></div>' +
      '<div class="field"><label for="dNote">وصف مختصر</label><input id="dNote" type="text" value="' + esc(cur.note || '') + '"></div>' +
      '<div class="field"><label for="dColor">اللون</label><input id="dColor" type="color" value="' + esc(cur.color) + '" style="height:40px;padding:3px"></div>' +
      '</div><div class="modal-foot"><button class="btn btn-primary" id="dSave">' + (isNew ? 'إضافة' : 'حفظ') + '</button>' +
      (isNew ? '' : '<button class="btn btn-danger" id="dDelete">حذف القسم</button>') +
      '<span class="spacer"></span><button class="btn btn-ghost" data-close>إغلاق</button></div>';
    App.openModal(html, (root) => {
      $('#dSave', root).addEventListener('click', () => {
        const payload = { name: $('#dName', root).value.trim(), note: $('#dNote', root).value.trim(), color: $('#dColor', root).value };
        if (!payload.name) { App.toast('اسم القسم مطلوب'); return; }
        if (isNew) App.addDept(payload); else App.updateDept(did, payload);
        App.closeModal(); App.renderAll(); App.toast('تم الحفظ');
      });
      const del = $('#dDelete', root);
      if (del) del.addEventListener('click', () => {
        if (confirm('حذف القسم؟ سيُترك من فيه بدون قسم.')) {
          App.deleteDept(did); App.closeModal(); App.renderAll();
        }
      });
    });
  };

  /* ---------- lead modal ---------- */
  App.openLeadModal = function () {
    const html =
      '<div class="modal-head"><h3>عميل محتمل جديد</h3><button class="close-x" data-close aria-label="إغلاق">×</button></div>' +
      '<div class="modal-body">' +
      '<div class="row2"><div class="field"><label for="lName">الاسم / الشركة</label><input id="lName" type="text"></div>' +
      '<div class="field"><label for="lContact">جهة الاتصال</label><input id="lContact" type="text" placeholder="اسم الشخص أو الرقم"></div></div>' +
      '<div class="row2"><div class="field"><label for="lStage">المرحلة</label><select id="lStage">' +
      App.LEAD_STAGES.map((s) => '<option value="' + esc(s) + '">' + esc(s) + '</option>').join('') + '</select></div>' +
      '<div class="field"><label for="lLast">آخر تواصل</label><input id="lLast" type="date" value="' + App.today() + '"></div></div>' +
      '<div class="field"><label for="lNext">الإجراء التالي</label><input id="lNext" type="text" placeholder="مثال: متابعة عرض السعر"></div>' +
      '<div class="field"><label for="lNextDate">تاريخ الإجراء التالي</label><input id="lNextDate" type="date" value="' + App.isoOffset(2) + '"></div>' +
      '<div class="field"><label for="lNote">ملاحظات</label><input id="lNote" type="text"></div>' +
      '</div><div class="modal-foot"><button class="btn btn-primary" id="lSave">إضافة</button><span class="spacer"></span><button class="btn btn-ghost" data-close>إغلاق</button></div>';
    App.openModal(html, (root) => {
      $('#lSave', root).addEventListener('click', () => {
        const name = $('#lName', root).value.trim();
        if (!name) { App.toast('الاسم مطلوب'); return; }
        App.addLead({
          name: name,
          contact: $('#lContact', root).value.trim(),
          stage: $('#lStage', root).value,
          lastContact: $('#lLast', root).value,
          nextAction: $('#lNext', root).value.trim(),
          nextDate: $('#lNextDate', root).value,
          note: $('#lNote', root).value.trim()
        });
        App.closeModal(); App.renderAll(); App.toast('أُضيف العميل المحتمل');
      });
    });
  };

  /* ---------- settings ---------- */
  App.renderSettings = function () {
    const body = $('#settingsBody');
    if (!body) return;
    $$('#settingsTabs .chip').forEach((c) => c.classList.toggle('is-active', c.getAttribute('data-stab') === App.settingsTab));
    const tab = App.settingsTab;

    if (tab === 'team') {
      body.innerHTML = '<div class="card"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px">' +
        '<div><h3>الفريق (' + App.workPeople().length + ')</h3><p class="sub">أضف، عدّل، أو احذف أي شخص. النوع يوضّح هل هو شخص حقيقي أم شخصية عرض أم مساعد متصل.</p></div>' +
        '<button class="btn btn-primary" id="btnAddPerson">+ شخص</button></div>' +
        '<div class="plist">' + App.workPeople().map((p) => {
          const ty = App.PERSON_TYPES[p.type] || App.PERSON_TYPES.character;
          return '<div class="prow"><span class="avatar" style="background:' + esc(p.color) + '">' + esc(App.initial(p.name)) + '</span>' +
            '<div class="who"><strong>' + esc(p.name) + ' <span class="badge ' + ty.cls + '">' + esc(ty.label) + '</span>' + (p.sample ? ' <span class="badge sample">تجريبي</span>' : '') + '</strong>' +
            '<small>' + esc(p.role || 'بدون دور') + ' · ' + esc(App.deptName(p.deptId)) + ' · ' + esc(p.availability) + '</small></div>' +
            '<div class="acts"><button class="btn btn-sm" data-edit-person="' + esc(p.id) + '">تعديل</button>' +
            '<button class="btn btn-sm btn-danger" data-del-person="' + esc(p.id) + '">حذف</button></div></div>';
        }).join('') + '</div>' +
        (function () {
          const staff = App.state.people.filter((p) => p.staff);
          if (!staff.length) return '';
          return '<h4 style="margin:16px 0 6px">طاقم الخدمات</h4><p class="sub" style="margin-bottom:8px">مش من ضمن الثمانية، ومش بيشاركوا في مناقشات الموظفين.</p>' +
            '<div class="plist">' + staff.map((p) => {
              const ty = App.PERSON_TYPES[p.type] || App.PERSON_TYPES.character;
              return '<div class="prow"><span class="avatar" style="background:' + esc(p.color) + '">' + esc(App.initial(p.name)) + '</span>' +
                '<div class="who"><strong>' + esc(p.name) + ' <span class="badge ' + ty.cls + '">' + esc(ty.label) + '</span></strong>' +
                '<small>' + esc(p.role || 'بدون دور') + ' · ' + esc(App.deptName(p.deptId)) + ' · ' + esc(p.availability) + '</small></div>' +
                '<div class="acts"><button class="btn btn-sm" data-edit-person="' + esc(p.id) + '">تعديل</button>' +
                '<button class="btn btn-sm btn-danger" data-del-person="' + esc(p.id) + '">حذف</button></div></div>';
            }).join('') + '</div>';
        })() +
        '<div class="set-auto"><label><input type="checkbox" id="setAutoHandoff"' + (App.state.settings.autoHandoff !== false ? ' checked' : '') + '> التسليم التلقائي بين الموظفين</label>' +
        '<p class="sub" style="margin:4px 0 0">لما الموظف يرشّح زميل في آخر ردّه، بتتعمل للزميل مهمة جديدة تلقائيًا والتسليم بينزل معاها كمدخل. أقصى ٥ تحويلات في السلسلة الواحدة، وبعدها بيقف ويطلب مراجعتك.</p></div>' +
        '</div>';
      $('#btnAddPerson').addEventListener('click', () => App.openPersonModal(null));
      const autoSw = $('#setAutoHandoff');
      if (autoSw) autoSw.addEventListener('change', () => {
        App.state.settings.autoHandoff = !!autoSw.checked;
        App.save();
        App.toast(autoSw.checked ? 'التسليم التلقائي بين الموظفين شغال' : 'التسليم التلقائي اتوقف');
      });
      $$('[data-edit-person]').forEach((b) => b.addEventListener('click', () => App.openPersonModal(b.getAttribute('data-edit-person'))));
      $$('[data-del-person]').forEach((b) => b.addEventListener('click', () => {
        const id = b.getAttribute('data-del-person');
        if (confirm('حذف ' + App.personName(id) + ' من الفريق؟')) { App.deletePerson(id); App.renderAll(); }
      }));
    }

    if (tab === 'depts') {
      body.innerHTML = '<div class="card"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px">' +
        '<div><h3>الأقسام (' + App.state.departments.length + ')</h3><p class="sub">كل قسم له لون يظهر على الأرضية في المكتب.</p></div>' +
        '<button class="btn btn-primary" id="btnAddDept">+ قسم</button></div>' +
        '<div class="plist">' + App.state.departments.map((d) => {
          const n = App.peopleOfDept(d.id).length;
          return '<div class="prow"><span class="dot" style="width:14px;height:14px;border-radius:99px;background:' + esc(d.color) + '"></span>' +
            '<div class="who"><strong>' + esc(d.name) + '</strong><small>' + esc(d.note || '') + ' · ' + n + ' شخص</small></div>' +
            '<div class="acts"><button class="btn btn-sm" data-edit-dept="' + esc(d.id) + '">تعديل</button>' +
            '<button class="btn btn-sm btn-danger" data-del-dept="' + esc(d.id) + '">حذف</button></div></div>';
        }).join('') + '</div></div>';
      $('#btnAddDept').addEventListener('click', () => App.openDeptModal(null));
      $$('[data-edit-dept]').forEach((b) => b.addEventListener('click', () => App.openDeptModal(b.getAttribute('data-edit-dept'))));
      $$('[data-del-dept]').forEach((b) => b.addEventListener('click', () => {
        if (confirm('حذف القسم؟')) { App.deleteDept(b.getAttribute('data-del-dept')); App.renderAll(); }
      }));
    }

    if (tab === 'integrations') {
      body.innerHTML = '<div class="card"><h3>التكاملات</h3>' +
        '<p class="sub">كل التكاملات غير متصلة في هذه النسخة. لا يرسل التطبيق رسائل ولا ينشر أي شيء. الأزرار معطّلة عمدًا حتى لا تعطي انطباعًا بأن شيئًا يعمل.</p>' +
        '<div class="plist">' + App.INTEGRATIONS.map((i) =>
          '<div class="intg"><span class="ic">' + i.icon + '</span><div class="grow"><strong>' + esc(i.name) + ' <span class="badge off">غير متصل</span></strong>' +
          '<small>' + esc(i.desc) + '</small></div><button class="btn btn-sm" disabled>ربط (غير متاح)</button></div>').join('') +
        '</div></div>' +
        '<div class="card"><h3>ما لا يفعله هذا الإصدار</h3><ul class="sub" style="margin:0;padding-inline-start:18px">' +
        '<li>لا يرسل رسائل واتساب أو بريد أو رسائل إنستغرام.</li><li>لا ينشر تصاميم أو منشورات.</li>' +
        '<li>لا يعدّل أي بيانات خارج هذا المتصفح.</li><li>مفيش مهمة بتتنفّذ لوحدها: لازم تدوس «نفّذ»، وساعتها نص الطلب وصورة المنتج بيتبعتوا لجوجل.</li></ul></div>';
    }

    if (tab === 'data') {
      const bytes = new Blob([JSON.stringify(App.state)]).size;
      body.innerHTML = '<div class="card"><div class="notice warn" style="margin-bottom:12px"><strong>اقرأ هذا قبل أن تعتمد على التطبيق:</strong> هذه الصفحة <strong>عامة على الإنترنت</strong> — من لديه الرابط يرى التطبيق والكود، لكنه لا يرى بياناتك. وكل ما تكتبه محفوظ <strong>في متصفح هذا الجهاز فقط</strong>؛ فتح التطبيق من جهاز آخر أو مسح بيانات المتصفح يعني فقدان البيانات، إلا إذا صدّرت نسخة JSON واحتفظت بها. التصدير والاستيراد هما طريقك الوحيد لنقل البيانات.</div>' +
        '<h3>بياناتك</h3><p class="sub">كل شيء محفوظ في هذا المتصفح فقط (localStorage) — ما عدا مفتاح جيمناي: بيتحفظ للجلسة دي بس (sessionStorage) وبيتشال لما تقفل التاب. ولما تشغّل مهمة، نص الطلب وصورة المنتج بيتبعتوا لجوجل. صدّر نسخة JSON لتملك بياناتك وتنقلها لأي جهاز.</p>' +
        '<div class="datastat">' +
        '<div class="stat"><b>' + App.state.people.length + '</b><span>أشخاص</span></div>' +
        '<div class="stat"><b>' + App.state.tasks.length + '</b><span>مهام</span></div>' +
        '<div class="stat"><b>' + App.state.leads.length + '</b><span>عملاء محتملون</span></div>' +
        '<div class="stat"><b>' + (bytes / 1024).toFixed(1) + ' ك.ب</b><span>حجم البيانات</span></div></div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">' +
        '<button class="btn btn-primary" id="btnExport">تصدير JSON</button>' +
        '<label class="btn" for="importFile" style="cursor:pointer">استيراد JSON</label>' +
        '<input id="importFile" type="file" accept="application/json,.json" hidden>' +
        '<button class="btn btn-danger" id="btnReset">إعادة ضبط كاملة</button>' +
        '</div>' +
        '<div class="notice">آخر حفظ: ' + (App.lastSaved ? App.fmtWhen(App.lastSaved.toISOString()) : 'لم يُحفظ بعد') + ' · المتصفح: ' + esc(navigator.userAgent.slice(0, 60)) + '</div>' +
        '</div>' +
        '<div class="card"><h3>سجل النشاط (آخر ١٢)</h3><div class="plist">' +
        App.state.log.slice(0, 12).map((l) => '<div class="drow"><span>' + esc(l.text) + '</span><span>' + esc(App.fmtWhen(l.at)) + '</span></div>').join('') +
        '</div><p class="sub" style="margin-top:8px">كل هذه التغييرات نفّذتها أنت داخل التطبيق.</p></div>';

      $('#btnExport').addEventListener('click', () => { App.exportFile(); App.toast('تم تنزيل ملف JSON'); });
      $('#importFile').addEventListener('change', (e) => {
        const f = e.target.files[0];
        if (!f) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            App.importJSON(String(reader.result));
            App.renderAll();
            App.toast('تم استيراد مساحة العمل');
          } catch (err) {
            App.toast('فشل الاستيراد: ' + err.message);
          }
        };
        reader.readAsText(f);
      });
      $('#btnReset').addEventListener('click', () => {
        if (confirm('إعادة الضبط ستحذف كل شيء وتعيد بيانات العينة. متأكد؟')) {
          localStorage.removeItem(App.STORAGE_KEY);
          App.state = App.seed();
          App.save();
          App.renderAll();
          App.toast('أُعيد الضبط إلى بيانات العينة');
        }
      });
    }

    if (tab === 'gemini') {
      const k = App.geminiKey();
      body.innerHTML = '<div class="card"><h3>جيمناي (Google Gemini)</h3>' +
        '<p class="sub">بيخلّي الفريق ينفّذ المهام فعلًا: كل شخص بيشتغل بدوره ومسؤولياته، والنتيجة بتظهر مسودة جوه التطبيق.</p>' +
        '<div class="notice warn" style="margin:10px 0"><strong>المفتاح للجلسة دي بس:</strong> بيتحفظ في ذاكرة الصفحة وفي sessionStorage، وأول ما تقفل التاب بيتشال. مش بيترفع على GitHub ولا بيتكتب في أي ملف ولا في كود الصفحة، وبيتبعت لجوجل في هيدر الطلب (x-goog-api-key) مش في الرابط.</div>' +
        '<div class="notice warn" style="margin:10px 0"><strong>خد بالك من الدومين:</strong> صفحة /hq/ عايشة على نفس الدومين بتاع موقعك العام، فأي حاجة محفوظة في متصفح الصفحة دي — بما فيها نسخة الجلسة من المفتاح — أي سكربت على نفس الدومين يقدر يقراها. متحطش كود غريب على الدومين، ومتشاركش المفتاح مع حد.</div>' +
        '<div class="notice warn" style="margin:10px 0"><strong>اللي بيتبعت لجوجل:</strong> لما تشغّل مهمة، نص الطلب وصورة المنتج (لو مرفوعة) بيتبعتوا لجوجل. مفيش أي إرسال لأي عميل ولا لأي حد تاني: النتيجة مسودة جوه التطبيق بس.</div>' +
        '<div class="notice warn" style="margin:10px 0"><strong>الموديلات:</strong> القايمة بتيجي من مفتاحك نفسه (ListModels من جوجل) — بتتجاب لما تفتح التاب ده وفيه مفتاح، ولما تدوس «اختبر الاتصال». التطبيق بيستخدم موديلات flash النصية بس، وأي موديل pro أو صوت أو صور أو embedding مرفوض. الترتيب: أحدث موديل flash عندك الأول (gemini-3.8-flash لو موجود، وبعده 3.6-flash، وبعده 3.5-flash-lite، وبعده 3.1-flash-lite)، ولو موديل اتشال من جوجل بيتشال من القايمة ويتجرّب اللي بعده. المفاتيح المجانية مش بتغطي موديلات pro.</div>' +
        '<label class="lbl">مفتاح API</label>' +
        '<input id="gemKey" type="password" autocomplete="off" spellcheck="false" value="' + esc(k) + '" placeholder="الصق المفتاح هنا" style="direction:ltr">' +
        '<div class="sub" style="margin-top:4px">المفتاح بيفضل مكتوب هنا للجلسة دي بس، فمش هتحتاج تكتبه تاني إلا لو قفلت التاب.</div>' +
        '<label class="lbl" style="margin-top:10px">الموديل</label>' +
        (function () {
          const cur = App.geminiModel(); const list = App.cachedModels();
          if (!list.length) return '<input id="gemModel" type="text" autocomplete="off" value="' + esc(cur) + '" style="direction:ltr"><div class="sub" style="margin-top:4px">اضغط «اختبر الاتصال» وهيتعرض الموديلات المتاحة لمفتاحك.</div>';
          const all = list.indexOf(cur) > -1 ? list : [cur].concat(list);
          return '<select id="gemModel" style="direction:ltr">' + all.map((m) => '<option value="' + esc(m) + '"' + (m === cur ? ' selected' : '') + '>' + esc(m) + '</option>').join('') + '</select>';
        })() +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">' +
        '<button class="btn btn-primary" id="gemSave">حفظ للجلسة</button>' +
        '<button class="btn" id="gemTest">اختبر الاتصال</button>' +
        (k ? '<button class="btn" id="gemDel">حذف المفتاح</button>' : '') + '</div>' +
        '<div id="gemStatus" class="sub" style="margin-top:10px" aria-live="polite">' + (k ? 'مفتاح الجلسة: ' + esc(App.maskKey(k)) + ' — بيتشال لما تقفل التاب.' : 'مفيش مفتاح في الجلسة دي.') + '<br><small>نسخة الكود: ' + esc(App.BUILD) + '</small></div></div>';
      $('#gemSave').addEventListener('click', () => {
        const v = $('#gemKey').value.trim();
        if (v) App.setGeminiKey(v);
        App.setGeminiModel($('#gemModel').value.trim());
        App.toast('اتحفظ للجلسة — هيتشال لما تقفل التاب');
        App.renderSettings();
      });
      const del = $('#gemDel');
      if (del) del.addEventListener('click', () => { App.setGeminiKey(''); App.toast('اتحذف المفتاح من الجلسة'); App.renderSettings(); });
      $('#gemTest').addEventListener('click', async () => {
        const st = $('#gemStatus');
        const v = $('#gemKey').value.trim();
        if (v) App.setGeminiKey(v);
        const chosen = $('#gemModel').value.trim();
        if (chosen) App.setGeminiModel(chosen);
        st.textContent = 'بنجيب الموديلات المتاحة لمفتاحك…';
        try {
          const list = await App.listGeminiModels();
          if (!list.length) { st.textContent = '❌ المفتاح مقبول لكن مفيش موديلات بتدعم generateContent.'; return; }
          if (list.indexOf(App.geminiModel()) < 0) App.setGeminiModel(App.pickGeminiModel(list));
          st.textContent = 'اتلقى ' + list.length + ' موديل من جوجل (' + list.slice(0, 3).join('، ') + (list.length > 3 ? '…' : '') + '). بنجرّب ' + App.geminiModel() + '…';
          await App.geminiCall('رد بكلمة واحدة: تمام', { maxTokens: 64, onStatus: (m) => { st.textContent = m; } });
          const msg = App.geminiSwitched ? ' اتحوّل تلقائيًا (' + App.geminiSwitched + ') لأن الأول مكانش متاح أو مشغول.' : '';
          App.renderSettings();
          const st2 = $('#gemStatus');
          if (st2) st2.textContent = '✅ الاتصال شغال. الموديل اللي رد: ' + (App.geminiUsed || App.geminiModel()) + '.' + msg;
        } catch (err) {
          st.textContent = '❌ ' + App.gemErrMsg(err);
        }
      });
      // once a key is present the list is fetched from Google when the tab opens
      if (k && !App.cachedModels().length && !App._geminiFetchTried) {
        App._geminiFetchTried = true;
        const st0 = $('#gemStatus');
        if (st0) st0.textContent = 'بجيب قايمة الموديلات من جوجل…';
        App.listGeminiModels().then((list) => {
          if (list && list.length) App.setGeminiModel(App.geminiModel() || App.pickGeminiModel(list));
          App.renderSettings();
        }).catch((e) => { const s2 = $('#gemStatus'); if (s2) s2.textContent = '❌ ' + App.gemErrMsg(e); });
      }
      return;
    }

    if (tab === 'about') {
      body.innerHTML = '<div class="card"><h3>عن التطبيق</h3>' +
        '<p class="sub" style="margin-bottom:10px">مساحة عمل داخلية لـ A.S. Creative Studio: المكتب ثلاثي الأبعاد، الفريق، المهام، اليوم، والعملاء المحتملون. نسخة ١ — تعمل بالكامل في متصفحك.</p>' +
        '<div class="plist">' +
        '<div class="drow"><span>التخزين</span><span>localStorage في هذا المتصفح</span></div>' +
        '<div class="drow"><span>خادم / تسجيل دخول</span><span>لا يوجد</span></div>' +
        '<div class="drow"><span>المساعدون المتصلون</span><span>لا أحد — غير مربوط</span></div>' +
        '<div class="drow"><span>إرسال رسائل أو نشر</span><span>غير ممكن من هذا التطبيق</span></div>' +
        '<div class="drow"><span>نسخة البيانات</span><span>تصدير/استيراد JSON من تبويب البيانات</span></div>' +
        '</div></div>' +
        '<div class="card"><h3>الفروق التي نعرضها بصدق</h3><ul class="sub" style="margin:0;padding-inline-start:18px">' +
        '<li><strong>شخص حقيقي بحساب:</strong> شخص يعمل معك فعلًا.</li>' +
        '<li><strong>شخصية عرض:</strong> تمثيل بصري فقط — لا حساب ولا رسائل.</li>' +
        '<li><strong>مساعد ذكاء اصطناعي متصل:</strong> لا يظهر كخيار إلا بعد ربط تكامل حقيقي. في هذه النسخة لا يوجد أي مساعد متصل.</li>' +
        '</ul></div>';
    }
  };

  /* ---------- privacy bar (always visible) ---------- */
  function wirePrivBar() {
    const ex = document.getElementById('privExport');
    if (ex && !ex.__wired) {
      ex.__wired = true;
      ex.addEventListener('click', () => { App.exportFile(); App.toast('تم تنزيل نسخة JSON من بياناتك'); });
      const inp = document.getElementById('privImport');
      if (inp) inp.addEventListener('change', (e) => {
        const f = e.target.files[0];
        if (!f) return;
        const r = new FileReader();
        r.onload = () => {
          try { App.importJSON(String(r.result)); App.renderAll(); App.toast('تم استيراد مساحة العمل'); }
          catch (err) { App.toast('فشل الاستيراد: ' + err.message); }
        };
        r.readAsText(f);
      });
    }
  }
  document.addEventListener('DOMContentLoaded', wirePrivBar);
  if (document.readyState !== 'loading') setTimeout(wirePrivBar, 0);

  /* ---------- مناقشات الموظفين ---------- */
  App.discussOpenId = App.discussOpenId || '';
  App.discussRunning = false;

  function discCard(p, r, running) {
    const who = '<div class="dc-head"><b>' + esc((p && p.name) || '؟') + '</b><span>' + esc((p && p.role) || '') + '</span></div>';
    if (!r) return '<div class="dcard">' + who + '<p class="sub">' + (running ? 'مستني رد…' : '—') + '</p></div>';
    if (!r.ok) return '<div class="dcard dc-bad">' + who + '<p class="sub">فشل الرد' + (r.model ? ' — الموديل: ' + esc(r.model) : '') + '</p><p class="dc-err">' + esc(r.error || 'خطأ غير معروف') + '</p></div>';
    return '<div class="dcard">' + who + '<div class="dc-body">' + esc(r.text || '').replace(/\n/g, '<br>') + '</div>' +
      (r.model ? '<p class="dc-model">الموديل: ' + esc(r.model) + '</p>' : '') + '</div>';
  }

  App.renderDiscuss = function () {
    const host = $('#discussBody');
    if (!host) return;
    const list = App.state.discussions || [];
    const running = list.find((d) => d.status === 'running');
    const cur = list.find((d) => d.id === App.discussOpenId) || list[0] || null;
    const people = App.workPeople().slice(0, 8);
    const ops = App.opsPerson();
    const note = '<div class="notice warn" style="margin:12px 0"><strong>تكلفة صادقة:</strong> المناقشة الواحدة = حوالي ٩ طلبات من حصة جيمناي المجانية (٨ ردود + ملخص ' + esc((ops && ops.name) || 'ندى') + '). الحصة بتتصفّر نص الليل بتوقيت المحيط الهادي.</div>';

    let out = '<div class="card"><h3>اعرض موضوع على الفريق</h3>' +
      '<p class="sub">اكتب الموضوع، والفريق كله يرد من زاويته، و' + esc((ops && ops.name) || 'ندى') + ' تلخص الاعتراضات وتوصي.</p>' +
      note +
      '<label class="lbl" for="discussTopic">الموضوع</label>' +
      '<textarea id="discussTopic" rows="3" placeholder="مثال: نرفع سعر التصميم الواحد من ٤٠ لـ ٦٠ جنيه الشهر الجاي؟" ' + (running ? 'disabled' : '') + '></textarea>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">' +
      '<button class="btn btn-primary" id="discussGo"' + (running ? ' disabled' : '') + '>' + (running ? 'في مناقشة شغالة…' : 'اعرض على الفريق') + '</button>' +
      '</div></div>';

    if (list.length) {
      out += '<div class="card"><h3>مناقشات سابقة</h3><div class="dhist">' + list.map((d) =>
        '<button class="dchip' + (cur && d.id === cur.id ? ' is-on' : '') + '" data-disc="' + esc(d.id) + '">' +
        esc(String(d.topic || '').slice(0, 48)) + '<small>' + esc(App.fmtDate(App.toISO(new Date(d.at)))) + (d.status === 'running' ? ' · شغالة' : '') + '</small></button>').join('') + '</div></div>';
    }

    if (cur) {
      const byId = {};
      (cur.replies || []).forEach((r) => { byId[r.personId] = r; });
      const done = (cur.replies || []).length;
      out += '<div class="card"><div class="dc-topic"><b>الموضوع:</b> ' + esc(cur.topic) + '</div>' +
        '<p class="sub" style="margin-top:6px">' + esc(App.fmtDate(App.toISO(new Date(cur.at)))) + ' · ' + done + ' من ' + people.length + ' ردوا' +
        (cur.status === 'running' ? ' · شغالة دلوقتي' : cur.status === 'stopped' ? ' · اتوقفت (الصفحة اتقفلت)' : '') + '</p>' +
        (cur.summary ? '<div class="dcard dc-sum"><div class="dc-head"><b>' + esc((ops && ops.name) || 'ندى') + '</b><span>' + esc((ops && ops.role) || '') + ' · الملخص والتوصية</span></div>' +
          (cur.summary.ok ? '<div class="dc-body">' + esc(cur.summary.text || '').replace(/\n/g, '<br>') + '</div>' + (cur.summary.model ? '<p class="dc-model">الموديل: ' + esc(cur.summary.model) + '</p>' : '')
            : '<p class="sub">الملخص فشل' + (cur.summary.model ? ' — الموديل: ' + esc(cur.summary.model) : '') + '</p><p class="dc-err">' + esc(cur.summary.error || '') + '</p>') + '</div>'
          : (cur.status === 'running' ? '<div class="dcard dc-sum"><p class="sub">' + esc((ops && ops.name) || 'ندى') + ' بتستنى ردود الفريق قبل ما تلخص…</p></div>' : '')) +
        '<div class="dc-grid">' + people.map((p) => discCard(p, byId[p.id], cur.status === 'running')).join('') + '</div></div>';
    }

    host.innerHTML = out;
    const go = $('#discussGo');
    if (go) go.addEventListener('click', () => App.runDiscussion());
    $$('[data-disc]', host).forEach((b) => b.addEventListener('click', () => { App.discussOpenId = b.getAttribute('data-disc'); App.renderDiscuss(); }));
  };

  App.runDiscussion = async function () {
    const ta = $('#discussTopic');
    const topic = ta ? String(ta.value || '').trim() : '';
    if (!topic) { App.toast('اكتب الموضوع الأول'); return; }
    if (App.discussRunning || (App.state.discussions || []).some((d) => d.status === 'running')) { App.toast('في مناقشة شغالة بالفعل'); return; }
    if (!App.geminiKey()) { App.toast('حط مفتاح جيمناي في الإعدادات ← جيمناي الأول'); App.settingsTab = 'gemini'; App.goto('settings'); return; }
    const people = App.workPeople().slice(0, 8);
    if (!people.length) { App.toast('مفيش فريق في التطبيق'); return; }
    const d = { id: App.uid('d'), topic: topic, at: new Date().toISOString(), status: 'running', replies: [], summary: null, meeting: [] };
    people.forEach((p) => { d.meeting.push({ personId: p.id, prev: p.availability }); p.availability = 'في اجتماع'; });
    App.busyLines = App.busyLines || {};
    people.forEach((p) => { App.busyLines[p.id] = 'في اجتماع'; });
    if (App.Office3D && App.Office3D.refreshStatus) App.Office3D.refreshStatus();
    App.discussRunning = true;
    App.state.discussions = App.state.discussions || [];
    App.state.discussions.unshift(d);
    App.discussOpenId = d.id;
    App.save();
    if (App.Office3D && App.Office3D.setMeeting) App.Office3D.setMeeting(true);
    App.renderAll();
    try {
      await Promise.all(people.map(async (p) => {
        try {
          const text = await App.geminiCall(App.discussPrompt(p, topic), { maxTokens: 320 });
          d.replies.push({ personId: p.id, ok: true, text: String(text || '').slice(0, 1500), model: App.geminiUsed || '' });
        } catch (e) {
          d.replies.push({ personId: p.id, ok: false, error: App.gemErrMsg(e), model: App.geminiFailedModel || App.geminiUsed || '' });
        }
        App.save(); App.renderDiscuss();
      }));
      try {
        const sum = await App.geminiCall(App.discussSummaryPrompt(people, d.replies, topic), { maxTokens: 700 });
        d.summary = { ok: true, text: String(sum || '').slice(0, 3000), model: App.geminiUsed || '' };
      } catch (e) {
        d.summary = { ok: false, error: App.gemErrMsg(e), model: App.geminiFailedModel || App.geminiUsed || '' };
      }
    } finally {
      d.status = 'done';
      (d.meeting || []).forEach((m) => { const p = App.person(m.personId); if (p) p.availability = m.prev || 'متاح'; if (App.busyLines) delete App.busyLines[m.personId]; });
      if (App.Office3D && App.Office3D.refreshStatus) App.Office3D.refreshStatus();
      App.discussRunning = false;
      App.save();
      if (App.Office3D && App.Office3D.setMeeting) App.Office3D.setMeeting(false);
      App.renderAll();
      App.renderDiscuss();
    }
  };

  /* ---------- render all ---------- */

  /* ---------- dark shell: sidebar, top bar, company profile ---------- */
  App.SIDEBAR_ROWS = [
    { key: 'offers', label: 'العروض', view: 'board' },
    { key: 'clients', label: 'العملاء', view: 'leads' },
    { key: 'alerts', label: 'التنبيه', view: 'today' },
    { key: 'dates', label: 'المواعيد', view: 'today' },
    { key: 'money', label: 'المالية', view: null },
    { key: 'catalog', label: 'الكتالوج', view: null },
    { key: 'inquiry', label: 'الاستعلام', view: 'discuss' },
    { key: 'agents', label: 'الوكلاء', view: 'settings' },
    { key: 'work', label: 'مساحة عملك', view: 'company' },
    { key: 'settings', label: 'الإعدادات', view: 'settings' }
  ];

  App.renderSidebar = function () {
    const host = $('#sidebarList');
    if (!host) return;
    const c = App.counts ? App.counts() : {};
    const view = App.currentView || 'office';
    host.innerHTML = App.SIDEBAR_ROWS.map((r) => {
      const n = c[r.key];
      const shown = (n === null || n === undefined) ? '—' : String(n);
      const active = r.view === view ? ' is-active' : '';
      return '<button class="sb-row' + active + '" data-sb-view="' + (r.view || '') + '" data-sb-label="' + esc(r.label) + '">' +
        '<span class="sb-name">' + esc(r.label) + '</span>' +
        '<span class="sb-count' + (n ? ' has' : '') + '">' + esc(shown) + '</span></button>';
    }).join('');
    $$('[data-sb-view]', host).forEach((b) => b.addEventListener('click', () => {
      const v = b.getAttribute('data-sb-view');
      App.closeSidebar();
      if (!v) { App.toast('«' + b.getAttribute('data-sb-label') + '» لسه مفيش بيانات متصلة بيه'); return; }
      App.goto(v);
      App.renderSidebar();
    }));
    const dateEl = $('#topDate');
    if (dateEl) {
      const d = new Date();
      const days = ['الأحد', 'الاتنين', 'التلاتا', 'الأربع', 'الخميس', 'الجمعة', 'السبت'];
      const months = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
      dateEl.textContent = days[d.getDay()] + ' ' + d.getDate() + ' ' + months[d.getMonth()];
    }
    const badge = $('#decideBadge');
    if (badge) {
      const n = c.alerts || 0;
      badge.textContent = String(n);
      badge.hidden = !n;
    }
    const ver = $('#sbVer');
    if (ver) ver.textContent = 'نسخة ' + String(App.BUILD || '').replace('2026-12-09', '');
  };

  App.toggleSidebar = function (force) {
    const sb = $('#sidebar');
    const scrim = $('#sbScrim');
    const btn = $('#btnSidebar');
    if (!sb) return;
    const open = force === undefined ? !sb.classList.contains('is-open') : !!force;
    sb.classList.toggle('is-open', open);
    if (scrim) scrim.hidden = !open;
    if (btn) btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  };
  App.closeSidebar = function () { App.toggleSidebar(false); };

  App.renderCompany = function () {
    const host = $('#companyBody');
    if (!host) return;
    const c = App.state.company || (App.state.company = { name: '', field: '', offers: '', serves: '', banned: [], terms: [], rules: [] });
    const list = (key, title, hint) => {
      const items = c[key] || [];
      return '<div class="cmp-list" data-cmp-list="' + key + '">' +
        '<div class="cmp-list-head"><strong>' + esc(title) + '</strong><small>' + esc(hint) + '</small></div>' +
        '<div class="cmp-chips">' + (items.length ? items.map((x, i) => '<span class="cmp-chip">' + esc(x) + '<button class="cmp-x" data-cmp-del="' + key + '" data-cmp-idx="' + i + '" aria-label="حذف">×</button></span>').join('') : '<span class="sub">لسه فاضي</span>') + '</div>' +
        '<div class="cmp-add"><input type="text" id="cmpAdd-' + key + '" placeholder="أضف عنصر واضغط إضافة"><button class="btn btn-sm" data-cmp-add="' + key + '">إضافة</button></div>' +
        '</div>';
    };
    host.innerHTML =
      '<div class="cmp-grid">' +
      '<div class="card cmp-card"><h3>هوية الشركة</h3>' +
      '<div class="field"><label for="cmpName">اسم الشركة</label><input id="cmpName" type="text" value="' + esc(c.name || '') + '"></div>' +
      '<div class="field"><label for="cmpField">المجال / العمل</label><input id="cmpField" type="text" value="' + esc(c.field || '') + '"></div>' +
      '<div class="field"><label for="cmpOffers">ماذا تقدم</label><textarea id="cmpOffers" style="min-height:80px">' + esc(c.offers || '') + '</textarea></div>' +
      '<div class="field"><label for="cmpServes">من تخدم</label><textarea id="cmpServes" style="min-height:70px">' + esc(c.serves || '') + '</textarea></div>' +
      '<button class="btn btn-accent" id="cmpSave">حفظ هوية الشركة</button>' +
      '</div>' +
      '<div class="card cmp-card"><h3>قائمة المحظورات والمصطلحات والقواعد</h3>' +
      list('banned', 'محظورات', 'ممنوع تكتبها أو تعملها') +
      list('terms', 'مصطلحات', 'كلمات الفريق بيستخدمها') +
      list('rules', 'قواعد عامة', 'قواعد ثابتة في كل شغل') +
      '</div>' +
      '</div>';
    const save = $('#cmpSave');
    if (save) save.addEventListener('click', () => {
      c.name = $('#cmpName').value.trim();
      c.field = $('#cmpField').value.trim();
      c.offers = $('#cmpOffers').value.trim();
      c.serves = $('#cmpServes').value.trim();
      App.save();
      App.toast('اتحفظ ملف الشركة');
      App.renderSidebar();
    });
    $$('[data-cmp-add]', host).forEach((b) => b.addEventListener('click', () => {
      const key = b.getAttribute('data-cmp-add');
      const inp = $('#cmpAdd-' + key);
      const v = inp ? inp.value.trim() : '';
      if (!v) { App.toast('اكتب حاجة الأول'); return; }
      c[key] = c[key] || [];
      c[key].push(v.slice(0, 120));
      App.save();
      App.renderCompany();
    }));
    $$('[data-cmp-del]', host).forEach((b) => b.addEventListener('click', () => {
      const key = b.getAttribute('data-cmp-del');
      const idx = Number(b.getAttribute('data-cmp-idx'));
      if (c[key]) c[key].splice(idx, 1);
      App.save();
      App.renderCompany();
    }));
  };


  /* ---------- «الشركة دلوقتي»: shared state view (read-only, fed from outside) ---------- */
  App.SHARED_STATUS = {
    working: { label: 'شغّال دلوقتي', cls: 'is-working' },
    waiting: { label: 'مستني حد يسلّمه', cls: 'is-waiting' },
    idle: { label: 'فاضي', cls: 'is-idle' }
  };
  App.sharedStatus = function (e) {
    return App.SHARED_STATUS[String((e && e.status) || 'idle')] || App.SHARED_STATUS.idle;
  };
  App.fmtSharedWhen = function (iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso);
    return App.fmtDate(App.toISO(d)) + ' · ' + d.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
  };

  App.renderShared = function () {
    const host = $('#sharedWrap');
    if (!host) return;
    const s = App.shared || {};
    const list = s.employees || [];
    const head = '<div class="sh-head"><div><h3>الشركة دلوقتي</h3>' +
      '<p class="sub" id="shSub">' + (s.updatedAt ? 'آخر تحديث ' + esc(App.fmtSharedWhen(s.updatedAt)) + (s.source ? ' · مصدر: ' + esc(s.source) : '') : 'لسه مفيش تحديث من التشغيل الخارجي') +
      (s.status === 'cached' ? ' · نسخة محفوظة في المتصفح' : '') + '</p></div>' +
      '<button class="btn btn-sm" id="shRefresh">تحديث الحالة</button></div>';
    if (!list.length) {
      host.innerHTML = head + '<p class="sh-empty">' +
        (s.status === 'loading' ? 'بيقرأ حالة الشركة…' : 'مفيش حالة مشتركة لسه. الصفحة بتقرأ ملف <code>company-state.json</code> جنب الصفحة، والتشغيل الخارجي هو اللي بيكتبه.') +
        '</p>';
      const b = $('#shRefresh', host);
      if (b) b.addEventListener('click', () => App.loadSharedState());
      return;
    }
    const cards = list.map((e, i) => {
      const st = App.sharedStatus(e);
      const mine = App.sharedByPerson(App.state.people.filter((p) => String(p.name).trim() === String(e.name).trim())[0]);
      const task = e.currentTask || null;
      const d = e.lastDelivery || null;
      const to = e.handedTo || null;
      return '<article class="sh-card ' + st.cls + '">' +
        '<div class="sh-top"><span class="sh-dot"></span><b class="sh-name">' + esc(e.name) + '</b>' +
        '<span class="sh-pill ' + st.cls + '">' + esc(st.label) + '</span></div>' +
        (e.role ? '<div class="sh-role">' + esc(e.role) + '</div>' : '') +
        (task ? '<div class="sh-task"><span>شغّال على</span><b>' + esc(task.title || '') + '</b>' +
          (task.topic ? '<small>' + esc(task.topic) + '</small>' : '') + '</div>' : '') +
        (d ? '<div class="sh-del">' +
          (d.imageUrl ? '<img class="sh-thumb" src="' + esc(App.sharedAsset(d.imageUrl)) + '" alt="' + esc(d.imageAlt || 'صورة التسليم') + '" loading="lazy">' : '<span class="sh-thumb sh-thumb-empty">بدون صورة</span>') +
          '<div class="sh-del-body"><b>' + esc(d.title || 'تسليم') + '</b>' +
          (d.summary ? '<p>' + esc(String(d.summary).slice(0, 140)) + '</p>' : '') +
          '<button class="btn btn-sm" data-sh-open="' + i + '">افتح التسليم</button></div></div>' : '') +
        (to ? '<div class="sh-fwd">↪ سلّم لـ <b>' + esc(to.name || '') + '</b>' + (to.why ? ' — ' + esc(to.why) : '') +
          (to.at ? '<small>' + esc(App.fmtSharedWhen(to.at)) + '</small>' : '') + '</div>' : '') +
        '</article>';
    }).join('');
    const chain = (s.chain || []).length ? '<div class="sh-chain"><b>سلسلة التسليم:</b> ' + s.chain.map((c) =>
      '<span class="sh-step">' + esc(c.from || '؟') + ' ← ' + esc(c.to || '؟') + (c.why ? ' <small>(' + esc(c.why) + ')</small>' : '') + '</span>').join('<span class="sh-arrow">·</span>') + '</div>' : '';
    host.innerHTML = head + '<div class="sh-grid">' + cards + '</div>' + chain;
    const b = $('#shRefresh', host);
    if (b) b.addEventListener('click', () => App.loadSharedState());
    $$('[data-sh-open]', host).forEach((btn) => btn.addEventListener('click', () => {
      App.openSharedDelivery(Number(btn.getAttribute('data-sh-open')));
    }));
  };

  App.openSharedDelivery = function (i) {
    const e = ((App.shared && App.shared.employees) || [])[i];
    const d = e && e.lastDelivery;
    if (!d) { App.toast('مفيش تسليم في السجل ده'); return; }
    const img = d.imageUrl ? '<img class="sh-full" src="' + esc(App.sharedAsset(d.imageUrl)) + '" alt="' + esc(d.imageAlt || 'صورة التسليم') + '">' : '';
    const html = '<div class="modal-head"><h3>' + esc(d.title || 'تسليم') + ' — ' + esc(e.name) + '</h3>' +
      '<button class="close-x" data-close aria-label="إغلاق">×</button></div>' +
      '<div class="modal-body">' +
      '<p class="sub">' + esc(App.fmtSharedWhen(d.at)) + (d.model ? ' · ' + esc(d.model) : '') + '</p>' +
      (d.research ? '<div class="sh-block"><h4>البحث</h4><p>' + esc(d.research).replace(/\n/g, '<br>') + '</p></div>' : '') +
      (d.caption ? '<div class="sh-block"><h4>الكابشن</h4><pre class="sh-caption" id="shCaption">' + esc(d.caption) + '</pre>' +
        '<button class="btn btn-sm" id="shCopy">انسخ الكابشن</button></div>' : '') +
      (img ? '<div class="sh-block"><h4>التصميم</h4>' + img + '</div>' : '') +
      (e.handedTo ? '<div class="sh-block"><h4>الخطوة الجاية</h4><p>سلّم لـ <b>' + esc(e.handedTo.name || '') + '</b>' + (e.handedTo.why ? ' — ' + esc(e.handedTo.why) : '') + '</p></div>' : '') +
      '</div><div class="modal-foot"><span class="spacer"></span><button class="btn btn-ghost" data-close>إغلاق</button></div>';
    App.openModal(html, (root) => {
      const cp = $('#shCopy', root);
      if (cp) cp.addEventListener('click', async () => {
        const txt = String(d.caption || '');
        try { await navigator.clipboard.writeText(txt); App.toast('اتنسخ الكابشن'); }
        catch (err) { const pre = $('#shCaption', root); if (pre) { const r = document.createRange(); r.selectNodeContents(pre); const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r); } App.toast('حدد الكابشن وانسخه'); }
      });
    });
  };

  App.renderAll = function () {
    if (App.renderCoord) App.renderCoord();
    if (App.renderDiscuss) App.renderDiscuss();
    if (App.renderCompany) App.renderCompany();
    if (App.renderSidebar) App.renderSidebar();
    if (App.renderShared) App.renderShared();
    App.renderNav();
    App.renderBoard();
    App.renderToday();
    App.renderLeads();
    App.renderSettings();
    const banner = $('#sampleBanner');
    if (banner) {
      const hasSample = App.state.people.some((p) => p.sample) || App.state.tasks.some((t) => t.sample) || App.state.leads.some((l) => l.sample);
      banner.hidden = !hasSample || App.state.settings.sampleBannerDismissed;
    }
    if (App.Office3D && App.Office3D.isReady()) App.Office3D.refresh();
    const ss = $('#saveState');
    if (ss) ss.textContent = App.lastSaved ? 'محفوظ · ' + App.lastSaved.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }) : 'محفوظ';
  };
})();
