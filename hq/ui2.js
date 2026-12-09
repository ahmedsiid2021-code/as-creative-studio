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
      (h.note ? '<p>ملاحظة: ' + esc(h.note) + '</p>' : '') + '</div>').join('');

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
        '<div><h3>الفريق (' + App.state.people.length + ')</h3><p class="sub">أضف، عدّل، أو احذف أي شخص. النوع يوضّح هل هو شخص حقيقي أم شخصية عرض أم مساعد متصل.</p></div>' +
        '<button class="btn btn-primary" id="btnAddPerson">+ شخص</button></div>' +
        '<div class="plist">' + App.state.people.map((p) => {
          const ty = App.PERSON_TYPES[p.type] || App.PERSON_TYPES.character;
          return '<div class="prow"><span class="avatar" style="background:' + esc(p.color) + '">' + esc(App.initial(p.name)) + '</span>' +
            '<div class="who"><strong>' + esc(p.name) + ' <span class="badge ' + ty.cls + '">' + esc(ty.label) + '</span>' + (p.sample ? ' <span class="badge sample">تجريبي</span>' : '') + '</strong>' +
            '<small>' + esc(p.role || 'بدون دور') + ' · ' + esc(App.deptName(p.deptId)) + ' · ' + esc(p.availability) + '</small></div>' +
            '<div class="acts"><button class="btn btn-sm" data-edit-person="' + esc(p.id) + '">تعديل</button>' +
            '<button class="btn btn-sm btn-danger" data-del-person="' + esc(p.id) + '">حذف</button></div></div>';
        }).join('') + '</div></div>';
      $('#btnAddPerson').addEventListener('click', () => App.openPersonModal(null));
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

  /* ---------- render all ---------- */
  App.renderAll = function () {
    if (App.renderCoord) App.renderCoord();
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
