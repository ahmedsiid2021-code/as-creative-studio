/* ===== main.js — boot, navigation, wiring ===== */
(function () {
  const App = (window.App = window.App || {});
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.prototype.slice.call((r || document).querySelectorAll(s));

  App.currentView = 'office';

  App.goto = function (view) {
    if (!$('#view-' + view)) view = 'office';
    App.currentView = view;
    $$('.view').forEach((v) => v.classList.toggle('is-active', v.id === 'view-' + view));
    $$('#tabs .tab').forEach((b) => b.classList.toggle('is-active', b.getAttribute('data-view') === view));
    $$('#mobileTabs .mtab').forEach((b) => b.classList.toggle('is-active', b.getAttribute('data-view') === view));
    if (view === 'office') {
      if (App.Office3D && App.Office3D.isReady()) App.Office3D.resume();
    } else if (App.Office3D) {
      App.Office3D.stop();
    }
    if (view === 'board') App.renderBoard();
    if (view === 'today') App.renderToday();
    if (view === 'leads') App.renderLeads();
    if (view === 'settings') App.renderSettings();
    if (view === 'discuss') App.renderDiscuss();
    if (view === 'company') App.renderCompany();
    if (App.renderSidebar) App.renderSidebar();
    window.scrollTo(0, 0);
  };

  function loadScript(src, done) {
    const s = document.createElement('script');
    s.src = src;
    s.onload = done;
    s.onerror = done;
    document.head.appendChild(s);
  }

  function initOffice() {
    if (window.THREE) { buildOffice(); return; }
    loadScript('https://unpkg.com/three@0.149.0/build/three.min.js', () => {
      if (window.THREE) buildOffice();
      else {
        const fb = $('#officeFallback');
        if (fb) fb.hidden = false;
        const cv = $('#officeCanvas');
        if (cv) cv.style.display = 'none';
      }
    });
  }

  function buildOffice() {
    const canvas = $('#officeCanvas');
    const fallback = $('#officeFallback');
    if (!canvas) return;
    const small = window.innerWidth < 760;
    const ok = !!(window.THREE && App.Office3D && App.Office3D.init(canvas, { lowPower: small }));
    if (!ok) {
      if (fallback) fallback.hidden = false;
      canvas.style.display = 'none';
      const hint = $('#officeHint');
      if (hint) hint.textContent = 'الجهاز لا يدعم العرض ثلاثي الأبعاد — استخدم عرض اللوحة';
      return;
    }
    const hint = $('#officeHint');
    if (hint && small) hint.textContent = 'إصبع واحد للدوران · إصبعان للتكبير · اضغط على شخص';
    App.Office3D.setLabels(App.state.settings.labels3d !== false);
  }

  function wire() {
    $$('#tabs .tab, #mobileTabs .mtab').forEach((b) => {
      b.addEventListener('click', () => App.goto(b.getAttribute('data-view')));
    });
    $$('[data-goto]').forEach((b) => b.addEventListener('click', () => App.goto(b.getAttribute('data-goto'))));

    const sbBtn = $('#btnSidebar');
    if (sbBtn) sbBtn.addEventListener('click', () => App.toggleSidebar());
    const scrim = $('#sbScrim');
    if (scrim) scrim.addEventListener('click', () => App.closeSidebar());
    const runBtn = $('#btnRun');
    if (runBtn) runBtn.addEventListener('click', () => {
      App.liveOn = App.liveOn === false ? true : false;
      if (App.Office3D) { if (App.liveOn) App.Office3D.resume(); else App.Office3D.stop(); }
      runBtn.classList.toggle('is-off', !App.liveOn);
      runBtn.setAttribute('aria-pressed', App.liveOn ? 'true' : 'false');
      runBtn.innerHTML = '<span class="run-dot"></span> ' + (App.liveOn ? 'تشغيل' : 'متوقف');
    });
    const quick = $('#btnQuickAdd');
    if (quick) quick.addEventListener('click', () => App.openTaskModal(null));
    const nt = $('#btnNewTask');
    if (nt) nt.addEventListener('click', () => App.openTaskModal(null));
    const nl = $('#btnNewLead');
    if (nl) nl.addEventListener('click', () => App.openLeadModal());
    const et = $('#btnExportToday');
    if (et) et.addEventListener('click', () => { App.exportFile(); App.toast('تم تنزيل نسخة JSON'); });

    const bo = $('#boardOwnerFilter');
    if (bo) bo.addEventListener('change', () => { App.boardFilters.ownerId = bo.value; App.renderBoard(); });
    const bd = $('#boardDeptFilter');
    if (bd) bd.addEventListener('change', () => { App.boardFilters.deptId = bd.value; App.renderBoard(); });

    $$('#settingsTabs .chip').forEach((c) => c.addEventListener('click', () => {
      App.settingsTab = c.getAttribute('data-stab');
      App.renderSettings();
    }));

    const keep = $('#btnBannerKeep');
    if (keep) keep.addEventListener('click', () => {
      App.state.settings.sampleBannerDismissed = true; App.save(); App.renderAll();
    });
    const wipe = $('#btnBannerWipe');
    if (wipe) wipe.addEventListener('click', () => {
      if (!confirm('حذف كل بيانات العينة (الأشخاص والمهام والعملاء التجريبيين)؟')) return;
      App.state.people = App.state.people.filter((p) => !p.sample);
      App.state.tasks = App.state.tasks.filter((t) => !t.sample);
      App.state.leads = App.state.leads.filter((l) => !l.sample);
      App.log('sample-wipe', 'حذفت بيانات العينة');
      App.save();
      App.renderAll();
      App.toast('حُذفت بيانات العينة');
    });

    const camIn = $('#camIn'), camOut = $('#camOut'), camReset = $('#camReset'), camLabels = $('#camLabels');
    if (camIn) camIn.addEventListener('click', () => App.Office3D.zoom(1));
    if (camOut) camOut.addEventListener('click', () => App.Office3D.zoom(-1));
    if (camReset) camReset.addEventListener('click', () => App.Office3D.reset());
    if (camLabels) camLabels.addEventListener('click', () => {
      const on = !(App.state.settings.labels3d !== false);
      App.state.settings.labels3d = on;
      App.Office3D.setLabels(on);
      App.save();
      App.toast(on ? 'أسماء الفريق ظاهرة' : 'أسماء الفريق مخفية');
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        const root = $('#modalRoot');
        if (root && !root.hidden) App.closeModal();
        const dr = $('#drawer');
        if (dr && !dr.hidden) { dr.hidden = true; $('#drawerScrim').hidden = true; }
      }
    });

    $('#modalRoot').addEventListener('click', (e) => {
      if (e.target.id === 'modalRoot') App.closeModal();
    });

    // nav list clicks (office side panel)
    document.addEventListener('click', (e) => {
      const pb = e.target.closest('[data-person]');
      if (pb) {
        App.openPersonCard(pb.getAttribute('data-person'));
        if (App.currentView === 'office' && App.Office3D.isReady()) App.Office3D.focusPerson(pb.getAttribute('data-person'));
        return;
      }
      const db = e.target.closest('[data-dept]');
      if (db) {
        if (App.currentView === 'office' && App.Office3D.isReady()) App.Office3D.focusDept(db.getAttribute('data-dept'));
        App.boardFilters.deptId = db.getAttribute('data-dept');
        App.renderBoard();
        App.goto('board');
        return;
      }
    });
  }

  function boot() {
    App.init();
    App.lastSaved = new Date(App.state.updatedAt || Date.now());
    wire();
    App.renderAll();
    initOffice();
    if (App.loadSharedState) App.loadSharedState();

    const params = new URLSearchParams(location.search);
    if (params.get('stab')) App.settingsTab = params.get('stab');
    const forced = params.get('view');
    let view = forced || (window.innerWidth < 760 ? 'board' : 'office');
    if (view === 'office' && $('#officeFallback') && !$('#officeFallback').hidden) view = 'board';
    App.goto(view);

    if (!App.state.settings.sampleBannerDismissed && !forced) {
      const b = $('#sampleBanner');
      if (b && !b.hidden) setTimeout(() => App.toast('ابدأ من الإعدادات لتعديل الفريق، أو اضغط على أي شخص في المكتب'), 900);
    }
    App.onSaved = () => {
      const ss = $('#saveState');
      if (ss) ss.textContent = 'محفوظ · ' + new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
    };
    document.documentElement.setAttribute('data-ready', '1');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
