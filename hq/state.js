/* ===== state.js — data model, storage, seed, CRUD ===== */
(function () {
  const App = (window.App = window.App || {});

  App.STORAGE_KEY = 'as_studio_hq_v1';
  App.VERSION = 1;

  App.STATUSES = [
    { id: 'new', label: 'جديدة', color: '#3f6fd8' },
    { id: 'progress', label: 'قيد التنفيذ', color: '#c07a12' },
    { id: 'review', label: 'بانتظار المراجعة', color: '#7a52c7' },
    { id: 'done', label: 'مكتملة', color: '#1f7a4d' }
  ];

  App.AVAILABILITY = ['متاح', 'مشغول', 'في اجتماع', 'إجازة', 'غير متاح'];

  App.PERSON_TYPES = {
    character: { label: 'شخصية عرض', hint: 'تمثيل بصري لشخص في الفريق. لا حساب، ولا يستقبل رسائل.', cls: 'char' },
    human: { label: 'شخص حقيقي بحساب', hint: 'شخص حقيقي يعمل معك (لك حساب خارجي أو سيتصل لاحقًا).', cls: 'human' },
    assistant: { label: 'مساعد ذكاء اصطناعي متصل', hint: 'لا يمكن اختياره إلا بعد ربط تكامل فعلي. غير متاح في هذه النسخة.', cls: 'ai' }
  };

  App.LEAD_STAGES = ['جديد', 'تم التواصل', 'عرض سعر مرسل', 'تفاوض', 'عميل', 'مرفوض'];

  App.INTEGRATIONS = [
    { id: 'whatsapp', name: 'واتساب', icon: '💬', desc: 'إرسال رسائل للعملاء ومتابعتهم', connected: false },
    { id: 'instagram', name: 'إنستغرام', icon: '📸', desc: 'نشر التصاميم وجدولة المحتوى', connected: false },
    { id: 'facebook', name: 'فيسبوك', icon: '👍', desc: 'إدارة صفحة الاستوديو والإعلانات', connected: false },
    { id: 'email', name: 'البريد الإلكتروني', icon: '✉️', desc: 'إرسال عروض الأسعار والمتابعات', connected: false },
    { id: 'gcal', name: 'تقويم جوجل', icon: '📅', desc: 'قراءة الاجتماعات وإضافة المواعيد', connected: false },
    { id: 'ai', name: 'مساعد ذكاء اصطناعي', icon: '🤖', desc: 'تنفيذ مهام فعلية داخل المكتب', connected: false }
  ];

  /* ---------- helpers ---------- */
  App.uid = function (p) {
    return (p || 'id') + '-' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
  };
  App.pad2 = (n) => String(n).padStart(2, '0');
  App.toISO = function (d) {
    return d.getFullYear() + '-' + App.pad2(d.getMonth() + 1) + '-' + App.pad2(d.getDate());
  };
  App.today = () => App.toISO(new Date());
  App.isoOffset = function (days) {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() + days);
    return App.toISO(d);
  };
  App.dayDiff = function (iso) {
    if (!iso) return null;
    const a = new Date(iso + 'T12:00:00');
    const b = new Date();
    b.setHours(12, 0, 0, 0);
    return Math.round((a - b) / 86400000);
  };
  App.fmtDate = function (iso) {
    if (!iso) return 'بدون تاريخ';
    const d = new Date(iso + 'T12:00:00');
    const months = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
    return d.getDate() + ' ' + months[d.getMonth()] + ' ' + d.getFullYear();
  };
  App.fmtWhen = function (isoStamp) {
    if (!isoStamp) return '';
    const d = new Date(isoStamp);
    const diff = Math.round((Date.now() - d.getTime()) / 60000);
    if (diff < 1) return 'الآن';
    if (diff < 60) return 'قبل ' + diff + ' دقيقة';
    if (diff < 1440) return 'قبل ' + Math.round(diff / 60) + ' ساعة';
    return App.fmtDate(App.toISO(d));
  };
  App.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  };
  App.initial = (name) => (String(name || '؟').trim().split(/\s+/)[0] || '؟').slice(0, 1);

  /* ---------- seed ---------- */
  App.COMPANY_SEED = {
    name: 'A.S. Creative Studio',
    field: 'استوديو تصميم بالذكاء الاصطناعي',
    offers: 'تصاميم سوشيال ميديا، تحويل صورة منتج إلى إعلان جاهز، ريتوش قبل/بعد، وإعلانات فيديو قصيرة.',
    serves: 'أصحاب المتاجر والمشاريع الصغيرة والشركات اللي بتسوّق أونلاين في مصر.',
    banned: ['محتوى مخالف', 'وعود بأرقام مضمونة', 'كلام عام بدون مخرج'],
    terms: ['مخرج', 'ريتوش', 'ستوري', 'كاروسيل'],
    rules: ['كل مهمة لازم تنتهي بمخرج جاهز للاستخدام.', 'مفيش أرقام عملاء في أي مكان في الصفحة العامة.', 'المفتاح بيتحفظ في المتصفح بس.']
  };
  App.newCompany = function () { return JSON.parse(JSON.stringify(App.COMPANY_SEED)); };

  App.seed = function () {
    const depts = [
      { id: 'd-sales', name: 'المبيعات وتطوير الأعمال', color: '#3f6fd8', note: 'حسابات العملاء والعروض' },
      { id: 'd-mkt', name: 'التسويق والمحتوى', color: '#c07a12', note: 'الاستراتيجية والنصوص والتنفيذ' },
      { id: 'd-design', name: 'التصميم البصري', color: '#7a52c7', note: 'التصاميم والريتوش والفيديو' },
      { id: 'd-ads', name: 'الإعلانات المدفوعة', color: '#b3352f', note: 'الحملات والاستهداف والميزانية' },
      { id: 'd-ops', name: 'العمليات', color: '#12695a', note: 'سير العمل والتسليمات' },
      { id: 'd-hr', name: 'الموارد البشرية', color: '#2f7d9b', note: 'المتدربون والاتفاقيات' },
      { id: 'd-fin', name: 'المالية', color: '#8a6d3b', note: 'المصروفات والأسعار' },
      { id: 'd-svc', name: 'طاقم الخدمات', color: '#6b7f76', note: 'المطبخ والنظافة وغرفة الخدمات' }
    ];

    const people = [
      { name: 'عمر', role: 'مساعد المبيعات وتطوير الأعمال وحسابات العملاء', deptId: 'd-sales', color: '#3f6fd8', resp: ['متابعة العملاء المحتملين على كهامست ومستقل', 'إعداد عروض الأسعار والردود الأولى', 'تسجيل كل تواصل في سجل العملاء'] },
      { name: 'مريم', role: 'مديرة تنفيذ التسويق', deptId: 'd-mkt', color: '#c07a12', resp: ['إدارة تنفيذ حملات العملاء', 'مراجعة النصوص قبل التسليم', 'تنسيق التسليم بين الأقسام'] },
      { name: 'سلمى', role: 'أخصائية استراتيجية السوشيال ميديا وكتابة المحتوى', deptId: 'd-mkt', color: '#a9701a', resp: ['خطة المحتوى الأسبوعية', 'كتابة النصوص والسيناريوهات', 'دراسة المنافسين'] },
      { name: 'يوسف', role: 'مساعد التصميم البصري', deptId: 'd-design', color: '#7a52c7', resp: ['تحويل صورة المنتج إلى إعلان جاهز', 'الريتوش قبل/بعد', 'تجهيز الملفات بالمقاسات المطلوبة'] },
      { name: 'كريم', role: 'أخصائي الإعلانات المدفوعة', deptId: 'd-ads', color: '#b3352f', resp: ['إعداد الحملات والاستهداف', 'متابعة الميزانية والنتائج', 'تقارير الأداء الأسبوعية'] },
      { name: 'ندى', role: 'مديرة تنفيذ العمليات', deptId: 'd-ops', color: '#12695a', resp: ['متابعة مواعيد التسليم', 'توثيق سير العمل', 'إزالة العوائق بين الأقسام'] },
      { name: 'ليلى', role: 'مسؤولة الموارد البشرية', deptId: 'd-hr', color: '#2f7d9b', resp: ['استقطاب المتدربين', 'مراجعة الاتفاقيات', 'متابعة التزام الفريق'] },
      { name: 'زياد', role: 'مساعد الإدارة المالية', deptId: 'd-fin', color: '#8a6d3b', resp: ['تسجيل المصروفات والإيرادات', 'تسعير الخدمات', 'متابعة المستحقات'] },
      { name: 'مسؤول القهوة', role: 'مسؤول القهوة والشاي', deptId: 'd-svc', color: '#6b7f76', staff: true, resp: ['تجهيز القهوة والشاي', 'تنظيم المطبخ والأكواب', 'توصيل الطلبات للمكاتب'] },
      { name: 'عامل النظافة', role: 'عامل نظافة', deptId: 'd-svc', color: '#7d8a83', staff: true, resp: ['نظافة الأرضية', 'تفريغ السلات', 'ترتيب غرفة الخدمات'] }
    ].map((p, i) => ({
      id: 'p-' + (i + 1),
      name: p.name,
      role: p.role,
      deptId: p.deptId,
      type: 'character',
      availability: 'متاح',
      staff: !!p.staff,
      responsibilities: p.resp,
      color: p.color,
      sample: true,
      accountEmail: '',
      note: ''
    }));

    const T = App.isoOffset;
    const tasks = [
      { title: 'تصميم ٥ إعلانات لمنتج (مثال)', project: 'حملة منتج — مثال', ownerId: 'p-4', deptId: 'd-design', due: T(1), status: 'progress', output: '٥ صور 1080×1350 + نسخة مربعة، مع الحفاظ على شكل المنتج', decision: false },
      { title: 'مراجعة تعديل صور قبل/بعد — مثال', project: 'ريتوش — مثال', ownerId: 'p-4', deptId: 'd-design', due: T(0), status: 'review', output: 'ملف نهائي + صورة مقارنة قبل/بعد', decision: true },
      { title: 'عرض سعر لعميل (٥ تصميمات) — مثال', project: 'عميل محاسبة — مثال', ownerId: 'p-1', deptId: 'd-sales', due: T(2), status: 'new', output: 'رسالة عرض سعر جاهزة للإرسال (٢٠٠ ج للخمسة)', decision: false },
      { title: 'خطة محتوى أسبوع لصفحة A.S. Creative Studio', project: 'محتوى الاستوديو', ownerId: 'p-3', deptId: 'd-mkt', due: T(-1), status: 'progress', output: 'جدول ٧ منشورات + نصوص كل منشور', decision: false },
      { title: 'تجهيز حملة إعلانية ٣ أيام — مثال', project: 'حملة إعلانية — مثال', ownerId: 'p-5', deptId: 'd-ads', due: T(4), status: 'new', output: 'خطة استهداف + ميزانية تفصيلية للاعتماد', decision: true },
      { title: 'تسليم فيديو إعلاني ١٥ ثانية — مثال', project: 'إعلان فيديو — مثال', ownerId: 'p-2', deptId: 'd-mkt', due: T(1), status: 'review', output: 'فيديو MP4 1080×1920 + نسخة بدون صوت', decision: true },
      { title: 'تحديث ملف أسعار الخدمات', project: 'تسعير', ownerId: 'p-6', deptId: 'd-ops', due: T(-3), status: 'done', output: 'ملف PDF محدّث بالأسعار الحالية', decision: false },
      { title: 'متابعة ٣ عملاء محتملين — مثال', project: 'جذب العملاء — مثال', ownerId: 'p-1', deptId: 'd-sales', due: T(0), status: 'progress', output: 'سجل متابعة محدّث لكل عميل', decision: false },
      { title: 'مراجعة طلب تدريب مصمم مبتدئ', project: 'فريق', ownerId: 'p-7', deptId: 'd-hr', due: T(6), status: 'new', output: 'قرار قبول أو رفض مع سبب', decision: true },
      { title: 'تسجيل مصروفات نوفمبر', project: 'محاسبة', ownerId: 'p-8', deptId: 'd-fin', due: T(-5), status: 'done', output: 'جدول مصروفات نوفمبر', decision: false }
    ].map((t, i) => ({
      id: 't-' + (i + 1),
      title: t.title,
      project: t.project,
      ownerId: t.ownerId,
      deptId: t.deptId,
      due: t.due,
      status: t.status,
      output: t.output,
      decision: !!t.decision,
      notes: '',
      sample: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      handovers: []
    }));

    tasks[5].handovers = [{
      id: App.uid('h'),
      fromDeptId: 'd-mkt',
      toDeptId: 'd-mkt',
      fromPersonId: 'p-3',
      toPersonId: 'p-2',
      delivered: 'نص وسيناريو الفيديو (٣ مشاهد) + مراجع بصرية',
      nextOwnerId: 'p-2',
      note: 'التسليم داخلي داخل قسم التسويق للمراجعة قبل الإرسال',
      at: new Date(Date.now() - 86400000).toISOString()
    }];

    const leads = [
      { name: 'عميل تجريبي ١ (مكتب محاسبة)', contact: 'جهة اتصال — مثال', stage: 'عرض سعر مرسل', last: T(-4), next: 'متابعة العرض وسؤال عن القرار', nextDate: T(1), note: 'مثال توضيحي فقط' },
      { name: 'عميل تجريبي ٢ (عيادة)', contact: 'جهة اتصال — مثال', stage: 'تم التواصل', last: T(-2), next: 'إرسال تصميم تجريبي', nextDate: T(-1), note: 'مثال توضيحي فقط' },
      { name: 'عميل تجريبي ٣ (متجر)', contact: 'جهة اتصال — مثال', stage: 'جديد', last: T(-6), next: 'أول رسالة تعريف بالخدمة', nextDate: T(0), note: 'مثال توضيحي فقط' },
      { name: 'عميل تجريبي ٤ (شركة)', contact: 'جهة اتصال — مثال', stage: 'تفاوض', last: T(-1), next: 'اجتماع مراجعة', nextDate: T(3), note: 'مثال توضيحي فقط' }
    ].map((l, i) => ({
      id: 'l-' + (i + 1), name: l.name, contact: l.contact, stage: l.stage,
      lastContact: l.last, nextAction: l.next, nextDate: l.nextDate, note: l.note, sample: true
    }));

    return {
      version: App.VERSION,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      owner: { name: 'أحمد سعيد', studio: 'A.S. Creative Studio', role: 'المؤسس والمالك' },
      company: App.newCompany(),
      settings: { sampleBannerDismissed: false, labels3d: true, defaultView: 'office', autoHandoff: true, waNumber: '' },
      departments: depts,
      people: people,
      tasks: tasks,
      leads: leads,
      discussions: [],
      log: [
        { id: App.uid('log'), at: new Date().toISOString(), actor: 'owner', kind: 'seed', text: 'تم إنشاء مساحة العمل ببيانات تجريبية' }
      ]
    };
  };

  /* ---------- storage ---------- */
  App.load = function () {
    try {
      const raw = localStorage.getItem(App.STORAGE_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      if (!data || !data.people) return null;
      return data;
    } catch (e) {
      console.warn('read failed', e);
      return null;
    }
  };

  App.save = function () {
    App.state.updatedAt = new Date().toISOString();
    try {
      localStorage.setItem(App.STORAGE_KEY, JSON.stringify(App.state));
      App.lastSaved = new Date();
      if (App.onSaved) App.onSaved();
      return true;
    } catch (e) {
      console.error('save failed', e);
      if (App.toast) App.toast('تعذّر الحفظ في المتصفح: ' + e.message);
      return false;
    }
  };

  App.log = function (kind, text, refId) {
    App.state.log.unshift({
      id: App.uid('log'),
      at: new Date().toISOString(),
      actor: 'owner',
      kind: kind,
      refId: refId || '',
      text: text
    });
    if (App.state.log.length > 300) App.state.log.length = 300;
  };

  App.init = function () {
    const loaded = App.load();
    if (loaded) {
      App.state = loaded;
      App.state.departments = App.state.departments || [];
      App.state.people = App.state.people || [];
      App.state.tasks = App.state.tasks || [];
      App.state.leads = App.state.leads || [];
      App.state.discussions = App.state.discussions || [];
      App.state.log = App.state.log || [];
      // a discussion left running by a closed tab: close it and put people back
      (App.state.discussions || []).forEach((d) => {
        if (d.status !== 'running') return;
        d.status = 'stopped';
        (d.meeting || []).forEach((m) => { const p = App.person(m.personId); if (p) p.availability = m.prev || 'متاح'; });
      });
      // one-time: service staff for data saved before they existed (never re-added after a delete)
      App.state.company = Object.assign(App.newCompany(), App.state.company || {});
      App.state.meta = App.state.meta || {};
      if (!App.state.meta.staffSeeded) {
        if (!App.state.people.some((p) => p.staff)) {
          if (!App.state.departments.some((d) => d.id === 'd-svc')) {
            App.state.departments.push({ id: 'd-svc', name: 'طاقم الخدمات', color: '#6b7f76', note: 'المطبخ والنظافة وغرفة الخدمات' });
          }
          App.seed().people.filter((p) => p.staff).forEach((p) => {
            App.state.people.push(Object.assign({}, p, { id: App.uid('p') }));
          });
        }
        App.state.meta.staffSeeded = true;
        App.save();
      }
      App.state.settings = Object.assign({ sampleBannerDismissed: false, labels3d: true, defaultView: 'office', autoHandoff: true, waNumber: '' }, App.state.settings || {});
      App.state.meta = App.state.meta || {};
      // one-time: fill the Instinct WhatsApp default for data saved before the field existed (never overrides a number he set)
      // واتساب خلص خلاص: الافتراضي القديم (اللي أنا حطيته) بيتشال مرة واحدة. أي رقم هو كتبه بنفسه بيفضل زي ما هو.
      if (!App.state.meta.waDeadCleared) {
        if (String(App.state.settings.waNumber || '').replace(/[^0-9]/g, '') === '16508702892') App.state.settings.waNumber = '';
        App.state.meta.waDeadCleared = true;
      }
      App.fresh = false;
    } else {
      App.state = App.seed();
      App.save();
      App.fresh = true;
    }
    return App.state;
  };

  /* ---------- lookups ---------- */
  App.person = (id) => App.state.people.find((p) => p.id === id);
  App.dept = (id) => App.state.departments.find((d) => d.id === id);
  App.task = (id) => App.state.tasks.find((t) => t.id === id);
  App.deptName = (id) => (App.dept(id) || {}).name || 'بدون قسم';
  App.deptColor = (id) => (App.dept(id) || {}).color || '#8b948f';
  App.personName = (id) => (App.person(id) || {}).name || 'بدون مسؤول';
  App.statusLabel = (id) => (App.STATUSES.find((s) => s.id === id) || {}).label || id;
  App.statusColor = (id) => (App.STATUSES.find((s) => s.id === id) || {}).color || '#8b948f';
  App.tasksOfPerson = (pid) => App.state.tasks.filter((t) => t.ownerId === pid && t.status !== 'done');
  App.peopleOfDept = (did) => App.state.people.filter((p) => p.deptId === did);
  // real numbers for the sidebar; no data means null and the UI shows a dash
  App.counts = function () {
    const t = App.state.tasks || [];
    const today = App.today();
    const open = t.filter((x) => x.status !== 'done');
    return {
      offers: open.filter((x) => x.status === 'review').length,
      clients: (App.state.leads || []).length,
      alerts: open.filter((x) => !!x.decision).length,
      dates: open.filter((x) => x.due === today).length,
      money: null,
      catalog: null,
      inquiry: null,
      agents: (App.workPeople ? App.workPeople() : App.state.people || []).length,
      work: open.length,
      settings: null
    };
  };

  // the eight who sit at desks and take part in work; service staff are kept out of it
  App.workPeople = () => (App.state.people || []).filter((p) => !p.staff);

  App.personLastUpdate = function (pid) {
    const logs = App.state.log.filter((l) => l.refId === pid);
    if (logs.length) return logs[0];
    const p = App.person(pid);
    if (p && p.note) return { at: p.updatedAt || p.createdAt, text: p.note, actor: 'owner' };
    return null;
  };

  /* ---------- people ---------- */
  App.addPerson = function (data) {
    const p = {
      id: App.uid('p'),
      name: data.name || 'بدون اسم',
      role: data.role || '',
      deptId: data.deptId || (App.state.departments[0] || {}).id || '',
      type: data.type || 'character',
      availability: data.availability || 'متاح',
      responsibilities: data.responsibilities || [],
      color: data.color || '#12695a',
      accountEmail: data.accountEmail || '',
      note: data.note || '',
      sample: !!data.sample,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    App.state.people.push(p);
    App.log('person-add', 'أضفت ' + p.name + ' إلى الفريق', p.id);
    App.save();
    return p;
  };

  App.updatePerson = function (id, patch) {
    const p = App.person(id);
    if (!p) return null;
    Object.assign(p, patch, { updatedAt: new Date().toISOString() });
    App.log('person-edit', 'عدّلت بيانات ' + p.name, p.id);
    App.save();
    return p;
  };

  App.deletePerson = function (id) {
    const p = App.person(id);
    if (!p) return;
    App.state.people = App.state.people.filter((x) => x.id !== id);
    App.state.tasks.forEach((t) => {
      if (t.ownerId === id) {
        t.ownerId = '';
        t.notes = (t.notes || '') + (t.notes ? ' · ' : '') + 'المسؤول السابق (' + p.name + ') حُذف من الفريق';
      }
    });
    App.log('person-del', 'حذفت ' + p.name + ' من الفريق', id);
    App.save();
  };

  /* ---------- departments ---------- */
  App.addDept = function (data) {
    const d = {
      id: App.uid('d'),
      name: data.name || 'قسم جديد',
      color: data.color || '#12695a',
      note: data.note || ''
    };
    App.state.departments.push(d);
    App.log('dept-add', 'أضفت قسم ' + d.name, d.id);
    App.save();
    return d;
  };
  App.updateDept = function (id, patch) {
    const d = App.dept(id);
    if (!d) return;
    Object.assign(d, patch);
    App.log('dept-edit', 'عدّلت قسم ' + d.name, d.id);
    App.save();
  };
  App.deleteDept = function (id) {
    const d = App.dept(id);
    if (!d) return;
    App.state.departments = App.state.departments.filter((x) => x.id !== id);
    App.state.people.forEach((p) => { if (p.deptId === id) p.deptId = ''; });
    App.state.tasks.forEach((t) => { if (t.deptId === id) t.deptId = ''; });
    App.log('dept-del', 'حذفت قسم ' + d.name, id);
    App.save();
  };

  /* ---------- tasks ---------- */
  App.addTask = function (data) {
    const t = {
      id: App.uid('t'),
      title: data.title || 'مهمة بدون عنوان',
      project: data.project || '',
      ownerId: data.ownerId || '',
      deptId: data.deptId || (App.person(data.ownerId) || {}).deptId || '',
      due: data.due || App.today(),
      status: data.status || 'new',
      output: data.output || '',
      decision: !!data.decision,
      notes: data.notes || '',
      carry: data.carry || null,
      handovers: [],
      sample: !!data.sample,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    App.state.tasks.unshift(t);
    App.log('task-add', 'أضفت مهمة "' + t.title + '" وأسندتها إلى ' + App.personName(t.ownerId), t.ownerId || t.id);
    App.save();
    return t;
  };

  App.updateTask = function (id, patch) {
    const t = App.task(id);
    if (!t) return null;
    Object.assign(t, patch, { updatedAt: new Date().toISOString() });
    App.save();
    return t;
  };

  App.moveTask = function (id, status) {
    const t = App.task(id);
    if (!t || t.status === status) return;
    const from = App.statusLabel(t.status);
    t.status = status;
    t.updatedAt = new Date().toISOString();
    App.log('task-move', 'نقلت "' + t.title + '" من ' + from + ' إلى ' + App.statusLabel(status), t.ownerId || t.id);
    App.save();
  };

  App.addHandover = function (taskId, data) {
    const t = App.task(taskId);
    if (!t) return;
    const h = {
      id: App.uid('h'),
      fromDeptId: data.fromDeptId || t.deptId,
      toDeptId: data.toDeptId || t.deptId,
      fromPersonId: data.fromPersonId || t.ownerId,
      toPersonId: data.toPersonId || '',
      delivered: data.delivered || '',
      nextOwnerId: data.nextOwnerId || '',
      note: data.note || '',
      model: data.model || '',
      at: new Date().toISOString()
    };
    t.handovers = t.handovers || [];
    t.handovers.push(h);
    if (h.toDeptId) t.deptId = h.toDeptId;
    if (h.nextOwnerId) t.ownerId = h.nextOwnerId;
    t.updatedAt = new Date().toISOString();
    App.log('handover', 'سجّلت تسليم "' + t.title + '" إلى ' + App.deptName(h.toDeptId), t.ownerId || t.id);
    App.save();
    if (data.auto !== false) App.autoHandoff(t, h);
    return h;
  };

  App.deleteTask = function (id) {
    const t = App.task(id);
    App.state.tasks = App.state.tasks.filter((x) => x.id !== id);
    App.log('task-del', 'حذفت مهمة "' + (t ? t.title : id) + '"', id);
    App.save();
  };

  /* ---------- leads ---------- */
  App.addLead = function (data) {
    const l = {
      id: App.uid('l'),
      name: data.name || 'عميل بدون اسم',
      contact: data.contact || '',
      stage: data.stage || 'جديد',
      lastContact: data.lastContact || App.today(),
      nextAction: data.nextAction || '',
      nextDate: data.nextDate || '',
      note: data.note || '',
      sample: !!data.sample
    };
    App.state.leads.unshift(l);
    App.log('lead-add', 'أضفت عميلًا محتملًا: ' + l.name, l.id);
    App.save();
    return l;
  };
  App.updateLead = function (id, patch) {
    const l = App.state.leads.find((x) => x.id === id);
    if (!l) return;
    Object.assign(l, patch);
    App.save();
  };
  App.deleteLead = function (id) {
    const l = App.state.leads.find((x) => x.id === id);
    App.state.leads = App.state.leads.filter((x) => x.id !== id);
    App.log('lead-del', 'حذفت عميلًا محتملًا: ' + (l ? l.name : id), id);
    App.save();
  };

  /* ---------- today buckets ---------- */
  App.todayBuckets = function () {
    const late = [], today = [], decision = [];
    App.state.tasks.forEach((t) => {
      if (t.status === 'done') return;
      const diff = App.dayDiff(t.due);
      if (diff !== null && diff < 0) late.push(t);
      else if (diff === 0) today.push(t);
      if (t.decision || t.status === 'review') decision.push(t);
    });
    const byDue = (a, b) => String(a.due).localeCompare(String(b.due));
    return { late: late.sort(byDue), today: today.sort(byDue), decision: decision.sort(byDue) };
  };

  /* ---------- import / export ---------- */
  App.exportJSON = function () {
    return JSON.stringify(App.state, null, 2);
  };
  App.exportFile = function () {
    const blob = new Blob([App.exportJSON()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'as-creative-studio-hq-' + App.today() + '.json';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    App.log('export', 'صدّرت نسخة JSON من مساحة العمل');
    App.save();
  };
  App.importJSON = function (text) {
    const data = JSON.parse(text);
    if (!data || !Array.isArray(data.people) || !Array.isArray(data.tasks)) {
      throw new Error('الملف لا يحتوي على مساحة عمل صالحة (people/tasks مفقودة)');
    }
    App.state = data;
    App.state.departments = data.departments || [];
    App.state.leads = data.leads || [];
    App.state.discussions = data.discussions || [];
    App.state.log = data.log || [];
    App.state.settings = Object.assign({ sampleBannerDismissed: false, labels3d: true, defaultView: 'office' }, data.settings || {});
    App.log('import', 'استوردت مساحة عمل من ملف JSON');
    App.save();
  };

  /* ---------- discussions: one topic, the whole team answers, ندى summarises ---------- */
  App.opsPerson = function () {
    const list = App.state.people || [];
    return list.find((p) => /ندى/.test(p.name || '')) || list.find((p) => /عمليات/.test(p.role || '')) || list[0] || null;
  };
  App.discussPrompt = function (person, topic) {
    const resp = ((person && person.responsibilities) || []).join('، ');
    return [
      'أنت ' + (person ? person.name : 'عضو فريق') + ' — ' + (person ? (person.role || 'مسؤول') : 'مسؤول') + ' في A.S. Creative Studio (استوديو تصميم بالذكاء الاصطناعي في مصر).',
      resp ? 'مسؤولياتك: ' + resp + '.' : '',
      (person && person.standing) ? 'تعليمات ثابتة من صاحب الاستوديو: ' + person.standing : '',
      'المؤسس بيعرض على الفريق الموضوع ده: "' + topic + '".',
      'ردّ من زاويتك إنت بس، بالمصري، وقصير جدًا (٤ أسطر كحد أقصى) بالشكل ده بالحرف:',
      'رأيي: سطر واحد.',
      'الخطر من ناحيتي: سطر واحد.',
      'اعتراضي: اكتب «مفيش اعتراض» أو اعتراض واضح في سطر واحد.',
      'مفيش مقدمات، ومفيش كلام عام، ومتتكلمش عن أقسام تانية.'
    ].filter(Boolean).join('\n');
  };
  App.discussSummaryPrompt = function (people, replies, topic) {
    const lines = (replies || []).map((r) => {
      const p = App.person(r.personId) || {};
      if (!r.ok) return '• ' + (p.name || '؟') + ' (' + (p.role || '') + '): الرد فشل (' + String(r.error || '').slice(0, 80) + ')';
      return '• ' + (p.name || '؟') + ' (' + (p.role || '') + '): ' + String(r.text || '').replace(/\n+/g, ' ');
    }).join('\n');
    return [
      'أنت ' + ((App.opsPerson() || {}).name || 'ندى') + ' — مديرة تنفيذ العمليات في A.S. Creative Studio، ومسؤولة تجميع رأي الفريق.',
      'الموضوع اللي المؤسس عرضه: "' + topic + '".',
      'ردود الفريق:',
      lines,
      'اكتب بالمصري وبإيجاز بالشكل ده بالحرف:',
      'الملخص: ٣ أسطر كحد أقصى.',
      'الاعتراضات: قايمة نقطية بكل اعتراض واضح ومين قاله، أو «مفيش اعتراضات».',
      'توصيتي: ٢ سطر كحد أقصى — نعمل إيه بالتحديد.'
    ].filter(Boolean).join('\n');
  };

  /* ---------- Gemini: key lives for this session only (memory + sessionStorage) ---------- */
  App.GEMINI_KEY_STORE = 'as_studio_hq_gemini_key';
  App._gemKey = '';
  App.GEMINI_MODEL_STORE = 'as_studio_hq_gemini_model';
  // Model ids are never a hardcoded chain: the list comes from the key's own ListModels response.
  // These four only order the discovered list (free-tier flash text models), newest first.
  App.GEMINI_PREF = ['gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];
  App.BLOCKED_MODEL = /pro|tts|audio|speech|live|transcribe|embedding|embed|imagen|image|veo|aqa|learnlm|vision|gemma|carbon|neon|argon|hydrogen|computer-use|banana|nano/;
  App.isTextModel = function (m) {
    const n = String(m || '').toLowerCase().trim().replace(/^\/?models\//, '');
    if (!n) return false;
    if (App.BLOCKED_MODEL.test(n)) return false;
    // 1.x and 2.x generations are deprecated for new keys: never selected or tried
    if (/^gemini-(1|2)(\.|-|$)/.test(n)) return false;
    return /^gemini-[0-9][0-9.]*-flash/.test(n) || /^gemini-flash/.test(n);
  };
  App.rankModels = function (list) {
    const pref = App.GEMINI_PREF;
    const ver = (id) => { const m = /^gemini-(\d+)(?:\.(\d+))?/.exec(id); return m ? parseInt(m[1], 10) * 100 + parseInt(m[2] || '0', 10) : 0; };
    const score = (id) => {
      const i = pref.indexOf(id);
      if (i > -1) return 1000 - i;
      let s = ver(id);
      if (/lite/.test(id)) s -= 0.5;
      if (/preview|exp/.test(id)) s -= 0.25;
      return s;
    };
    return (list || []).filter(App.isTextModel).slice().sort((a, b) => score(b) - score(a));
  };
  App.geminiQuotaMsg = function (model, also) {
    return 'حصة موديل ' + model + (also && also !== model ? ' (وكذلك ' + also + ')' : '') + ' خلصت دلوقتي (جوجل ردّ 429). الحصة بترجع لوحدها بعد شوية (بتتصفّر نص الليل بتوقيت المحيط الهادي)، فاستنى دقايق وجرّب تاني — والقايمة اللي بستخدمها دي متجباة من جوجل.';
  };

  App.geminiKey = function () {
    if (App._gemKey) return App._gemKey;
    try { return sessionStorage.getItem(App.GEMINI_KEY_STORE) || ''; } catch (e) { return ''; }
  };
  App.setGeminiKey = function (k) {
    App._gemKey = k ? String(k).trim() : '';
    App._geminiFetchTried = false;
    try {
      if (App._gemKey) sessionStorage.setItem(App.GEMINI_KEY_STORE, App._gemKey);
      else sessionStorage.removeItem(App.GEMINI_KEY_STORE);
    } catch (e) {}
    // older builds kept the key in localStorage: make sure no copy survives there
    try { localStorage.removeItem(App.GEMINI_KEY_STORE); } catch (e) {}
  };
  App.geminiModel = function () {
    let saved = '';
    try { saved = localStorage.getItem(App.GEMINI_MODEL_STORE) || ''; } catch (e) {}
    const list = App.cachedModels();
    if (saved && list.length && list.indexOf(saved) < 0) {
      // the id he had stored is not offered by his key any more: drop it
      try { localStorage.removeItem(App.GEMINI_MODEL_STORE); } catch (e) {}
      saved = '';
    }
    // a pick he made from the current list wins; an old generation (2.5 etc.) never does
    if (saved && App.GEMINI_PREF.indexOf(saved) > -1) return saved;
    if (App._modelPicked && list.indexOf(App._modelPicked) > -1) return App._modelPicked;
    if (list.length) return list[0];
    return saved && App.isTextModel(saved) ? saved : '';
  };
  App.setGeminiModel = function (m) {
    const want = String(m || '').trim();
    const safe = App.isTextModel(want) ? want : (App.cachedModels()[0] || '');
    App._modelPicked = safe;
    try {
      if (safe) localStorage.setItem(App.GEMINI_MODEL_STORE, safe);
      else localStorage.removeItem(App.GEMINI_MODEL_STORE);
    } catch (e) {}
  };
  App.dropModel = function (id) {
    const bad = String(id || '').trim();
    if (!bad) return;
    const list = App.cachedModels().filter((x) => x !== bad);
    try { localStorage.setItem(App.GEMINI_MODELS_STORE, JSON.stringify(list)); } catch (e) {}
    try { if ((localStorage.getItem(App.GEMINI_MODEL_STORE) || '') === bad) localStorage.removeItem(App.GEMINI_MODEL_STORE); } catch (e) {}
  };
  App.maskKey = function (k) { return k ? '\u202A••••' + String(k).slice(-4) + '\u202C' : ''; };

  // one message = one request: role prompt + that delivery + the thread so far
  App.deliveryThreadPrompt = function (person, task, h, thread) {
    const base = App.geminiPrompt(person, task);
    const hist = (thread || []).slice(-12).map((m) => (m.who === 'owner' ? 'صاحب الاستوديو: ' : (person.name || 'أنا') + ': ') + String(m.text || '').slice(0, 1200)).join('\n');
    return base +
      '\n\nده التسليم اللي أنت سلّمته بنفسك في المهمة دي:\n---\n' + String(h.delivered || '').slice(0, 4000) + '\n---\n' +
      (h.note ? 'ملاحظة التسليم: ' + h.note + '\n' : '') +
      (hist ? '\nالمحادثة لحد دلوقتي:\n' + hist + '\n' : '') +
      '\nرد قصير ومباشر (٣ إلى ٦ أسطر) بالمصري، من واقع التسليم ده بس، ومتقولش إنك موديل أو إنك ذكاء اصطناعي. لو محتاج توضيح اسأل سؤال واحد بس.';
  };

  /* ---------- automatic handoff between the eight ---------- */
  App.AUTO_CHAIN_MAX = 5;

  App.parseNextBlock = function (text) {
    const raw = String(text || '');
    const m = raw.match(/\[\[NEXT\]\]([\s\S]*?)(\[\[\/NEXT\]\]|$)/);
    if (!m) return { found: false, next: '', why: '', clean: raw };
    let next = '', why = '';
    const body = String(m[1] || '').replace(/```(json)?/g, '').trim();
    try {
      const o = JSON.parse(body);
      next = String(o.next || o['التالي'] || '').trim();
      why = String(o.why || o['السبب'] || '').trim();
    } catch (e) {
      const nm = body.match(/"(?:next|التالي)"\s*:\s*"([^"]*)"/);
      const wm = body.match(/"(?:why|السبب)"\s*:\s*"([^"]*)"/);
      next = nm ? nm[1].trim() : '';
      why = wm ? wm[1].trim() : '';
    }
    const clean = raw.replace(m[0], '').replace(/\n{3,}/g, '\n\n').trim();
    return { found: true, next: next, why: why, clean: clean };
  };

  App.autoHandoff = function (t, h) {
    if (!t || !h) return null;
    const parsed = App.parseNextBlock(h.delivered);
    if (!parsed.found) return null;
    h.delivered = parsed.clean || h.delivered;
    h.autoNext = parsed.next || '';
    h.autoWhy = parsed.why || '';
    const st = App.state.settings || (App.state.settings = {});
    const from = App.person(h.fromPersonId) || {};
    const wants = !!parsed.next && !/^(لا|لأ|لا احد|لا أحد|لا حاجة|لايوجد|لا يوجد|none|-)$/i.test(parsed.next.trim());
    const team = App.workPeople();
    const target = wants ? team.filter((p) => p.name === parsed.next || (parsed.next && (p.name.indexOf(parsed.next) >= 0 || parsed.next.indexOf(p.name) >= 0)))[0] : null;
    const chain = t.autoChain || { rootId: t.id, depth: 0 };
    const depth = (chain.depth || 0) + 1;
    let stop = '';
    if (st.autoHandoff === false) stop = 'التسليم التلقائي متوقف من الإعدادات — محتاج مراجعتك';
    else if (!wants) stop = 'مفيش زميل مطلوب — محتاج مراجعتك';
    else if (!target) stop = 'الاسم "' + parsed.next + '" مش من الثمانية — محتاج مراجعتك';
    else if (target.id === (from.id || '')) stop = 'الموظف سمّى نفسه — محتاج مراجعتك';
    else if (depth > App.AUTO_CHAIN_MAX) stop = 'السلسلة وصلت ' + App.AUTO_CHAIN_MAX + ' تحويلات — محتاج مراجعتك';
    if (stop) {
      h.autoNote = stop;
      t.autoNote = stop;
      if (t.status !== 'review') App.moveTask(t.id, 'review');
      App.log('handover-stop', stop + ' — "' + t.title + '"', t.ownerId || t.id);
      App.save();
      return null;
    }
    const nt = App.addTask({
      title: 'متابعة: ' + t.title,
      project: t.project,
      ownerId: target.id,
      deptId: target.deptId,
      due: App.isoOffset(3),
      status: 'new',
      output: t.output,
      notes: 'مُحوّل تلقائيًا من تسليم ' + (from.name || 'زميل') + ' في مهمة "' + t.title + '".' +
        (parsed.why ? '\nسبب التحويل: ' + parsed.why : '') +
        '\n\nالتسليم السابق:\n' + String(h.delivered || ''),
      carry: { fromName: from.name || 'زميل', fromTaskId: t.id, why: parsed.why || '', delivered: String(h.delivered || '') }
    });
    nt.autoChain = { rootId: chain.rootId || t.id, depth: depth };
    t.forwards = t.forwards || [];
    t.forwards.push({ handoverId: h.id, fromPersonId: h.fromPersonId, toPersonId: target.id, note: parsed.why || '', auto: true, newTaskId: nt.id, at: new Date().toISOString() });
    h.autoNote = '';
    App.log('handover-auto', 'حوّلت "' + t.title + '" تلقائيًا من ' + (from.name || 'زميل') + ' إلى ' + target.name + (parsed.why ? ' — ' + parsed.why : ''), target.id);
    App.save();
    return nt;
  };

  // a forward created a follow-up task: has that task actually been run yet?
  App.forwardStatus = function (f) {
    const nt = f && f.newTaskId ? App.task(f.newTaskId) : null;
    if (!nt) return 'gone';
    const ran = (nt.handovers || []).length > 0 || ['review', 'done', 'progress'].indexOf(nt.status) > -1;
    return ran ? 'ran' : 'pending';
  };


  /* ---------- shared company state: written by the external scheduled runs ---------- */
  App.SHARED_URL = 'data/company-state.json';
  App.SHARED_CACHE = 'as_studio_hq_shared_v1';
  App.shared = { status: 'idle', updatedAt: '', source: '', note: '', employees: [], chain: [], url: '', error: '' };

  App.sharedByPerson = function (p) {
    if (!p) return null;
    const list = (App.shared && App.shared.employees) || [];
    const exact = list.filter((e) => String(e.name || '').trim() === String(p.name || '').trim())[0];
    if (exact) return exact;
    return list.filter((e) => e.role && p.role && String(e.role).indexOf(String(p.role)) > -1)[0] || null;
  };

  App.sharedAsset = function (u) {
    const raw = String(u || '').trim();
    if (!raw) return '';
    if (/^(https?:|data:|\/)/i.test(raw)) return raw;
    const base = String((App.shared && App.shared.url) || App.SHARED_URL || '');
    const dir = base.replace(/[^/]*$/, '');
    return dir + raw;
  };

  // the public feed is status-only: fixed stage labels, no captions, research, client text or artwork URLs
  App.SHARED_STAGES = {
    research: 'بحث',
    caption: 'كتابة الكابشن',
    design: 'تصميم',
    review: 'مراجعة',
    schedule: 'جدولة النشر',
    publish: 'نشر',
    other: 'شغل جاري'
  };
  App.sharedStage = function (key) {
    const k = String(key || '').trim();
    return App.SHARED_STAGES[k] || App.SHARED_STAGES.other;
  };
  App.sharedStatusOk = function (v) {
    const k = String(v || '').trim();
    return (k === 'working' || k === 'waiting' || k === 'idle') ? k : 'idle';
  };

  // keep only the fields the public page is allowed to show
  App.sanitizeShared = function (raw) {
    const safeName = (v) => String(v == null ? '' : v).slice(0, 40).trim();
    const list = (raw && Array.isArray(raw.employees)) ? raw.employees : [];
    const employees = list.filter((e) => e && e.name).slice(0, 40).map((e) => {
      const cur = e.currentTask || null;
      const to = e.handedTo || null;
      return {
        name: safeName(e.name),
        role: safeName(e.role),
        status: App.sharedStatusOk(e.status),
        stageKey: String((cur && cur.stageKey) || e.stageKey || '').trim(),
        stage: App.sharedStage((cur && cur.stageKey) || e.stageKey),
        since: String((cur && (cur.startedAt || cur.since)) || e.since || ''),
        published: !!(e.published || (e.lastDelivery && e.lastDelivery.published)),
        link: (e.published && e.link) ? String(e.link) : '',
        handedTo: to && to.name ? {
          name: safeName(to.name),
          stage: App.sharedStage(to.stageKey),
          at: String(to.at || '')
        } : null
      };
    });
    const chain = (Array.isArray(raw && raw.chain) ? raw.chain : []).slice(0, 20).map((c) => ({
      from: safeName(c && c.from),
      to: safeName(c && c.to),
      at: String((c && c.at) || ''),
      stage: App.sharedStage(c && c.stageKey)
    }));
    return {
      updatedAt: String((raw && raw.updatedAt) || ''),
      source: String((raw && raw.source) || ''),
      sample: !!(raw && raw.sample),
      employees: employees,
      chain: chain
    };
  };

  App.applySharedState = function (data, url) {
    if (!data || !Array.isArray(data.employees)) return false;
    const safe = App.sanitizeShared(data);
    App.shared.updatedAt = safe.updatedAt;
    App.shared.source = safe.source;
    App.shared.sample = safe.sample;
    App.shared.employees = safe.employees;
    App.shared.chain = safe.chain;
    App.shared.url = String(url || '');
    try { localStorage.setItem(App.SHARED_CACHE, JSON.stringify({ data: data, url: url, at: new Date().toISOString() })); } catch (e) {}
    return true;
  };

  App.loadSharedState = async function () {
    const forced = new URLSearchParams(location.search).get('state');
    const url = forced || App.SHARED_URL;
    App.shared.status = 'loading';
    if (App.renderShared) App.renderShared();
    try {
      const bust = url + (url.indexOf('?') > -1 ? '&' : '?') + 't=' + Date.now();
      const res = await fetch(bust, { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      if (!App.applySharedState(data, url)) throw new Error('bad shape');
      App.shared.status = 'live';
      App.shared.error = '';
    } catch (e) {
      let cached = null;
      try { cached = JSON.parse(localStorage.getItem(App.SHARED_CACHE) || 'null'); } catch (err) {}
      if (cached && cached.data && App.applySharedState(cached.data, cached.url || url)) {
        App.shared.status = 'cached';
        App.shared.error = String((e && e.message) || e);
      } else {
        App.shared.status = 'none';
        App.shared.error = String((e && e.message) || e);
      }
    }
    if (App.renderShared) App.renderShared();
    return App.shared;
  };

  App.geminiPrompt = function (person, task) {
    const resp = ((person && person.responsibilities) || []).join('، ');
    return [
      'أنت ' + (person ? person.name : 'عضو فريق') + ' — ' + (person ? (person.role || 'مسؤول') : 'مسؤول') + ' في A.S. Creative Studio.',
      'الاستوديو استوديو تصميم بالذكاء الاصطناعي في مصر، شغله: تصاميم سوشيال ميديا، تحويل صورة منتج بخلفية بيضاء إلى إعلان جاهز، تعديل صور قبل/بعد (ريتوش)، وإعلانات فيديو قصيرة.',
      resp ? 'مسؤولياتك في الاستوديو: ' + resp + '.' : '',
      (person && person.standing) ? 'تعليمات ثابتة من صاحب الاستوديو لازم تلتزم بيها في كل مرة: ' + person.standing : '',
      'المطلوب الآن تنفيذ هذه المهمة فعليًا: "' + ((task && task.title) || '') + '".',
      (task && task.project) ? 'المشروع: ' + task.project + '.' : '',
      (task && task.output) ? 'المخرج المطلوب: ' + task.output + '.' : '',
      (task && task.carry && task.carry.delivered) ? 'المهمة دي مكمّلة على شغل زميل: ' + (task.carry.fromName || 'زميل') + ' سلّم الخطوة اللي قبلها، وأنت مكمّل عليه — استخدم تفاصيل التسليم ده وابنِ عليه، ومتبدأش من الصفر.' : '',
      (task && task.carry && task.carry.delivered) ? 'التسليم السابق:\n---\n' + String(task.carry.delivered).slice(0, 4000) + '\n---' : '',
      (task && task.carry && task.carry.why) ? 'سبب التحويل: ' + task.carry.why : '',
      'اكتب بالمصري، ومعاك مخرج محدد جاهز للاستخدام (نص إعلان، كابشن، سكريبت، أو خطة قصيرة بأرقام) — مش خطة عامة ولا أسئلة توضيحية.',
      'لو ناقصك معلومة، افترض الأكثر منطقية واذكرها في سطر واحد، وابدأ مباشرة بالمخرج.',
      'وفي آخر ردك، بعد المخرج، ضيف سطر واحد بالظبط بالشكل ده ومفيش أي كلام بعده:',
      '[[NEXT]]{"next":"اسم زميل واحد من الفريق أو لا","why":"سبب قصير في سطر"}',
      'اختار زميل مختلف عنك، أو اكتب "لا" لو الشغل خلص ومحتاجش حد تاني.'
    ].filter(Boolean).join('\n');
  };

  App.BUILD = '2026-12-13d';
  App.geminiErrorText = function (status, body, where) {
    const raw = typeof body === 'string' ? body : JSON.stringify(body || {});
    const low = raw.toLowerCase();
    let gmsg = '';
    try { gmsg = (body && body.error && body.error.message) || ''; } catch (e) {}
    const detail = ' [' + (where || 'طلب جيمناي') + ' ← HTTP ' + status + (gmsg ? ': ' + String(gmsg).slice(0, 140) : '') + ']';
    let m;
    if (status === 400 && /api[_ ]?key|api key not valid/.test(low)) m = 'جيمناي رفض المفتاح (API key not valid). راجع المفتاح في الإعدادات ← جيمناي، وتأكد إنه مفعّل من Google AI Studio.';
    else if (status === 403) m = 'جوجل رفضت الطلب (403). غالبًا المفتاح مش مفعّل للموديل ده أو محظور على المشروع.';
    else if (status === 429 || /quota|resource_exhausted/.test(low)) m = 'حصة جيمناي خلصت دلوقتي (quota). استنى دقيقة أو جرّب موديل أخف.';
    else if (status === 404) m = (where && where.indexOf('GET models') === 0)
      ? 'جوجل ردّت 404 على طلب قائمة الموديلات.'
      : 'الموديل المحدد مش متاح للمفتاح ده.';
    else if (status >= 500) m = 'خدمة جيمناي مش متاحة دلوقتي (خطأ ' + status + ' من جوجل). جرّب بعد شوية.';
    else m = 'جيمناي رجّع خطأ ' + status + '.';
    return m + detail;
  };

  App.GEMINI_MODELS_STORE = 'as_studio_hq_gemini_models';
  App.cachedModels = function () {
    try { return App.rankModels(JSON.parse(localStorage.getItem(App.GEMINI_MODELS_STORE) || '[]') || []); } catch (e) { return []; }
  };
  App.listGeminiModels = async function () {
    if (App._geminiListPromise) return App._geminiListPromise;   // one request even when eight callers start together
    App._geminiListPromise = App._fetchModels().finally(() => { App._geminiListPromise = null; });
    return App._geminiListPromise;
  };
  App._fetchModels = async function () {
    const key = App.geminiKey();
    if (!key) { const e = new Error('no-key'); e.code = 'no-key'; throw e; }
    let res;
    try {
      res = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { headers: { 'x-goog-api-key': key } });
    } catch (err) { const e = new Error('network'); e.code = 'network'; e.detail = 'GET models ← ' + (err && err.name) + ': ' + (err && err.message); throw e; }
    let data = null;
    try { data = await res.json(); } catch (e) {}
    if (!res.ok) { const e = new Error(App.geminiErrorText(res.status, data, 'GET models (قائمة الموديلات)')); e.code = 'api'; e.status = res.status; e.call = 'list'; throw e; }
    const list = App.rankModels(((data && data.models) || [])
      .map((m) => ({
        id: String(m.name || m.baseModelId || '').replace(/^\/?models\//, '').trim(),
        methods: m.supportedGenerationMethods || [],
        outs: m.outputModalities || m.output_modalities || null
      }))
      .filter((r) => r.id)
      .filter((r) => r.methods.indexOf('generateContent') > -1)
      .filter((r) => !r.outs || r.outs.map((x) => String(x).toUpperCase()).indexOf('TEXT') > -1)
      .map((r) => r.id));
    try { localStorage.setItem(App.GEMINI_MODELS_STORE, JSON.stringify(list)); } catch (e) {}
    return list;
  };
  App.pickGeminiModel = function (list) {
    const ranked = App.rankModels(list || App.cachedModels());
    return ranked[0] || '';
  };

  function imgParts(text, image) {
    const parts = [{ text: text }];
    if (image && image.dataUrl) {
      const m = /^data:([^;]+);base64,(.*)$/.exec(image.dataUrl);
      if (m) parts.push({ inline_data: { mime_type: m[1], data: m[2] } });
    }
    return parts;
  }
  App.geminiRaw = async function (model, text, maxTokens, image) {
    const key = App.geminiKey();
    if (!key) { const e = new Error('no-key'); e.code = 'no-key'; throw e; }
    const url = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent';
    let res;
    const ctl = new AbortController();
    const tmo = setTimeout(() => ctl.abort(), 45000);
    try {
      res = await fetch(url, {
        method: 'POST',
        signal: ctl.signal,
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: imgParts(text, image) }],
          generationConfig: { temperature: 0.7, maxOutputTokens: maxTokens || 1400 }
        })
      });
    } catch (err) {
      clearTimeout(tmo);
      const ab = err && err.name === 'AbortError';
      const e = new Error(ab ? 'جيمناي ما ردّش خلال ٤٥ ثانية (انتهت المهلة). جرّب تاني.' : 'network');
      e.code = ab ? 'timeout' : 'network';
      e.detail = 'generateContent للموديل ' + model + ' ← ' + (err && err.name) + ': ' + (err && err.message);
      throw e;
    }
    clearTimeout(tmo);
    let data = null;
    try { data = await res.json(); } catch (e) {}
    if (!res.ok) { const e = new Error(App.geminiErrorText(res.status, data, 'generateContent للموديل ' + model)); e.code = 'api'; e.status = res.status; e.call = 'gen'; throw e; }
    const cand = data && data.candidates && data.candidates[0];
    const parts = (cand && (cand.parts || (cand.content && cand.content.parts))) || [];
    const out = parts.map((x) => x.text || '').join('\n').trim();
    if (!out) { const e = new Error('جيمناي رجّع رد فاضي (يمكن المحتوى اتحجب أو التوكنز خلصت). جرّب تاني.'); e.code = 'empty'; throw e; }
    return out;
  };

  /* Calls the saved model. 503/429: retries the same model twice (2s, 5s) and says so,
     then falls back to the next model from the key's list (404 also falls back).
     Records which model finally answered. Every request has a 45s timeout, so nothing hangs. */
  App.errText = function (e) {
    if (e.code === 'network') return 'المتصفح مش قادر يوصل لجيمناي (الشبكة، أو جوجل قفل الاتصال وهو مشغول، أو مانع إعلانات).' + (e.detail ? ' [' + e.detail + ']' : '');
    return e.message;
  };
  App.geminiCall = async function (text, opts) {
    const maxTokens = opts && opts.maxTokens;
    const say = (opts && opts.onStatus) || function () {};
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const asked = (opts && opts.model) || '';
    let discovered = App.cachedModels();
    if (!discovered.length) { try { discovered = await App.listGeminiModels(); } catch (e) { discovered = []; } }
    let first = App.isTextModel(asked) ? String(asked).trim() : App.geminiModel();
    if (first && discovered.length && discovered.indexOf(first) < 0) first = '';
    if (!first) first = discovered[0] || '';
    if (!first) {
      const e0 = new Error('مفيش موديل متاح: جبت قايمة الموديلات من جوجل بالمفتاح اللي في الإعدادات ومفيش فيها موديل flash نصي. اضغط «اختبر الاتصال» في الإعدادات ← جيمناي.');
      e0.code = 'api'; e0.status = 0; throw e0;
    }
    App.geminiUsed = first;
    App.geminiSwitched = '';
    const busy = (e) => (e.code === 'api' && e.status === 503) || e.code === 'network' || e.code === 'timeout';
    const quota = (e) => e.code === 'api' && e.status === 429;
    const wrongKind = (e) => e.code === 'api' && e.status === 400 && /modality|not supported|only supports|text-out|response_?modalities/i.test(e.message || '');
    const missing = (e) => e.code === 'api' && e.status === 404;
    const image = (opts && opts.image) || null;
    const attempt = async (model, retries) => {
      const waits = [2000, 5000];
      for (let i = 0; ; i++) {
        try { return await App.geminiRaw(model, text, maxTokens, image); }
        catch (e) {
          if (busy(e) && i < retries) { say('جوجل مشغول، بحاول تاني… (' + (i + 1) + '/' + retries + ')'); await sleep(waits[i]); continue; }
          throw e;
        }
      }
    };
    let firstErr;
    try { return await attempt(first, 2); }
    catch (err) {
      if (!(missing(err) || wrongKind(err) || busy(err) || quota(err))) throw err;
      firstErr = err;
    }
    if (quota(firstErr)) say(App.geminiQuotaMsg(first) + ' بجرّب موديل فلاش تاني مرة واحدة…');
    else if (wrongKind(firstErr)) say('الموديل ' + first + ' مش بيرد نص — بجرّب موديل تاني…');
    else say('بجرّب موديل تاني…');
    // the chain is whatever his key actually offers, minus the one that just failed
    if (missing(firstErr)) {
      App.dropModel(first);
      try { discovered = await App.listGeminiModels(); } catch (e2) { discovered = discovered || []; }
    }
    const dead = {};
    dead[first] = 1;
    const order = (discovered || []).filter((m) => !dead[m]);
    const maxFallbacks = quota(firstErr) ? 1 : 2;   // a quota error gets one fallback, never four attempts
    let lastErr = firstErr, lastModel = first, tried = 0;
    for (const m of order) {
      if (tried >= maxFallbacks) break;
      tried++;
      say('بجرّب ' + m + '…');
      try {
        const out = await attempt(m, 0);
        if (missing(firstErr)) App.setGeminiModel(m);
        App.geminiUsed = m;
        App.geminiSwitched = first + ' ← ' + m;
        return out;
      } catch (e) {
        lastErr = e; lastModel = m;
        if (missing(e)) { App.dropModel(m); dead[m] = 1; continue; }
        if (quota(e)) break;
        if (!(wrongKind(e) || busy(e))) throw e;
      }
    }
    if (quota(lastErr)) {
      App.geminiFailedModel = lastModel;
      const e5 = new Error(App.geminiQuotaMsg(lastModel, first));
      e5.code = 'api'; e5.status = 429; throw e5;
    }
    App.geminiFailedModel = lastModel;
    const fin = new Error('مفيش موديل شغال على مفتاحك (آخر واحد جربته: ' + lastModel + ') — والقايمة دي متجباة من جوجل دلوقتي. جرّب «اختبر الاتصال» تاني، ولو نفس الحكاية ابعتلي الرسالة دي. آخر خطأ: ' + App.errText(lastErr));
    fin.code = 'api'; fin.status = lastErr.status; throw fin;
  };
})();
