/* ===== ui.js — rendering for board, today, leads, settings, cards, modals ===== */
(function () {
  const App = (window.App = window.App || {});
  const esc = (s) => App.esc(s);
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.prototype.slice.call((root || document).querySelectorAll(sel));

  /* ---------- toast ---------- */
  let toastTimer = null;
  App.toast = function (msg) {
    const el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 2600);
  };

  /* ---------- shared bits ---------- */
  function avatar(name, color, size) {
    const s = size || 22;
    return '<span class="avatar" style="background:' + esc(color || '#12695a') + ';width:' + s + 'px;height:' + s + 'px;font-size:' + Math.round(s * 0.48) + 'px">' + esc(App.initial(name)) + '</span>';
  }
  function duePill(t) {
    if (t.status === 'done') return '<span class="pill due">سُلّمت</span>';
    const d = App.dayDiff(t.due);
    if (d === null) return '<span class="pill due">بدون تاريخ</span>';
    if (d < 0) return '<span class="pill due late">متأخرة ' + Math.abs(d) + ' يوم</span>';
    if (d === 0) return '<span class="pill due today">تستحق اليوم</span>';
    if (d === 1) return '<span class="pill due">غدًا</span>';
    return '<span class="pill due">بعد ' + d + ' يوم</span>';
  }
  App.statusBadge = function (status) {
    const s = App.STATUSES.find((x) => x.id === status) || App.STATUSES[0];
    return '<span class="pill" style="background:' + s.color + '1a;color:' + s.color + '">' + esc(s.label) + '</span>';
  };

  /* ---------- nav lists (office side) ---------- */
  App.renderNav = function () {
    const dn = $('#deptNav');
    if (dn) {
      dn.innerHTML = App.state.departments.map((d) => {
        const n = App.peopleOfDept(d.id).length;
        const open = App.state.tasks.filter((t) => t.deptId === d.id && t.status !== 'done').length;
        return '<li><button data-dept="' + esc(d.id) + '"><span class="dot" style="background:' + esc(d.color) + '"></span>' +
          esc(d.name) + '<span class="nav-meta">' + n + ' · ' + open + ' مهمة</span></button></li>';
      }).join('') || '<li><button disabled>لا أقسام</button></li>';
    }
    const pn = $('#peopleNav');
    if (pn) {
      pn.innerHTML = App.state.people.map((p) => {
        const open = App.tasksOfPerson(p.id).length;
        return '<li><button data-person="' + esc(p.id) + '">' + avatar(p.name, p.color, 18) +
          esc(p.name) + '<span class="nav-meta">' + (p.availability || '') + (open ? ' · ' + open : '') + '</span></button></li>';
      }).join('') || '<li><button disabled>لا أحد في الفريق بعد</button></li>';
    }
    const legend = $('#officeLegend');
    if (legend) {
      legend.innerHTML = App.state.departments.slice(0, 7).map((d) =>
        '<span class="legend-item"><span class="legend-dot" style="background:' + esc(d.color) + '"></span>' + esc(d.name) + '</span>'
      ).join('');
    }
  };

  /* ---------- board ---------- */
  App.boardFilters = { ownerId: '', deptId: '' };

  App.renderBoard = function () {
    const board = $('#board');
    if (!board) return;
    const ownerSel = $('#boardOwnerFilter');
    const deptSel = $('#boardDeptFilter');
    if (ownerSel) {
      ownerSel.innerHTML = '<option value="">كل المسؤولين</option>' + App.state.people.map((p) =>
        '<option value="' + esc(p.id) + '"' + (App.boardFilters.ownerId === p.id ? ' selected' : '') + '>' + esc(p.name) + '</option>').join('');
    }
    if (deptSel) {
      deptSel.innerHTML = '<option value="">كل الأقسام</option>' + App.state.departments.map((d) =>
        '<option value="' + esc(d.id) + '"' + (App.boardFilters.deptId === d.id ? ' selected' : '') + '>' + esc(d.name) + '</option>').join('');
    }
    let tasks = App.state.tasks.slice();
    if (App.boardFilters.ownerId) tasks = tasks.filter((t) => t.ownerId === App.boardFilters.ownerId);
    if (App.boardFilters.deptId) tasks = tasks.filter((t) => t.deptId === App.boardFilters.deptId);

    board.innerHTML = App.STATUSES.map((s) => {
      const list = tasks.filter((t) => t.status === s.id);
      return '<section class="col" data-status="' + s.id + '">' +
        '<div class="col-head"><span class="cbar" style="background:' + s.color + '"></span>' +
        '<span class="cname">' + esc(s.label) + '</span><span class="ccount">' + list.length + '</span></div>' +
        '<div class="cards">' + (list.length ? list.map(taskCard).join('') : '<div class="empty">لا مهام هنا</div>') + '</div></section>';
    }).join('');

    const sub = $('#boardSub');
    if (sub) {
      const open = App.state.tasks.filter((t) => t.status !== 'done').length;
      sub.textContent = open + ' مهمة مفتوحة من ' + App.state.tasks.length + ' · اسحب البطاقة بين الأعمدة أو استخدم قائمة النقل على الهاتف';
    }
    bindBoard();
  };

  /* WhatsApp hand-off: builds a wa.me link with prefilled Arabic text.
     It only opens WhatsApp with the text ready; nothing is ever sent from here. */
  App.WA_NUMBER = '16508702892';
  App.waText = function (t) {
    const owner = App.person(t.ownerId);
    const name = owner ? owner.name : 'بدون مسؤول';
    let msg = 'مهمة لـ ' + name + ': ' + (t.title || '') + '.';
    const d = (t.output || '').trim();
    if (d) msg += ' ' + d + (/[.؟!]$/.test(d) ? '' : '.');
    msg += ' عايز النتايج.';
    return msg;
  };
  App.waLink = function (t) {
    return 'https://wa.me/' + App.WA_NUMBER + '?text=' + encodeURIComponent(App.waText(t));
  };

  function taskCard(t) {
    const owner = App.person(t.ownerId) || { name: 'بدون مسؤول', color: '#8b948f' };
    const dept = App.dept(t.deptId) || {};
    return '<article class="tcard" draggable="true" data-task="' + esc(t.id) + '" tabindex="0">' +
      '<h4>' + esc(t.title) + '</h4>' +
      '<div class="proj">' + esc(t.project || 'بدون مشروع') + ' · ' + esc(dept.name || 'بدون قسم') + '</div>' +
      '<div class="meta">' + avatar(owner.name, owner.color, 20) + '<span>' + esc(owner.name) + '</span>' + duePill(t) +
      (t.decision ? '<span class="pill decision">قرار مطلوب</span>' : '') + '</div>' +
      (t.output ? '<div class="out">المخرج: ' + esc(t.output) + '</div>' : '') +
      '<a class="wa-run" href="' + esc(App.waLink(t)) + '" target="_blank" rel="noopener noreferrer"' +
      ' data-wa-task="' + esc(t.id) + '" title="يفتح واتساب برسالة جاهزة — لا يُرسل شيئًا تلقائيًا" aria-label="نفّذ المهمة عبر واتساب">نفّذ</a>' +
      '<button class="gem-run" data-gem-task="' + esc(t.id) + '" title="جيمناي ينفّذ المهمة ويوريك مسودة جوه التطبيق">✨ شغّلها بجيمناي</button>' +
      '<div class="gem-panel" data-gem-panel="' + esc(t.id) + '" hidden></div>' +
      '<div class="col-move"><select class="move-sel" data-task-id="' + esc(t.id) + '" aria-label="نقل المهمة">' +
      App.STATUSES.map((s) => '<option value="' + s.id + '"' + (s.id === t.status ? ' selected' : '') + '>نقل إلى: ' + esc(s.label) + '</option>').join('') +
      '</select></div></article>';
  }

  function bindBoard() {
    $$('#board .tcard').forEach((card) => {
      card.addEventListener('click', (e) => {
        if (e.target.closest('select') || e.target.closest('a') || e.target.closest('button') || e.target.closest('.gem-panel')) return;
        App.openTaskModal(card.getAttribute('data-task'));
      });
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') App.openTaskModal(card.getAttribute('data-task'));
      });
      card.addEventListener('dragstart', (e) => {
        e.dataTransfer.setData('text/plain', card.getAttribute('data-task'));
        card.classList.add('dragging');
      });
      card.addEventListener('dragend', () => card.classList.remove('dragging'));
    });
    $$('#board .col').forEach((col) => {
      col.addEventListener('dragover', (e) => { e.preventDefault(); col.classList.add('is-drop'); });
      col.addEventListener('dragleave', () => col.classList.remove('is-drop'));
      col.addEventListener('drop', (e) => {
        e.preventDefault();
        col.classList.remove('is-drop');
        const id = e.dataTransfer.getData('text/plain');
        if (id) { App.moveTask(id, col.getAttribute('data-status')); App.renderAll(); }
      });
    });
    $$('#board [data-gem-task]').forEach((b) => {
      b.addEventListener('click', (e) => { e.stopPropagation(); App.runGeminiForTask(b.getAttribute('data-gem-task')); });
    });
    $$('#board .move-sel').forEach((sel) => {
      sel.addEventListener('change', () => {
        App.moveTask(sel.getAttribute('data-task-id'), sel.value);
        App.renderAll();
        App.toast('نُقلت المهمة إلى: ' + App.statusLabel(sel.value));
      });
    });
  }

  /* ---------- today ---------- */
  App.renderToday = function () {
    const grid = $('#todayGrid');
    if (!grid) return;
    const b = App.todayBuckets();
    const sub = $('#todaySub');
    if (sub) sub.textContent = b.late.length + ' متأخرة · ' + b.today.length + ' تستحق اليوم · ' + b.decision.length + ' تنتظر قرارك';
    const badge = $('#todayBadge');
    if (badge) {
      const n = b.late.length + b.decision.length;
      badge.textContent = n;
      badge.hidden = n === 0;
    }
    const col = (cls, title, desc, items) =>
      '<section class="today-col ' + cls + '"><h3>' + title + ' <span class="tcount">' + items.length + '</span></h3>' +
      '<p class="tdesc">' + desc + '</p>' +
      (items.length ? items.map(titem).join('') : '<div class="empty">لا شيء هنا الآن</div>') + '</section>';
    grid.innerHTML =
      col('late', 'متأخرة', 'تجاوزت تاريخ التسليم ولم تُكتمل بعد', b.late) +
      col('today', 'تستحق اليوم', 'موعد التسليم اليوم', b.today) +
      col('decision', 'بانتظار قرارك', 'مهام في المراجعة أو تحتاج موافقتك', b.decision);
    $$('#todayGrid .titem').forEach((el) => el.addEventListener('click', () => App.openTaskModal(el.getAttribute('data-task'))));
  };

  function titem(t) {
    const owner = App.person(t.ownerId) || { name: 'بدون مسؤول' };
    return '<button class="titem" data-task="' + esc(t.id) + '"><span class="t1">' + esc(t.title) + '</span>' +
      '<span class="t2">' + esc(owner.name) + ' · ' + esc(App.deptName(t.deptId)) + ' · ' + duePill(t) + ' · ' + App.statusBadge(t.status) + '</span></button>';
  }

  /* ---------- leads ---------- */
  App.renderLeads = function () {
    const wrap = $('#leadsWrap');
    if (!wrap) return;
    const leads = App.state.leads;
    const stageOpts = (cur) => App.LEAD_STAGES.map((s) => '<option value="' + esc(s) + '"' + (s === cur ? ' selected' : '') + '>' + esc(s) + '</option>').join('');
    const stageColor = (s) => ({ 'جديد': '#3f6fd8', 'تم التواصل': '#c07a12', 'عرض سعر مرسل': '#7a52c7', 'تفاوض': '#b3352f', 'عميل': '#1f7a4d', 'مرفوض': '#8b948f' })[s] || '#8b948f';

    const rows = leads.map((l) => {
      const late = l.nextDate && App.dayDiff(l.nextDate) < 0 && l.stage !== 'عميل' && l.stage !== 'مرفوض';
      return '<tr data-lead="' + esc(l.id) + '">' +
        '<td><input data-f="name" value="' + esc(l.name) + '" aria-label="الاسم"></td>' +
        '<td><input data-f="contact" value="' + esc(l.contact || '') + '" aria-label="جهة الاتصال" style="min-width:90px"></td>' +
        '<td><select data-f="stage">' + stageOpts(l.stage) + '</select></td>' +
        '<td><input type="date" data-f="lastContact" value="' + esc(l.lastContact || '') + '"></td>' +
        '<td><input data-f="nextAction" value="' + esc(l.nextAction || '') + '" aria-label="الإجراء التالي"></td>' +
        '<td><input type="date" data-f="nextDate" value="' + esc(l.nextDate || '') + '" style="' + (late ? 'border-color:#e0a5a0;background:#fdf3f2' : '') + '"></td>' +
        '<td class="lead-actions"><button class="btn btn-sm btn-danger" data-del-lead="' + esc(l.id) + '">حذف</button></td>' +
        '</tr>';
    }).join('');

    const cards = leads.map((l) => {
      const late = l.nextDate && App.dayDiff(l.nextDate) < 0 && l.stage !== 'عميل' && l.stage !== 'مرفوض';
      return '<div class="card" data-lead="' + esc(l.id) + '" style="margin:0">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px">' +
        '<strong>' + esc(l.name) + '</strong>' +
        '<span class="lead-stage" style="background:' + stageColor(l.stage) + '1a;color:' + stageColor(l.stage) + '">' + esc(l.stage) + '</span></div>' +
        '<div class="field"><label>جهة الاتصال</label><input data-f="contact" value="' + esc(l.contact || '') + '"></div>' +
        '<div class="field"><label>المرحلة</label><select data-f="stage">' + stageOpts(l.stage) + '</select></div>' +
        '<div class="row2"><div class="field"><label>آخر تواصل</label><input type="date" data-f="lastContact" value="' + esc(l.lastContact || '') + '"></div>' +
        '<div class="field"><label>تاريخ الإجراء التالي</label><input type="date" data-f="nextDate" value="' + esc(l.nextDate || '') + '" style="' + (late ? 'border-color:#e0a5a0' : '') + '"></div></div>' +
        '<div class="field"><label>الإجراء التالي</label><input data-f="nextAction" value="' + esc(l.nextAction || '') + '"></div>' +
        (late ? '<div class="notice warn" style="margin-bottom:8px">الإجراء التالي متأخر</div>' : '') +
        '<button class="btn btn-sm btn-danger" data-del-lead="' + esc(l.id) + '">حذف العميل</button></div>';
    }).join('');

    wrap.innerHTML =
      '<table class="leads"><thead><tr><th>الاسم</th><th>جهة الاتصال</th><th>المرحلة</th><th>آخر تواصل</th><th>الإجراء التالي</th><th>تاريخ الإجراء</th><th></th></tr></thead>' +
      '<tbody>' + (rows || '<tr><td colspan="7" class="empty">لا عملاء محتملين بعد</td></tr>') + '</tbody></table>' +
      '<div class="leads-mobile">' + (cards || '<div class="empty">لا عملاء محتملين بعد</div>') + '</div>';

    $$('#leadsWrap [data-f]').forEach((inp) => {
      inp.addEventListener('change', () => {
        const host = inp.closest('[data-lead]');
        const id = host.getAttribute('data-lead');
        const f = inp.getAttribute('data-f');
        const patch = {}; patch[f] = inp.value;
        App.updateLead(id, patch);
        App.log('lead-edit', 'حدّثت بيانات عميل محتمل', id);
        App.save();
        App.renderLeads();
        App.toast('تم الحفظ');
      });
    });
    $$('#leadsWrap [data-del-lead]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (confirm('حذف هذا العميل المحتمل نهائيًا؟')) {
          App.deleteLead(btn.getAttribute('data-del-lead'));
          App.renderAll();
        }
      });
    });
  };

  /* ---------- Gemini run on a task card ---------- */
  const GEM_NOTE = 'مسودة جوه التطبيق بس — مفيش أي إرسال لأي عميل.';
  function gemHead(ownerName) {
    return '<div class="gem-head"><b>جيمناي · ' + esc(ownerName || 'بدون مسؤول') + '</b>' +
      '<span class="gem-x" role="button" tabindex="0" aria-label="إغلاق">×</span></div>';
  }
  function gemClose(panel) { panel.hidden = true; panel.innerHTML = ''; }
  App.gemErrMsg = function (err) {
    if (err.code === 'no-key') return 'مفيش مفتاح جيمناي محفوظ. افتح الإعدادات ← جيمناي، حطّ المفتاح، وبعدها جرّب تاني.';
    if (err.code === 'network') return 'المتصفح مش قادر يوصل لجيمناي (الشبكة أو مانع إعلانات بيمنع الاتصال). جرّب شبكة تانية أو اقفل المانع، وبعدها جرّب تاني.';
    return err.message;
  };

  App.runGeminiForTask = async function (taskId) {
    const t = App.task(taskId);
    if (!t) return;
    const panel = document.querySelector('[data-gem-panel="' + taskId + '"]');
    if (!panel) return;
    const owner = App.person(t.ownerId) || {};
    panel.hidden = false;
    panel.innerHTML = gemHead(owner.name) +
      '<div class="gem-body gem-loading"><span class="gem-spin" aria-hidden="true"></span> جيمناي بيشتغل على المهمة…</div>' +
      '<p class="gem-note">' + GEM_NOTE + '</p>';
    panel.querySelector('.gem-x').addEventListener('click', () => gemClose(panel));
    try {
      const text = await App.geminiCall(App.geminiPrompt(owner, t), { maxTokens: 1400, onStatus: (m) => {
        const ld = panel.querySelector('.gem-loading');
        if (ld) ld.innerHTML = '<span class="gem-spin" aria-hidden="true"></span> ' + esc(m);
      } });
      panel.innerHTML = gemHead(owner.name) +
        '<div class="gem-body">' + esc(text).replace(/\n/g, '<br>') + '</div>' +
        '<div class="gem-actions"><button class="btn btn-primary btn-sm" data-gem-save="1">احفظ كتسليم</button>' +
        '<button class="btn btn-sm" data-gem-close="1">إغلاق</button></div>' +
        (App.geminiSwitched ? '<p class="gem-note">اللي رد: ' + esc(App.geminiUsed) + ' (جوجل كان مشغول على ' + esc(App.geminiSwitched.split(' ← ')[0]) + ')</p>' : '<p class="gem-note">الموديل: ' + esc(App.geminiUsed) + '</p>') +
        '<p class="gem-note">' + GEM_NOTE + ' «احفظ كتسليم» بيسجل النتيجة في سجل تسليم المهمة باسم ' + esc(owner.name || 'المسؤول') + ' ووقتها، وينقلها لـ«بانتظار المراجعة».</p>';
      panel.querySelector('.gem-x').addEventListener('click', () => gemClose(panel));
      panel.querySelector('[data-gem-close]').addEventListener('click', () => gemClose(panel));
      panel.querySelector('[data-gem-save]').addEventListener('click', () => { App.saveGeminiAsDelivery(taskId, text); });
    } catch (err) {
      panel.innerHTML = gemHead(owner.name) +
        '<div class="gem-body gem-err">' + esc(App.gemErrMsg(err)) + '</div>' +
        '<div class="gem-actions"><button class="btn btn-sm" data-gem-settings="1">إعدادات جيمناي</button>' +
        '<button class="btn btn-sm" data-gem-close="1">إغلاق</button></div>' +
        '<p class="gem-note">' + GEM_NOTE + '</p>';
      panel.querySelector('.gem-x').addEventListener('click', () => gemClose(panel));
      panel.querySelector('[data-gem-close]').addEventListener('click', () => gemClose(panel));
      panel.querySelector('[data-gem-settings]').addEventListener('click', () => { gemClose(panel); App.settingsTab = 'gemini'; App.goto('settings'); App.renderAll(); });
    }
  };

  App.saveGeminiAsDelivery = function (taskId, text) {
    const t = App.task(taskId);
    if (!t) return;
    const owner = App.person(t.ownerId) || {};
    App.addHandover(taskId, {
      fromPersonId: t.ownerId,
      toPersonId: t.ownerId,
      delivered: 'مسودة جيمناي (' + (owner.name || 'المسؤول') + '):\n' + String(text || '').slice(0, 4000),
      note: 'من جيمناي — بانتظار المراجعة'
    });
    App.moveTask(taskId, 'review');
    App.renderAll();
    App.toast('اتحفظ كتسليم باسم ' + (owner.name || 'المسؤول') + '، والمهمة بقت بانتظار المراجعة');
  };
})();
