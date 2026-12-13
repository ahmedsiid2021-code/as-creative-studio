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
    const floor = $('#floorRoster');
    if (floor) {
      floor.innerHTML = App.state.departments.map((d) => {
        const ppl = App.peopleOfDept(d.id);
        return '<div class="floor-row"><div class="floor-name"><span class="dot" style="background:' + esc(d.color) + '"></span>' + esc(d.name) + '</div>' +
          '<div class="floor-people">' + (ppl.length ? ppl.map((p) => '<span class="floor-chip" title="' + esc(p.role || '') + '">' + avatar(p.name, p.color, 16) + esc(p.name) + '</span>').join('') : '<span class="sub">لا أحد</span>') + '</div></div>';
      }).join('') || '<p class="sub">لا أقسام بعد.</p>';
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
  App.boardGroup = 'status';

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

    if (App.boardGroup === 'project') {
      const groups = {};
      const order = [];
      tasks.forEach((t) => { const k = (t.project || '').trim() || 'بدون مشروع'; if (!groups[k]) { groups[k] = []; order.push(k); } groups[k].push(t); });
      board.innerHTML = order.map((k) => {
        const list = groups[k];
        const open = list.filter((t) => t.status !== 'done').length;
        return '<section class="col proj-col"><div class="col-head"><span class="cbar" style="background:#12695a"></span>' +
          '<span class="cname">' + esc(k) + '</span><span class="ccount">' + open + ' / ' + list.length + '</span></div>' +
          '<div class="cards">' + list.map(taskCard).join('') + '</div></section>';
      }).join('') || '<div class="empty">لا مهام</div>';
      const sub2 = $('#boardSub');
      if (sub2) sub2.textContent = App.state.tasks.length + ' مهمة في ' + order.length + ' مشروع';
      bindBoard();
      return;
    }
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

  document.addEventListener('change', (e) => {
    if (e.target && e.target.id === 'boardGroupSel') { App.boardGroup = e.target.value === 'project' ? 'project' : 'status'; App.renderBoard(); }
  });

  /* WhatsApp hand-off: builds a wa.me link with prefilled Arabic text.
     It only opens WhatsApp with the text ready; nothing is ever sent from here. */
  // رقم واتساب إنستنكت: بيتظبط من الإعدادات ← البيانات. لو فاضي، الزرار بيفتح واتساب وتختار المحادثة بنفسك.
  App.waNumber = function () {
    const n = String((App.state && App.state.settings && App.state.settings.waNumber) || '').replace(/[^0-9]/g, '');
    return n;
  };
  App.waText = function (t) {
    const owner = App.person(t.ownerId);
    const name = owner ? owner.name : 'بدون مسؤول';
    let msg = 'مهمة لـ ' + name + ': ' + (t.title || '') + '.';
    const d = (t.output || '').trim();
    if (d) msg += ' ' + d + (/[.؟!]$/.test(d) ? '' : '.');
    msg += ' عايز النتايج.';
    return msg;
  };
  // الطريق الأساسي بعد ما إنستنكت يسيب واتساب: نص المهمة كامل على الحافظة، يلزقه في محادثة التطبيق
  App.copyTaskText = function (t) {
    if (!t) return '';
    const owner = App.person(t.ownerId);
    const who = owner ? (owner.name + (owner.role ? ' — ' + owner.role : '')) : 'بدون مسؤول';
    const lines = ['مهمة لـ ' + who + ': ' + (t.title || '')];
    if (t.project) lines.push('المشروع: ' + t.project);
    const dept = App.dept(t.deptId);
    if (dept && dept.name) lines.push('القسم: ' + dept.name);
    if (t.output) lines.push('المخرج المطلوب: ' + t.output);
    if (t.due) lines.push('التسليم: ' + App.fmtDate(t.due));
    if (t.notes) lines.push('ملاحظات: ' + String(t.notes).slice(0, 600));
    lines.push('نفّذها ورجّعلي النتيجة.');
    return lines.join('\n');
  };
  App.copyText = async function (txt) {
    const text = String(txt == null ? '' : txt);
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(text); return true; }
    } catch (e) {}
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', 'readonly');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return !!ok;
    } catch (e) { return false; }
  };
  App.copyTask = async function (taskId) {
    const t = App.task(taskId);
    if (!t) return;
    const ok = await App.copyText(App.copyTaskText(t));
    App.toast(ok ? 'اتنسخت المهمة — الصقها في محادثة التطبيق' : 'مقدرتش أنسخ تلقائيًا — افتح المهمة وانسخ النص');
  };

  App.waLink = function (t) {
    const n = App.waNumber();
    return 'https://wa.me/' + (n ? n : '') + '?text=' + encodeURIComponent(App.waText(t));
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
      '<button class="copy-run" data-copy-task="' + esc(t.id) + '" title="بينسخ نص المهمة كامل — الصقه في محادثة التطبيق">📋 انسخ المهمة</button>' +
      (App.waNumber() ? '<a class="wa-run wa-old" href="' + esc(App.waLink(t)) + '" target="_blank" rel="noopener noreferrer"' +
        ' data-wa-task="' + esc(t.id) + '" title="الطريقة القديمة: يفتح واتساب برسالة جاهزة — مفيش إرسال تلقائي" aria-label="نفّذ عبر واتساب (الطريقة القديمة)">واتساب (قديم)</a>' : '') +
      '<button class="gem-run" data-gem-task="' + esc(t.id) + '" title="جيمناي ينفّذ المهمة ويوريك مسودة جوه التطبيق">✨ شغّلها بجيمناي</button>' +
      '<div class="gem-panel" data-gem-panel="' + esc(t.id) + '" hidden></div>' +
      '<button class="chain-btn" data-chain-open="' + esc(t.id) + '" title="رتّب 2 إلى 4 أشخاص يسلّموا الشغل لبعض بجيمناي">🔗 سلسلة تسليم</button>' +
      '<div class="gem-panel chain-panel" data-chain-panel="' + esc(t.id) + '"' + (App.chainView && App.chainView[t.id] ? '>' + App.chainView[t.id] : ' hidden>') + '</div>' +
      chainLog(t) +
      '<div class="col-move"><select class="move-sel" data-task-id="' + esc(t.id) + '" aria-label="نقل المهمة">' +
      App.STATUSES.map((s) => '<option value="' + s.id + '"' + (s.id === t.status ? ' selected' : '') + '>نقل إلى: ' + esc(s.label) + '</option>').join('') +
      '</select></div></article>';
  }

  function bindBoard() {
    $$('#board .tcard').forEach((card) => {
      card.addEventListener('click', (e) => {
        if (e.target.closest('select') || e.target.closest('a') || e.target.closest('button') || e.target.closest('.gem-panel') || e.target.closest('.chain-log')) return;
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
    $$('#board [data-copy-task]').forEach((b) => {
      b.addEventListener('click', (e) => { e.stopPropagation(); App.copyTask(b.getAttribute('data-copy-task')); });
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
    if (err.code === 'network') return App.errText(err) + ' جرّب تاني بعد شوية.';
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
        '<p class="gem-note">' + GEM_NOTE + ' «احفظ كتسليم» بيسجل النتيجة في سجل تسليم المهمة باسم ' + esc(owner.name || 'المسؤول') + ' ووقتها، وينقلها لـ«بانتظار المراجعة». ولو آخر الرد فيه سطر [[NEXT]] باسم زميل، بيتعمل له مهمة متابعة — المهمة دي لسه محتاجة تشغيل، مش بتشتغل لوحدها.</p>';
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
    const h = App.addHandover(taskId, {
      fromPersonId: t.ownerId,
      toPersonId: t.ownerId,
      delivered: 'مسودة جيمناي (' + (owner.name || 'المسؤول') + '):\n' + String(text || '').slice(0, 4000),
      note: 'من جيمناي — بانتظار المراجعة',
      model: App.geminiUsed || ''
    });
    App.moveTask(taskId, 'review');
    App.renderAll();
    const fwd = ((t.forwards || []).filter((f) => h && f.handoverId === h.id)[0]) || null;
    if (fwd) {
      App.toast('اتحفظ كتسليم، واتعملت مهمة متابعة لـ ' + App.personName(fwd.toPersonId) + ' — لسه محتاجة تشغيل، مش اتشغلت لوحدها. افتح المهمة واضغط «شغّلها بجيمناي».');
    } else if (h && h.autoNote) {
      App.toast('اتحفظ كتسليم — مفيش تحويل تلقائي: ' + h.autoNote);
    } else {
      App.toast('اتحفظ كتسليم باسم ' + (owner.name || 'المسؤول') + '، والمهمة بقت بانتظار المراجعة (مفيش زميل اتحدد للخطوة الجاية)');
    }
  };

  /* ---------- Handoff chain: 2-4 people, Gemini (or manual copy/paste) runs each step under that person's role ---------- */
  App.chainView = App.chainView || {};
  App.manual = App.manual || {};
  App.chainRunning = false;
  const CHAIN_NOTE = 'مسودة جوه التطبيق بس: مفيش أي إرسال لأي حد. المفتاح للجلسة دي بس، ولما تشغّل خطوة، نص الطلب وصورة المنتج (لو مرفوعة) بيتبعتوا لجوجل.';
  const CHAIN_LIMIT = 'كل خطوة = طلب واحد لجيمناي على الأقل. الخطة المجانية ليها حد طلبات في الدقيقة وحد يومي، فلو ظهرت رسالة حصة استنى شوية وكمّل من آخر خطوة.';
  const SUGGEST = {
    'd-sales': ['d-sales', 'd-mkt', 'd-design'], 'd-design': ['d-design', 'd-mkt', 'd-sales'],
    'd-mkt': ['d-mkt', 'd-design', 'd-ops'], 'd-ads': ['d-ads', 'd-mkt', 'd-fin'],
    'd-ops': ['d-ops', 'd-mkt', 'd-fin'], 'd-hr': ['d-hr', 'd-ops'], 'd-fin': ['d-fin', 'd-ops']
  };
  const chainHs = (t) => (t.handovers || []).filter((h) => /^سلسلة تسليم/.test(h.note || ''));
  const whenTxt = (at) => { try { return App.fmtWhen(at); } catch (e) { return ''; } };
  const toName = (h) => (h.toPersonId ? App.personName(h.toPersonId) : 'مراجعتك');

  App.suggestChain = function (t) {
    const owner = App.person(t.ownerId);
    const ids = owner ? [owner.id] : [];
    (SUGGEST[t.deptId] || SUGGEST[owner && owner.deptId] || []).forEach((d) => {
      const p = App.state.people.find((x) => x.deptId === d && ids.indexOf(x.id) < 0);
      if (p && ids.length < 3) ids.push(p.id);
    });
    App.state.people.forEach((p) => { if (ids.length < 2 && ids.indexOf(p.id) < 0) ids.push(p.id); });
    return ids.slice(0, 4);
  };
  App.busyLines = App.busyLines || {};
  App.personLine = function (pid) {
    if (App.busyLines[pid]) return App.busyLines[pid];
    const p = App.person(pid);
    let last = null;
    (App.state.tasks || []).forEach((t) => (t.handovers || []).forEach((h) => {
      if (h.fromPersonId === pid && (!last || String(h.at) > String(last.at))) last = { at: h.at, task: t.title };
    }));
    if (last) return 'سلّم: ' + String(last.task).slice(0, 20);
    return p && p.role ? String(p.role).slice(0, 26) : (p ? (p.availability || '') : '');
  };
  function officeMark(pid, on, label) {
    try {
      if (on) App.busyLines[pid] = label || 'بيشتغل…'; else delete App.busyLines[pid];
      if (App.Office3D && App.Office3D.setWorking) App.Office3D.setWorking(pid, on, label);
      if (App.Office3D && App.Office3D.refreshStatus) App.Office3D.refreshStatus();
    } catch (e) {}
  }
  function officeHandoff(a, b) {
    try { if (App.Office3D && App.Office3D.handoff) App.Office3D.handoff(a, b); } catch (e) {}
  }
  App.officeMark = officeMark;
  App.officeHandoff = officeHandoff;
  function chainSetView(taskId, html) {
    if (html) App.chainView[taskId] = html; else delete App.chainView[taskId];
    const panel = document.querySelector('[data-chain-panel="' + taskId + '"]');
    if (!panel) return;
    panel.hidden = !html;
    panel.innerHTML = html || '';
  }
  function chainMsgHtml(h) {
    return '<div class="chain-msg"><b>' + esc(App.personName(h.fromPersonId)) + ' ← ' + esc(toName(h)) + '</b> <small>· ' + esc(whenTxt(h.at)) + '</small><div>' + esc(h.delivered).replace(/\n/g, '<br>') + '</div></div>';
  }
  function ownerCtl(id) {
    return '<div class="owner-ctl"><button class="btn btn-primary btn-sm" data-own="approve" data-own-task="' + esc(id) + '">اعتماد نهائي</button>' +
      '<button class="btn btn-sm" data-own="revise" data-own-task="' + esc(id) + '">طلب تعديل</button>' +
      '<button class="btn btn-sm btn-danger" data-own="reject" data-own-task="' + esc(id) + '">رفض</button></div>';
  }
  function resumable(t) {
    const cr = t.chainRun;
    return !!(cr && cr.status !== 'done' && cr.next < cr.ids.length && !App.chainRunning && !App.manual[t.id]);
  }
  function chainLog(t) {
    const hs = chainHs(t);
    let html = '';
    if (hs.length) {
      const last = hs[hs.length - 1];
      html += '<details class="chain-log"><summary>🔗 آخر تسليم: ' + esc(App.personName(last.fromPersonId)) + ' ← ' + esc(toName(last)) + ' · ' + esc(whenTxt(last.at)) + ' (' + hs.length + ')</summary>' +
        hs.map(chainMsgHtml).join('') + '</details>' +
        '<button class="chain-btn" data-mr-open="' + esc(t.id) + '">🏛 غرفة الاجتماع</button>';
    }
    if (resumable(t)) {
      const cr = t.chainRun;
      html += '<div class="chain-resume">' + (cr.next ? 'السلسلة وقفت قبل الخطوة ' + (cr.next + 1) + ' من ' + cr.ids.length + ' (' + esc(App.personName(cr.ids[cr.next])) + '). اللي خلص متحفوظ.' : 'السلسلة ما قدرتش تبدأ. جرّب تاني أو استخدم الوضع اليدوي.') +
        '<div class="gem-actions"><button class="btn btn-primary btn-sm" data-chain-resume="' + esc(t.id) + '">' + (cr.next ? 'كمّل من الخطوة ' + (cr.next + 1) : 'أعد المحاولة') + '</button>' +
        '<button class="btn btn-sm" data-chain-resume-manual="' + esc(t.id) + '">كمّل يدويًا</button></div></div>';
    }
    if (t.status === 'review' && hs.length) html += ownerCtl(t.id);
    return html;
  }
  function chainPickerHtml(t, ids) {
    const slot = (i) => '<label class="chain-slot"><span>' + (i + 1) + '</span><select data-chain-slot="' + i + '">' +
      (i >= 2 ? '<option value="">— بدون —</option>' : '') +
      App.state.people.map((p) => '<option value="' + esc(p.id) + '"' + (ids[i] === p.id ? ' selected' : '') + '>' + esc(p.name) + ' · ' + esc(p.role || '') + '</option>').join('') + '</select></label>';
    return '<div class="gem-head"><b>🔗 سلسلة تسليم</b><span class="gem-x" role="button" tabindex="0" data-chain-close="' + esc(t.id) + '" aria-label="إغلاق">×</span></div>' +
      '<p class="gem-note" style="margin:0 0 6px">رتّب من 2 إلى 4 أشخاص. الأول يشتغل على المهمة، وكل واحد بعده بياخد شغل اللي قبله ويكمّله أو يراجعه من دوره. الترتيب المقترح من الأدوار.</p>' +
      [0, 1, 2, 3].map(slot).join('') +
      '<div class="gem-actions"><button class="btn btn-primary btn-sm" data-chain-run="' + esc(t.id) + '">شغّل السلسلة</button>' +
      '<button class="btn btn-sm" data-chain-manual="' + esc(t.id) + '">يدوي (من غير مفتاح)</button>' +
      '<button class="btn btn-sm" data-chain-suggest="' + esc(t.id) + '">اقتراح من الأدوار</button>' +
      '<button class="btn btn-sm" data-chain-close="' + esc(t.id) + '">إغلاق</button></div>' +
      '<p class="gem-note">' + CHAIN_LIMIT + '</p><p class="gem-note">الوضع اليدوي: بتنسخ البرومبت لـ ChatGPT وتلزق الرد، من غير مفتاح.</p><p class="gem-note">' + CHAIN_NOTE + '</p>';
  }
  function chainReadIds(taskId) {
    const panel = document.querySelector('[data-chain-panel="' + taskId + '"]');
    const ids = [];
    panel.querySelectorAll('[data-chain-slot]').forEach((s) => { if (s.value && ids.indexOf(s.value) < 0) ids.push(s.value); });
    return ids;
  }
  App.geminiChainPrompt = function (person, task, prev, prevText, next) {
    let p = App.geminiPrompt(person, task);
    if (prev) {
      p += '\n\nالشغل وصلك من ' + prev.name + ' (' + (prev.role || '') + ') وده اللي سلّمه لك:\n-----\n' + String(prevText).slice(0, 5000) + '\n-----\n' +
        'دورك دلوقتي: كمّل أو راجع أو حسّن الشغل ده من زاوية دورك (' + (person.role || '') + ')، ورجّع النسخة المحسّنة كاملة وجاهزة، مش تعليقات عليها.';
    } else if (task.revisionNote) {
      p += '\n\nصاحب الاستوديو راجع النسخة اللي فاتت وطلب التعديل ده: ' + task.revisionNote;
    }
    p += '\nابدأ ردك بسطر واحد قصير عنوانه «رسالة لـ' + (next ? next.name : 'المراجعة') + ':» تقول فيه إيه اللي عملته وإيه المطلوب بعد كده، وبعده المخرج كامل.';
    return p;
  };

  function commitStep(taskId, ids, i, text, runId) {
    const t = App.task(taskId);
    const n = ids.length;
    const person = App.person(ids[i]);
    const next = i < n - 1 ? App.person(ids[i + 1]) : null;
    let h;
    if (next) h = App.addHandover(taskId, { fromPersonId: person.id, toPersonId: next.id, fromDeptId: person.deptId, toDeptId: next.deptId, nextOwnerId: next.id, delivered: text, auto: false, note: 'سلسلة تسليم ' + (i + 1) + '/' + n });
    else h = App.addHandover(taskId, { fromPersonId: person.id, toPersonId: '', fromDeptId: person.deptId, toDeptId: person.deptId, nextOwnerId: '', delivered: text, auto: false, note: 'سلسلة تسليم ' + n + '/' + n + ' — النتيجة النهائية بانتظار مراجعتك' });
    if (h) { h.runId = runId; h.model = App.geminiUsed || ''; }
    if (!next) App.moveTask(taskId, 'review');
    t.chainRun = { runId: runId, ids: ids, next: i + 1, lastText: text, status: next ? 'running' : 'done' };
    App.save();
  }
  function doneHtml(t, runId) {
    return chainHs(t).filter((h) => h.runId === runId).map(chainMsgHtml).join('');
  }
  function chainHead(ids) { return '<div class="gem-head"><b>🔗 سلسلة تسليم: ' + ids.map((i) => esc(App.personName(i))).join(' ← ') + '</b></div>'; }
  function chainFinished(taskId, ids, runId, extra) {
    const t = App.task(taskId);
    chainSetView(taskId, chainHead(ids) + doneHtml(t, runId) +
      '<div class="gem-body" style="color:#12695a"><b>خلصت السلسلة.</b> المهمة بقت «بانتظار المراجعة» والنتيجة النهائية في سجل التسليم' + (extra || '') + '.</div>' +
      ownerCtl(taskId) +
      '<div class="gem-actions"><button class="btn btn-sm" data-chain-refresh="' + esc(taskId) + '">تحديث اللوحة</button></div>' +
      '<p class="gem-note">' + CHAIN_NOTE + '</p>');
    App.toast('خلصت سلسلة التسليم، والمهمة بانتظار مراجعتك');
  }
  function startRun(taskId, ids, resume) {
    const t = App.task(taskId);
    if (resume && t.chainRun && t.chainRun.status !== 'done') {
      return { ids: t.chainRun.ids, start: t.chainRun.next, prevText: t.chainRun.lastText, runId: t.chainRun.runId };
    }
    const runId = App.uid('run');
    const first = App.person(ids[0]);
    App.updateTask(taskId, { ownerId: ids[0], deptId: first.deptId || t.deptId });
    if (t.status === 'new') App.moveTask(taskId, 'progress');
    t.chainRun = { runId: runId, ids: ids, next: 0, lastText: '', status: 'running' };
    App.save();
    return { ids: ids, start: 0, prevText: '', runId: runId };
  }

  App.runChain = async function (taskId, idsIn, resume) {
    if (App.chainRunning) return;
    const t = App.task(taskId);
    if (!t || (!resume && idsIn.length < 2)) return;
    const r = startRun(taskId, idsIn, resume);
    const ids = r.ids, n = ids.length;
    App.chainRunning = true;
    let prevText = r.prevText;
    let prev = r.start > 0 ? App.person(ids[r.start - 1]) : null;
    const view = (progress, err) => chainSetView(taskId, chainHead(ids) + doneHtml(t, r.runId) +
      (progress ? '<div class="gem-body gem-loading"><span class="gem-spin" aria-hidden="true"></span> ' + esc(progress) + '</div>' : '') +
      (err ? '<div class="gem-body gem-err">' + esc(err) + '</div><div class="gem-actions"><button class="btn btn-primary btn-sm" data-chain-resume="' + esc(taskId) + '">كمّل من آخر خطوة</button><button class="btn btn-sm" data-chain-resume-manual="' + esc(taskId) + '">كمّل يدويًا</button><button class="btn btn-sm" data-chain-refresh="' + esc(taskId) + '">تحديث اللوحة</button></div>' : '') +
      '<p class="gem-note">' + CHAIN_NOTE + '</p>');
    try {
      for (let i = r.start; i < n; i++) {
        const person = App.person(ids[i]);
        const next = i < n - 1 ? App.person(ids[i + 1]) : null;
        const label = (i + 1) + ' من ' + n + ': ' + person.name;
        view(label + ' بيشتغل…');
        officeMark(person.id, true, (i + 1) + ' من ' + n + ' · بيشتغل…');
        let text;
        try {
          text = await App.geminiCall(App.geminiChainPrompt(person, t, prev, prevText, next), { maxTokens: 1500, image: (i === 0 && App.coordImages && App.coordImages[t.id]) ? App.coordImages[t.id] : null, onStatus: (m) => view(label + ' — ' + m) });
        } catch (err) {
          officeMark(person.id, false);
          t.chainRun = Object.assign({}, t.chainRun, { status: 'stopped' });
          App.save();
          view('', 'وقفت عند الخطوة ' + (i + 1) + ' من ' + n + ' (' + person.name + '). ' + (i ? 'الخطوات اللي خلصت (' + i + ') متحفوظة، ومش هتضيع. ' : '') + App.gemErrMsg(err));
          App.chainRunning = false;
          return;
        }
        commitStep(taskId, ids, i, text, r.runId);
        officeMark(person.id, false);
        if (next) { officeHandoff(person.id, next.id); officeMark(next.id, true, (i + 2) + ' من ' + n + ' · بيستلم…'); }
        prev = person; prevText = text;
      }
      App.chainRunning = false;
      chainFinished(taskId, ids, r.runId, App.geminiSwitched ? ' (آخر خطوة اشتغلت بموديل ' + esc(App.geminiUsed) + ')' : '');
    } catch (err) {
      App.chainRunning = false;
      chainSetView(taskId, chainHead(ids) + doneHtml(t, r.runId) + '<div class="gem-body gem-err">حصل خطأ غير متوقع: ' + esc(err && err.message) + '</div>');
    }
  };

  /* manual mode: copy the prompt to ChatGPT, paste the answer back */
  function manualView(taskId, warn) {
    const m = App.manual[taskId]; if (!m) return;
    const t = App.task(taskId);
    const ids = m.ids, n = ids.length, i = m.i;
    const person = App.person(ids[i]);
    const prev = i > 0 ? App.person(ids[i - 1]) : null;
    const next = i < n - 1 ? App.person(ids[i + 1]) : null;
    const prompt = App.geminiChainPrompt(person, t, prev, m.prevText, next);
    chainSetView(taskId, chainHead(ids) + doneHtml(t, m.runId) +
      '<div class="gem-body"><b>يدوي · ' + (i + 1) + ' من ' + n + ': ' + esc(person.name) + '</b><br>1) انسخ البرومبت ودّيه لـ ChatGPT. 2) الزق رده هنا.</div>' +
      '<textarea class="chain-ta" readonly data-chain-prompt rows="4">' + esc(prompt) + '</textarea>' +
      '<div class="gem-actions"><button class="btn btn-sm" data-chain-copy="' + esc(taskId) + '">انسخ البرومبت</button></div>' +
      '<textarea class="chain-ta" data-chain-paste-text rows="5" placeholder="الزق النتيجة هنا"></textarea>' +
      (warn ? '<div class="gem-body gem-err">' + esc(warn) + '</div>' : '') +
      '<div class="gem-actions"><button class="btn btn-primary btn-sm" data-chain-paste="' + esc(taskId) + '">الزق النتيجة واعتمد الخطوة</button>' +
      '<button class="btn btn-sm" data-chain-manual-stop="' + esc(taskId) + '">وقّف</button></div>' +
      '<p class="gem-note">' + CHAIN_NOTE + '</p>');
  }
  function startManual(taskId, ids, resume) {
    if (App.chainRunning) return;
    const r = startRun(taskId, ids, resume);
    App.manual[taskId] = { ids: r.ids, i: r.start, prevText: r.prevText, runId: r.runId };
    manualView(taskId);
  }

  /* meeting room: the whole chain for one task */
  function closeMR() { const o = document.querySelector('.mr-overlay'); if (o) o.remove(); }
  function openMeetingRoom(id) {
    const t = App.task(id); if (!t) return;
    closeMR();
    const hs = chainHs(t);
    const st = App.statusLabel(t.status);
    const rl = (t.reviewLog || []).map((x) => '<li><b>' + esc({ approve: 'اعتماد نهائي', revise: 'طلب تعديل', reject: 'رفض' }[x.decision] || x.decision) + '</b> · ' + esc(whenTxt(x.at)) + (x.note ? ': ' + esc(x.note) : '') + '</li>').join('');
    const o = document.createElement('div');
    o.className = 'mr-overlay';
    o.innerHTML = '<div class="mr-card" role="dialog" aria-label="غرفة الاجتماع">' +
      '<div class="gem-head"><b>🏛 غرفة الاجتماع</b><span class="gem-x" role="button" tabindex="0" data-mr-close aria-label="إغلاق">×</span></div>' +
      '<h4 style="margin:2px 0 4px">' + esc(t.title) + '</h4><div class="sub" style="margin-bottom:8px">الحالة: ' + esc(st) + ' · المسؤول الحالي: ' + esc(App.personName(t.ownerId)) + '</div>' +
      (hs.length ? hs.map((h, i) => '<div class="mr-step"><div class="mr-n">' + (i + 1) + '</div><div class="mr-b"><b>' + esc(App.personName(h.fromPersonId)) + ' ← ' + esc(toName(h)) + '</b> <small>· ' + esc((App.person(h.fromPersonId) || {}).role || '') + ' · ' + esc(whenTxt(h.at)) + '</small><div class="mr-t">' + esc(h.delivered).replace(/\n/g, '<br>') + '</div></div></div>').join('') : '<p class="sub">لسه مفيش سلسلة تسليم على المهمة دي.</p>') +
      (rl ? '<h4 style="margin:10px 0 4px">قرارات المراجعة</h4><ul class="sub">' + rl + '</ul>' : '') +
      (t.status === 'review' && hs.length ? ownerCtl(id) : '') +
      '<p class="gem-note">' + CHAIN_NOTE + '</p></div>';
    document.body.appendChild(o);
  }

  function ownerAction(id, kind) {
    const t = App.task(id); if (!t) return;
    let note = '';
    if (kind !== 'approve') {
      const r = window.prompt(kind === 'revise' ? 'إيه التعديل المطلوب؟ (هيتضاف لتعليمات أول واحد في السلسلة)' : 'سبب الرفض (اختياري):', '');
      if (r === null) return;
      note = String(r).trim();
    }
    t.reviewLog = t.reviewLog || [];
    t.reviewLog.push({ decision: kind, note: note, at: new Date().toISOString() });
    if (kind === 'approve') { t.revisionNote = ''; App.moveTask(id, 'done'); }
    else if (kind === 'revise') { t.revisionNote = note; t.chainRun = null; App.moveTask(id, 'progress'); }
    else { t.chainRun = null; t.revisionNote = ''; App.moveTask(id, 'new'); }
    App.save();
    closeMR();
    delete App.chainView[id];
    App.renderAll();
    App.toast(kind === 'approve' ? 'اتعتمدت المهمة نهائيًا' : kind === 'revise' ? 'اتسجّل طلب التعديل، وشغّل السلسلة تاني' : 'اترفضت المهمة ورجعت لـ«جديدة»');
  }

  document.addEventListener('click', (e) => {
    const g = (sel) => e.target.closest(sel);
    let b;
    if ((b = g('[data-chain-open]'))) {
      e.stopPropagation();
      const id = b.getAttribute('data-chain-open'); const t = App.task(id);
      if (t && !App.chainRunning) chainSetView(id, chainPickerHtml(t, App.suggestChain(t)));
    } else if ((b = g('[data-chain-suggest]'))) {
      const id = b.getAttribute('data-chain-suggest'); const t = App.task(id);
      if (t) chainSetView(id, chainPickerHtml(t, App.suggestChain(t)));
    } else if ((b = g('[data-chain-close]'))) {
      if (!App.chainRunning) chainSetView(b.getAttribute('data-chain-close'), null);
    } else if ((b = g('[data-chain-refresh]'))) {
      const id = b.getAttribute('data-chain-refresh'); delete App.chainView[id]; delete App.manual[id]; App.renderAll();
    } else if ((b = g('[data-chain-run]')) || (b = g('[data-chain-manual]'))) {
      const manual = b.hasAttribute('data-chain-manual');
      const id = b.getAttribute(manual ? 'data-chain-manual' : 'data-chain-run');
      const ids = chainReadIds(id);
      const panel = document.querySelector('[data-chain-panel="' + id + '"]');
      if (ids.length < 2) {
        let w = panel.querySelector('.chain-warn');
        if (!w) { w = document.createElement('div'); w.className = 'gem-body gem-err chain-warn'; panel.insertBefore(w, panel.querySelector('.gem-actions')); }
        w.textContent = 'اختار شخصين مختلفين على الأقل (من 2 إلى 4).';
        return;
      }
      if (manual) startManual(id, ids, false); else App.runChain(id, ids, false);
    } else if ((b = g('[data-chain-resume]'))) {
      App.runChain(b.getAttribute('data-chain-resume'), [], true);
    } else if ((b = g('[data-chain-resume-manual]'))) {
      startManual(b.getAttribute('data-chain-resume-manual'), [], true);
    } else if ((b = g('[data-chain-copy]'))) {
      const id = b.getAttribute('data-chain-copy');
      const ta = document.querySelector('[data-chain-panel="' + id + '"] [data-chain-prompt]');
      const txt = ta ? ta.value : '';
      const ok = () => App.toast('اتنسخ البرومبت');
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(ok, () => { ta.select(); document.execCommand('copy'); ok(); });
      else if (ta) { ta.select(); document.execCommand('copy'); ok(); }
    } else if ((b = g('[data-chain-paste]'))) {
      const id = b.getAttribute('data-chain-paste');
      const m = App.manual[id]; if (!m) return;
      const ta = document.querySelector('[data-chain-panel="' + id + '"] [data-chain-paste-text]');
      const text = ta ? ta.value.trim() : '';
      if (text.length < 5) { manualView(id, 'الزق نتيجة الأول (على الأقل كام كلمة).'); return; }
      commitStep(id, m.ids, m.i, text, m.runId);
      if (m.i >= m.ids.length - 1) { delete App.manual[id]; chainFinished(id, m.ids, m.runId, ' (يدوي)'); }
      else { m.i += 1; m.prevText = text; manualView(id); }
    } else if ((b = g('[data-chain-manual-stop]'))) {
      const id = b.getAttribute('data-chain-manual-stop'); delete App.manual[id]; delete App.chainView[id]; App.renderAll();
    } else if ((b = g('[data-mr-open]'))) {
      e.stopPropagation(); openMeetingRoom(b.getAttribute('data-mr-open'));
    } else if (g('[data-mr-close]') || (e.target.classList && e.target.classList.contains('mr-overlay'))) {
      closeMR();
    } else if ((b = g('[data-own]'))) {
      e.stopPropagation(); ownerAction(b.getAttribute('data-own-task'), b.getAttribute('data-own'));
    }
  });
})();
