/* ===== office3d.js — isometric-style Three.js office scene ===== */
(function () {
  const App = (window.App = window.App || {});
  const O = (App.Office3D = {});

  const FLOOR_W = 26, FLOOR_D = 18;
  const DESK_SLOTS = (function () {
    const out = [];
    [-2.4, 1.6, 5.6].forEach((z) => [-4.8, -1.2, 2.4, 6.0].forEach((x) => out.push({ x: x, z: z })));
    return out;
  })();

  let renderer, scene, camera, canvas, raf = 0, running = false;
  let raycaster, pointerNDC;
  let personGroups = [], labelSprites = [], pickables = [];
  let boardMesh = null, boardCanvas = null;
  let hoverId = null;
  let cam = { fit: 0.95, phi: 0.95, theta: 0.7, target: null, dist: 60 };
  let drag = null;
  let labelsOn = true;
  let lowPower = false;
  const clock = { t: 0 };
  let fxItems = [];
  const workMarks = {};
  let tagLayer = null;
  const tagEls = new Map();
  let frameNo = 0, tagMeasureTick = 0;

  const COL = {
    floor: '#e6ddcb', floorLine: '#d7ccb6', wall: '#ded4c1', base: '#c3b9a5',
    wood: '#c9a273', woodDark: '#a9835a', metal: '#8d9490', dark: '#2f3a3d',
    glass: '#cfe6ee', plant: '#3f7d55', pot: '#b98b5e', skin: '#e6b58c', hair: '#2b2119'
  };

  function mat(color, opts) {
    return new THREE.MeshStandardMaterial(Object.assign({ color: new THREE.Color(color), roughness: 0.85, metalness: 0.02 }, opts || {}));
  }
  function box(w, h, d, color, x, y, z, opts) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), opts && opts.material ? opts.material : mat(color, opts));
    m.position.set(x, y, z);
    if (opts && opts.castShadow !== false) m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  const AR_FONT = '"Noto Sans Arabic","Cairo","Segoe UI",Tahoma,Arial,sans-serif';

  function ctex(c, repeat) {
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = 4;
    if (THREE.sRGBEncoding !== undefined) t.encoding = THREE.sRGBEncoding;
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
    return t;
  }

  /* ---------- textures ---------- */
  function floorTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const x = c.getContext('2d');
    x.fillStyle = COL.floor; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      x.fillStyle = (i + j) % 2 ? '#e9e0ce' : '#ece4d3';
      x.fillRect(i * 128, j * 128, 128, 128);
    }
    x.strokeStyle = COL.floorLine; x.lineWidth = 3;
    x.strokeRect(0, 0, 256, 256);
    x.beginPath(); x.moveTo(128, 0); x.lineTo(128, 256); x.moveTo(0, 128); x.lineTo(256, 128); x.stroke();
    return ctex(c, [13, 9]);
  }

  function rugTexture(deptName, color) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 420;
    const x = c.getContext('2d');
    x.clearRect(0, 0, 512, 420);
    x.fillStyle = color; x.globalAlpha = 0.16; roundRect(x, 6, 6, 500, 408, 26); x.fill();
    x.globalAlpha = 0.55; x.strokeStyle = color; x.lineWidth = 4; roundRect(x, 12, 12, 488, 396, 22); x.stroke();
    x.globalAlpha = 1;
    x.fillStyle = 'rgba(22,33,29,.8)';
    x.font = '800 50px ' + AR_FONT;
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(deptName, 256, 344, 470);
    return ctex(c);
  }

  function labelTexture(text, color, sub) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = sub ? 176 : 128;
    const x = c.getContext('2d');
    x.fillStyle = 'rgba(255,255,255,.94)';
    roundRect(x, 4, 20, 504, sub ? 128 : 84, 34); x.fill();
    x.strokeStyle = color; x.lineWidth = 6; roundRect(x, 4, 20, 504, sub ? 128 : 84, 34); x.stroke();
    x.fillStyle = '#16211d';
    x.font = '700 44px ' + AR_FONT;
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(text, 256, sub ? 52 : 62, 470);
    if (sub) {
      x.fillStyle = '#4a5a55';
      x.font = '500 30px ' + AR_FONT;
      x.fillText(sub, 256, 104, 466);
    }
    return ctex(c);
  }

  /* ---------- permanent name tags (HTML overlay: crisp at any zoom) ---------- */
  function ensureTagLayer() {
    const host = canvas && canvas.parentNode;
    if (!host) return null;
    if (tagLayer && tagLayer.isConnected && tagLayer.parentNode === host) return tagLayer;
    tagLayer = host.querySelector('.stage-tags');
    if (!tagLayer) {
      tagLayer = document.createElement('div');
      tagLayer.className = 'stage-tags';
      const ui = host.querySelector('.stage-ui');
      host.insertBefore(tagLayer, ui || null);
    }
    return tagLayer;
  }

  function measureTags() {
    tagEls.forEach((el) => {
      const w = el.offsetWidth, h = el.offsetHeight;
      if (w && h) { el._w = w; el._h = h; }
    });
  }

  function buildTags() {
    const layer = ensureTagLayer();
    if (!layer) return;
    tagEls.forEach((el) => el.remove());
    tagEls.clear();
    (App.state.people || []).forEach((p) => {
      const el = document.createElement('div');
      el.className = 'o3d-tag';
      el.style.setProperty('--tag', (App.dept(p.deptId) || {}).color || '#12695a');
      const b = document.createElement('b');
      b.textContent = p.name;
      const s = document.createElement('span');
      s.textContent = (App.personLine ? App.personLine(p.id) : '') || '';
      el.appendChild(b);
      el.appendChild(s);
      el.addEventListener('click', () => { if (App.openPersonCard) App.openPersonCard(p.id); });
      layer.appendChild(el);
      tagEls.set(p.id, el);
    });
    measureTags();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measureTags).catch(() => {});
    updateTags();
  }

  // keeps every tag over its own head and stops tags covering each other
  function updateTags() {
    if (!tagLayer || !camera || !canvas) return;
    const W = canvas.clientWidth || 0, H = canvas.clientHeight || 0;
    if (!W || !H) return;
    const items = [];
    personGroups.forEach((g) => {
      const el = tagEls.get(g.userData.personId);
      if (!el) return;
      const v = new THREE.Vector3();
      g.getWorldPosition(v);
      v.y += 1.6;
      v.project(camera);
      if (v.z > 1) { el.style.visibility = 'hidden'; return; }
      el.style.visibility = '';
      items.push({ el: el, x: (v.x * 0.5 + 0.5) * W, y: (-v.y * 0.5 + 0.5) * H });
    });
    const narrow = W < 520;
    const padTop = narrow ? 58 : 10;
    const padBottom = narrow ? 10 : 8;
    if (tagMeasureTick++ % 40 === 0) measureTags();
    const placed = [];
    items.sort((a, b) => a.y - b.y);
    items.forEach((it) => {
      const el = it.el;
      if (!el._w || !el._h) { el._w = el.offsetWidth || 88; el._h = el.offsetHeight || 26; }
      const w = el._w, h = el._h;
      let cx = Math.min(Math.max(it.x, w / 2 + 3), Math.max(w / 2 + 3, W - w / 2 - 3));
      // keep clear of the zoom buttons stacked on the inline-end edge (before collision checks)
      if (narrow && it.y - h / 2 < 214 && cx + w / 2 > W - 54) cx = Math.max(w / 2 + 3, W - 54 - w / 2);
      const hit = (y) => placed.some((r) => Math.abs(r.cx - cx) < (r.w + w) / 2 + 2 && Math.abs(r.cy - y) < (r.h + h) / 2 + 1);
      let cy = it.y - h / 2 - 2;
      let guard = 0;
      while (hit(cy) && guard++ < 16) cy -= h + 2;
      if (cy - h / 2 < padTop) {
        cy = it.y - h / 2 - 2;
        let g2 = 0;
        while (hit(cy) && g2++ < 12) cy += h + 2;
      }
      cy = Math.min(Math.max(cy, padTop + h / 2), Math.max(padTop + h / 2, H - padBottom - h / 2));
      placed.push({ cx: cx, cy: cy, w: w, h: h });
      el.style.transform = 'translate(' + Math.round(cx) + 'px,' + Math.round(cy) + 'px) translate(-50%,-50%)';
    });
  }

  function signTexture() {
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 384;
    const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 1024, 384);
    g.addColorStop(0, '#12231f'); g.addColorStop(1, '#1d3b33');
    x.fillStyle = g; x.fillRect(0, 0, 1024, 384);
    x.fillStyle = '#d8b26a';
    x.font = '800 92px ' + AR_FONT; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('A.S. Creative Studio', 512, 130, 940);
    x.fillStyle = '#e9f2ee';
    x.font = '600 54px ' + AR_FONT;
    x.fillText('استوديو تصميم بالذكاء الاصطناعي', 512, 232, 900);
    x.fillStyle = '#9fc2b5';
    x.font = '500 38px ' + AR_FONT;
    x.fillText('القاهرة · مصر', 512, 310, 900);
    return ctex(c);
  }

  function drawBoardTexture() {
    const c = boardCanvas || (boardCanvas = document.createElement('canvas'));
    c.width = 1024; c.height = 512;
    const x = c.getContext('2d');
    x.fillStyle = '#f7f3e8'; x.fillRect(0, 0, 1024, 512);
    x.fillStyle = '#12231f'; x.fillRect(0, 0, 1024, 74);
    x.fillStyle = '#f4efe2';
    x.font = '700 40px ' + AR_FONT; x.textAlign = 'right'; x.textBaseline = 'middle';
    x.fillText('لوحة المهام', 990, 40);
    x.font = '600 24px ' + AR_FONT; x.fillStyle = '#a9bdb5';
    x.fillText('اسحب أو اضغط للفتح', 300, 40);
    const st = App.STATUSES;
    const colW = 236, gap = 10, startX = 1006;
    st.forEach((s, i) => {
      const cx = startX - i * (colW + gap) - colW;
      x.fillStyle = 'rgba(0,0,0,.045)'; roundRect(x, cx, 92, colW, 396, 14); x.fill();
      x.fillStyle = s.color; roundRect(x, cx + colW - 8, 100, 8, 30, 4); x.fill();
      x.fillStyle = '#16211d'; x.font = '700 26px ' + AR_FONT; x.textAlign = 'right';
      const count = App.state.tasks.filter((t) => t.status === s.id).length;
      x.fillText(s.label + ' (' + count + ')', cx + colW - 20, 126, colW - 30);
      const cards = App.state.tasks.filter((t) => t.status === s.id).slice(0, 3);
      cards.forEach((t, k) => {
        const y = 150 + k * 108;
        x.fillStyle = '#fff'; roundRect(x, cx + 12, y, colW - 24, 96, 10); x.fill();
        x.strokeStyle = 'rgba(0,0,0,.07)'; x.lineWidth = 2; roundRect(x, cx + 12, y, colW - 24, 96, 10); x.stroke();
        x.fillStyle = s.color; x.fillRect(cx + colW - 18, y + 12, 5, 72);
        x.fillStyle = '#16211d'; x.font = '600 21px ' + AR_FONT;
        wrapText(x, t.title, cx + colW - 32, y + 30, colW - 60, 24, 2);
        x.fillStyle = '#7b8782'; x.font = '500 18px ' + AR_FONT;
        x.fillText(App.personName(t.ownerId) + ' · ' + App.fmtDate(t.due).replace(' 2026', ''), cx + colW - 32, y + 78, colW - 60);
      });
      if (!cards.length) {
        x.fillStyle = '#a8b0ac'; x.font = '500 20px ' + AR_FONT;
        x.fillText('لا مهام', cx + colW - 30, 200);
      }
    });
    return ctex(c);
  }
  function wrapText(ctx, text, x, y, maxW, lineH, maxLines) {
    const words = String(text).split(' ');
    let line = '', lines = [];
    words.forEach((w) => {
      const test = line ? line + ' ' + w : w;
      if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; }
      else line = test;
    });
    if (line) lines.push(line);
    lines.slice(0, maxLines).forEach((l, i) => ctx.fillText(l, x, y + i * lineH, maxW));
  }

  /* ---------- furniture builders ---------- */
  function buildDesk(g, slot, deptColor) {
    const top = box(2.0, 0.08, 0.95, COL.wood, 0, 0.74, 0);
    g.add(top);
    g.add(box(1.9, 0.03, 0.85, '#f3ede1', 0, 0.79, 0, { castShadow: false }));
    [[-0.92, -0.4], [0.92, -0.4], [-0.92, 0.4], [0.92, 0.4]].forEach(([dx, dz]) => {
      g.add(box(0.08, 0.72, 0.08, COL.metal, dx, 0.36, dz));
    });
    // monitor
    const mon = box(0.84, 0.48, 0.05, '#2b3437', -0.5, 1.06, -0.2);
    g.add(mon);
    g.add(box(0.1, 0.16, 0.1, COL.dark, -0.5, 0.87, -0.2));
    g.add(box(0.34, 0.02, 0.2, COL.dark, -0.5, 0.81, -0.2));
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.42), new THREE.MeshBasicMaterial({ color: new THREE.Color('#4f8fae') }));
    screen.position.set(-0.5, 1.06, -0.17);
    g.add(screen);
    // keyboard + mug + papers
    g.add(box(0.5, 0.03, 0.16, '#e8e3d8', -0.2, 0.81, 0.22));
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.1, 12), mat(deptColor));
    mug.position.set(0.66, 0.86, -0.2); mug.castShadow = true; g.add(mug);
    g.add(box(0.24, 0.02, 0.32, '#fdfbf6', 0.45, 0.81, 0.1));
    // chair
    const chair = new THREE.Group();
    chair.add(box(0.52, 0.09, 0.52, '#4a5457', 0, 0.45, 0));
    chair.add(box(0.5, 0.6, 0.09, '#4a5457', 0, 0.78, 0.3));
    chair.add(box(0.1, 0.42, 0.1, COL.metal, 0, 0.22, 0));
    chair.add(box(0.42, 0.05, 0.42, COL.metal, 0, 0.03, 0));
    chair.position.set(0, 0, 0.78);
    g.add(chair);
    return g;
  }

  function buildPerson(person) {
    const g = new THREE.Group();
    const skin = mat(COL.skin, { roughness: 0.9 });
    const shirt = mat(person.color || '#12695a', { roughness: 0.9 });
    const dark = mat('#39424a');
    // legs (seated)
    g.add(box(0.36, 0.17, 0.44, '#3b4650', 0, 0.44, 0.18));
    g.add(box(0.15, 0.42, 0.15, '#3b4650', -0.1, 0.2, 0.34));
    g.add(box(0.15, 0.42, 0.15, '#3b4650', 0.1, 0.2, 0.34));
    // torso
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.22, 0.48, 14), shirt);
    torso.position.set(0, 0.78, 0.06); torso.castShadow = true; g.add(torso);
    // arms
    const armL = box(0.1, 0.34, 0.1, person.color || '#12695a', -0.24, 0.78, 0.0);
    const armR = box(0.1, 0.34, 0.1, person.color || '#12695a', 0.24, 0.78, 0.0);
    armL.rotation.x = 0.5; armR.rotation.x = 0.5;
    g.add(armL); g.add(armR);
    // head
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 18, 14), skin);
    head.position.set(0, 1.12, 0.02); head.castShadow = true; g.add(head);
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.152, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), mat(COL.hair, { roughness: 1 }));
    hair.position.set(0, 1.14, 0.0); g.add(hair);
    // eyes hint
    const eyeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#2b2119') });
    [-0.055, 0.055].forEach((dx) => {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), eyeMat);
      e.position.set(dx, 1.12, 0.14); g.add(e);
    });
    g.userData.personId = person.id;
    g.userData.baseY = 0;
    return g;
  }

  function buildPlant(x, z, s) {
    const g = new THREE.Group();
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * s, 0.17 * s, 0.32 * s, 12), mat(COL.pot));
    pot.position.y = 0.16 * s; pot.castShadow = true; g.add(pot);
    for (let i = 0; i < 4; i++) {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.2 * s, 10, 8), mat(i % 2 ? '#3f7d55' : '#4b8f62', { roughness: 1 }));
      leaf.scale.set(0.8, 1.25, 0.8);
      leaf.position.set(Math.cos(i * 1.7) * 0.13 * s, (0.45 + i * 0.1) * s, Math.sin(i * 1.7) * 0.13 * s);
      leaf.castShadow = true; g.add(leaf);
    }
    g.position.set(x, 0, z);
    return g;
  }

  /* ---------- scene assembly ---------- */
  function buildScene() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color('#c6d2cc');
    scene.fog = new THREE.Fog('#c6d2cc', 58, 100);

    camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 240);

    const hemi = new THREE.HemisphereLight(0xfdfbf6, 0xb8ae99, 0.55);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff4e2, 1.35);
    sun.position.set(14, 22, 16);
    sun.castShadow = !lowPower;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera;
    sc.left = -22; sc.right = 22; sc.top = 20; sc.bottom = -20; sc.near = 1; sc.far = 70;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.02;
    sc.updateProjectionMatrix();
    scene.add(sun);
    const fill = new THREE.DirectionalLight(0xdceaf2, 0.22);
    fill.position.set(-16, 12, -10);
    scene.add(fill);

    // diorama slab: the office sits on a visible plate
    const plinth = box(FLOOR_W + 0.7, 0.55, FLOOR_D + 0.7, '#b9af9a', 0, -0.28, 0, { castShadow: false });
    plinth.receiveShadow = true;
    scene.add(plinth);
    const edge = box(FLOOR_W + 0.9, 0.1, FLOOR_D + 0.9, '#a49a85', 0, -0.6, 0, { castShadow: false });
    edge.receiveShadow = true;
    scene.add(edge);

    // floor
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(FLOOR_W, FLOOR_D), new THREE.MeshStandardMaterial({ map: floorTexture(), roughness: 0.95 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
    scene.add(floor);

    // walls
    const backWall = box(FLOOR_W, 3.6, 0.22, COL.wall, 0, 1.8, -FLOOR_D / 2 - 0.11);
    scene.add(backWall);
    const leftWall = box(0.22, 3.6, FLOOR_D, COL.wall, -FLOOR_W / 2 - 0.11, 1.8, 0);
    scene.add(leftWall);
    scene.add(box(FLOOR_W, 0.14, 0.26, COL.base, 0, 0.07, -FLOOR_D / 2 + 0.02, { castShadow: false }));
    scene.add(box(0.26, 0.14, FLOOR_D, COL.base, -FLOOR_W / 2 + 0.02, 0.07, 0, { castShadow: false }));

    // windows on back wall
    const glassMat = new THREE.MeshStandardMaterial({ color: new THREE.Color('#bcd9e6'), roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.75 });
    [-8.4, -4.4, 0.2, 4.2].forEach((wx) => {
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.7), glassMat);
      pane.position.set(wx, 2.0, -FLOOR_D / 2 + 0.02);
      scene.add(pane);
      const frame = box(3.6, 1.9, 0.08, '#e3dccd', wx, 2.0, -FLOOR_D / 2 + 0.01, { castShadow: false });
      frame.material = mat('#e8e1d2');
      scene.add(frame);
      const inner = new THREE.Mesh(new THREE.PlaneGeometry(3.35, 1.65), glassMat);
      inner.position.set(wx, 2.0, -FLOOR_D / 2 + 0.06);
      scene.add(inner);
    });

    // meeting room (glass box, back-left)
    const mr = new THREE.Group();
    const glass = new THREE.MeshStandardMaterial({ color: new THREE.Color('#a9d3e0'), transparent: true, opacity: 0.36, roughness: 0.08, metalness: 0.1, side: THREE.DoubleSide });
    const paneGeoH = new THREE.PlaneGeometry(6.2, 2.4);
    const p1 = new THREE.Mesh(paneGeoH, glass); p1.position.set(0, 1.2, 0); mr.add(p1);
    const p2 = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 2.4), glass); p2.rotation.y = Math.PI / 2; p2.position.set(3.1, 1.2, 2.4); mr.add(p2);
    const frameMat = mat('#7d8781');
    [[-3.1, 0], [3.1, 0], [-3.1, 4.8], [3.1, 4.8]].forEach(([fx, fz]) => {
      mr.add(box(0.12, 2.4, 0.12, '#7d8781', fx, 1.2, fz, { material: frameMat }));
    });
    mr.add(box(6.3, 0.1, 0.1, '#7d8781', 0, 2.4, 0, { material: frameMat }));
    mr.add(box(6.3, 0.1, 0.1, '#7d8781', 0, 2.4, 4.8, { material: frameMat }));
    mr.add(box(0.1, 0.1, 4.8, '#7d8781', 3.1, 2.4, 2.4, { material: frameMat }));
    // table
    mr.add(box(2.8, 0.1, 1.25, '#d9c8ad', 0, 0.75, 1.2));
    mr.add(box(2.6, 0.04, 1.05, '#efe6d5', 0, 0.81, 1.2, { castShadow: false }));
    mr.add(box(0.24, 0.72, 0.24, COL.metal, 0, 0.38, 1.2));
    [[-0.9, 0.45], [0.9, 0.45], [-0.9, 1.95], [0.9, 1.95], [0, 2.1]].forEach(([cx, cz]) => {
      const ch = new THREE.Group();
      ch.add(box(0.46, 0.08, 0.46, '#5a6568', 0, 0.45, 0));
      ch.add(box(0.44, 0.5, 0.08, '#5a6568', 0, 0.72, 0.22));
      ch.add(box(0.09, 0.42, 0.09, COL.metal, 0, 0.22, 0));
      ch.position.set(cx, 0, cz);
      mr.add(ch);
    });
    // screen on wall inside meeting room
    mr.add(box(1.5, 0.85, 0.06, '#2b3437', 0, 1.85, 0.05));
    mr.position.set(-9.2, 0, -5.6);
    scene.add(mr);
    const mrLabel = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 0.68), new THREE.MeshBasicMaterial({ map: labelTexture('غرفة الاجتماعات', '#12695a'), transparent: true }));
    mrLabel.position.set(-9.2, 2.15, -3.15);
    scene.add(mrLabel);
    const mrRug = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 4.0), new THREE.MeshStandardMaterial({ color: new THREE.Color('#9fb3ad'), roughness: 0.95 }));
    mrRug.rotation.x = -Math.PI / 2;
    mrRug.position.set(-9.2, 0.015, -5.6);
    mrRug.receiveShadow = true;
    scene.add(mrRug);

    // reception
    const rec = new THREE.Group();
    rec.add(box(3.4, 1.0, 0.85, '#d8c7ab', 0, 0.5, 0));
    rec.add(box(3.6, 0.1, 1.0, '#f2ece0', 0, 1.03, 0));
    rec.add(box(0.12, 0.5, 0.7, '#b9a889', -1.6, 0.25, 0));
    // small plant on desk
    const deskPlant = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), mat('#4b8f62', { roughness: 1 }));
    deskPlant.position.set(1.3, 1.24, 0); rec.add(deskPlant);
    rec.position.set(-9.6, 0, 5.6);
    scene.add(rec);
    const recLabel = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.65), new THREE.MeshBasicMaterial({ map: labelTexture('الاستقبال', '#b8863b'), transparent: true }));
    recLabel.position.set(-9.6, 2.35, 5.6);
    scene.add(recLabel);
    const signGroup = new THREE.Group();
    const signPanel = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.65), new THREE.MeshBasicMaterial({ map: signTexture() }));
    signPanel.position.set(0, 2.0, 0.08);
    signGroup.add(signPanel);
    signGroup.add(box(4.62, 1.85, 0.1, '#12231f', 0, 2.0, 0));
    signGroup.add(box(0.12, 2.0, 0.12, '#3a4a45', -1.7, 1.0, 0));
    signGroup.add(box(0.12, 2.0, 0.12, '#3a4a45', 1.7, 1.0, 0));
    signGroup.add(box(1.9, 0.1, 0.7, '#3a4a45', 0, 0.05, 0));
    signGroup.position.set(-10.4, 0, 3.1);
    signGroup.rotation.y = 0.42;
    scene.add(signGroup);

    // task board on back wall
    boardMesh = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 3.7), new THREE.MeshBasicMaterial({ map: drawBoardTexture() }));
    boardMesh.position.set(6.6, 2.0, -FLOOR_D / 2 + 0.09);
    boardMesh.userData.action = 'board';
    scene.add(boardMesh);
    const boardFrame = box(7.9, 4.15, 0.12, '#a8926f', 6.6, 2.0, -FLOOR_D / 2 + 0.02);
    scene.add(boardFrame);
    pickables.push(boardMesh);

    // coffee corner
    const kt = new THREE.Group();
    kt.add(box(2.6, 0.9, 0.7, '#e2d6c2', 0, 0.45, 0));
    kt.add(box(2.7, 0.06, 0.8, '#f6f1e7', 0, 0.93, 0));
    const coffee = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.3, 12), mat('#4a4a4a'));
    coffee.position.set(-0.7, 1.1, 0); kt.add(coffee);
    kt.position.set(10.4, 0, 5.6);
    scene.add(kt);

    // lounge
    const sofa = new THREE.Group();
    sofa.add(box(2.4, 0.42, 0.85, '#5f7d74', 0, 0.24, 0));
    sofa.add(box(2.4, 0.5, 0.2, '#54726a', 0, 0.6, -0.32));
    sofa.add(box(0.22, 0.5, 0.85, '#54726a', -1.2, 0.4, 0));
    sofa.add(box(0.22, 0.5, 0.85, '#54726a', 1.2, 0.4, 0));
    sofa.position.set(10.2, 0, 0.6);
    scene.add(sofa);
    const table = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.08, 20), mat('#d9c8ad'));
    table.position.set(9.4, 0.42, 2.0); table.castShadow = true; scene.add(table);
    const tableLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.4, 10), mat('#8d7a5c'));
    tableLeg.position.set(9.4, 0.2, 2.0); scene.add(tableLeg);
    [[8.0, 3.1, 0.6], [10.8, 3.1, -0.6]].forEach(([ax, az, rot]) => {
      const arm = new THREE.Group();
      arm.add(box(0.75, 0.14, 0.75, '#6f8b82', 0, 0.4, 0));
      arm.add(box(0.75, 0.55, 0.12, '#617d75', 0, 0.66, -0.32));
      arm.add(box(0.08, 0.36, 0.08, COL.metal, -0.3, 0.18, -0.3));
      arm.add(box(0.08, 0.36, 0.08, COL.metal, 0.3, 0.18, -0.3));
      arm.position.set(ax, 0, az); arm.rotation.y = rot;
      scene.add(arm);
    });

    // wall clock on the back wall
    const clockFace = new THREE.Mesh(new THREE.CircleGeometry(0.42, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color('#fbf8f0') }));
    clockFace.position.set(-11.0, 2.7, -FLOOR_D / 2 + 0.03);
    scene.add(clockFace);
    const clockRing = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.47, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color('#3a4a45') }));
    clockRing.position.copy(clockFace.position); clockRing.position.z += 0.005;
    scene.add(clockRing);

    // pendant lamps
    [[-4.8, -2.4], [2.4, -2.4], [-1.2, 1.6], [6.0, 1.6], [-4.8, 5.6], [6.0, 5.6]].forEach(([lx, lz]) => {
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.3, 6), mat('#5a6568'));
      cord.position.set(lx, 3.9, lz); scene.add(cord);
      const shade = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.3, 16, 1, true), mat('#f0e8d8', { side: THREE.DoubleSide }));
      shade.position.set(lx, 3.2, lz); shade.castShadow = true; scene.add(shade);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff3d0') }));
      bulb.position.set(lx, 3.12, lz); scene.add(bulb);
    });

    // plants
    [[-12.0, -8.2, 1.2], [12.2, -8.2, 1.1], [12.4, 8.2, 1.2], [-12.2, 8.2, 1.0], [-6.4, 0.6, 0.9], [8.6, 2.2, 0.85]].forEach(([x, z, s]) => scene.add(buildPlant(x, z, s)));

    // desks, rugs, people
    personGroups = [];
    const people = App.state.people.slice(0, DESK_SLOTS.length);
    people.forEach((p, i) => {
      const slot = DESK_SLOTS[i];
      const dept = App.dept(p.deptId) || {};
      const rug = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 2.5), new THREE.MeshStandardMaterial({ map: rugTexture(dept.name || 'بدون قسم', dept.color || '#8b948f'), transparent: true, roughness: 0.95 }));
      rug.rotation.x = -Math.PI / 2;
      rug.position.set(slot.x, 0.012, slot.z - 0.1);
      rug.receiveShadow = true;
      scene.add(rug);

      const shadow = new THREE.Mesh(new THREE.CircleGeometry(1.15, 24), new THREE.MeshBasicMaterial({ color: 0x2a2a24, transparent: true, opacity: 0.1, depthWrite: false }));
      shadow.rotation.x = -Math.PI / 2; shadow.position.set(slot.x, 0.016, slot.z - 0.1); shadow.scale.set(1, 0.82, 1);
      scene.add(shadow);

      const deskGroup = new THREE.Group();
      buildDesk(deskGroup, slot, dept.color || '#12695a');
      deskGroup.position.set(slot.x, 0, slot.z);
      deskGroup.rotation.y = Math.PI;
      scene.add(deskGroup);

      const pg = buildPerson(p);
      pg.position.set(slot.x, 0, slot.z - 0.78);
      pg.rotation.y = Math.PI;
      pg.scale.setScalar(1.08);
      scene.add(pg);
      personGroups.push(pg);
      pickables.push(pg);

      // availability disc
      const disc = new THREE.Mesh(new THREE.CircleGeometry(0.34, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(availColor(p.availability)), transparent: true, opacity: 0.5 }));
      disc.rotation.x = -Math.PI / 2; disc.position.set(slot.x, 0.02, slot.z - 0.78);
      scene.add(disc);
      pg.userData.disc = disc;

      // label sprite
      const sub = (App.personLine ? App.personLine(p.id) : '') || '';
      const tex = labelTexture(p.name, dept.color || '#12695a', sub);
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, opacity: 0 }));
      sprite.scale.set(sub ? 1.85 : 1.7, sub ? 0.64 : 0.42, 1);
      sprite.position.set(slot.x, sub ? 1.98 : 1.82, slot.z - 0.78);
      sprite.userData.color = dept.color || '#12695a';
      sprite.userData.sub = sub;
      sprite.userData.personId = p.id;
      scene.add(sprite);
      labelSprites.push(sprite);
    });
    buildTags();
  }

  function availColor(a) {
    return ({ 'متاح': '#2f9e6b', 'مشغول': '#d98b23', 'في اجتماع': '#7a52c7', 'إجازة': '#4f83c8', 'غير متاح': '#b3352f' })[a] || '#8b948f';
  }

  /* ---------- camera ---------- */
  function applyCamera() {
    const t = cam.target || new THREE.Vector3(0, 0.4, 0);
    const sp = Math.sin(cam.phi), cp = Math.cos(cam.phi);
    camera.position.set(
      t.x + cam.dist * sp * Math.sin(cam.theta),
      t.y + cam.dist * cp,
      t.z + cam.dist * sp * Math.cos(cam.theta)
    );
    camera.lookAt(t);
  }

  function updateFrustum() {
    if (!camera || !canvas) return;
    const w = canvas.clientWidth || 900, h = canvas.clientHeight || 520;
    const aspect = Math.max(0.35, w / h);
    const ct = Math.abs(Math.cos(cam.theta)), st = Math.abs(Math.sin(cam.theta));
    const extW = FLOOR_W * ct + FLOOR_D * st + 1.6;
    const extH = (FLOOR_W * st + FLOOR_D * ct) * Math.cos(cam.phi) + 4.2 * Math.sin(cam.phi) + 1.6;
    let vh;
    if (aspect >= 1) vh = Math.max(extW / aspect, extH * 0.98);
    else vh = Math.max(extH * 1.05, (extW / aspect) * 0.62);
    vh *= cam.fit;
    const halfH = vh / 2, halfW = halfH * aspect;
    camera.left = -halfW; camera.right = halfW; camera.top = halfH; camera.bottom = -halfH;
    camera.updateProjectionMatrix();
  }

  function resize() {
    if (!renderer || !canvas) return;
    const w = canvas.clientWidth || 800, h = canvas.clientHeight || 500;
    renderer.setSize(w, h, false);
    updateFrustum();
    applyCamera();
    updateTags();
    renderer.render(scene, camera);
  }

  /* ---------- picking ---------- */
  function pickAt(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNDC, camera);
    const hits = raycaster.intersectObjects(pickables, true);
    for (const h of hits) {
      let o = h.object;
      while (o) {
        if (o.userData && (o.userData.personId || o.userData.action)) return o.userData;
        o = o.parent;
      }
    }
    return null;
  }

  function findPersonGroup(id) {
    return personGroups.find((g) => g.userData.personId === id);
  }

  /* ---------- events ---------- */
  function bindEvents() {
    canvas.addEventListener('pointerdown', (e) => {
      drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, theta: cam.theta, phi: cam.phi, moved: 0, id: e.pointerId, pan: e.button === 2 || e.shiftKey };
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* synthetic events */ }
    });
    canvas.addEventListener('pointermove', (e) => {
      if (drag) {
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        drag.moved += Math.abs(dx) + Math.abs(dy);
        if (drag.pan) {
          const t = cam.target || new THREE.Vector3(0, 0.6, 0);
          const k = cam.radius * 0.0016;
          t.x -= (dx * Math.cos(cam.theta) - dy * Math.sin(cam.theta)) * k;
          t.z += (dx * Math.sin(cam.theta) + dy * Math.cos(cam.theta)) * k;
          t.x = Math.max(-14, Math.min(14, t.x));
          t.z = Math.max(-10, Math.min(10, t.z));
          cam.target = t;
        } else {
          cam.theta = drag.theta - dx * 0.007;
          cam.phi = Math.max(0.45, Math.min(1.32, drag.phi - dy * 0.005));
        }
        drag.x = e.clientX; drag.y = e.clientY;
        applyCamera();
      } else {
        const hit = pickAt(e.clientX, e.clientY);
        const id = hit && hit.personId;
        if (id !== hoverId) {
          hoverId = id;
          canvas.style.cursor = id ? 'pointer' : (hit && hit.action ? 'pointer' : 'grab');
          personGroups.forEach((g) => {
            const on = g.userData.personId === id;
            g.scale.setScalar(on ? 1.06 : 1);
          });
        }
      }
    });
    canvas.addEventListener('pointerup', (e) => {
      const d = drag; drag = null;
      if (!d) return;
      if (d.moved < 6) {
        const hit = pickAt(e.clientX, e.clientY);
        if (hit && hit.personId && App.openPersonCard) App.openPersonCard(hit.personId);
        else if (hit && hit.action === 'board' && App.goto) App.goto('board');
      }
    });
    canvas.addEventListener('pointercancel', () => { drag = null; });
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      cam.fit = Math.max(0.5, Math.min(1.9, cam.fit * (1 + e.deltaY * 0.0012)));
      updateFrustum();
    }, { passive: false });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    let pinch = null;
    canvas.addEventListener('touchmove', (e) => {
      if (e.touches.length === 2) {
        const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
        if (pinch) {
          cam.fit = Math.max(0.5, Math.min(1.9, cam.fit * (pinch / d)));
          updateFrustum();
        }
        pinch = d;
      }
    }, { passive: true });
    canvas.addEventListener('touchend', () => { pinch = null; });
  }

  /* ---------- loop ---------- */
  function loop() {
    raf = requestAnimationFrame(loop);
    if (!running) return;
    clock.t += 0.016;
    personGroups.forEach((g, i) => {
      const ph = i * 1.3;
      g.position.y = Math.sin(clock.t * 1.1 + ph) * 0.012;
      g.rotation.y = Math.sin(clock.t * 0.6 + ph) * 0.06;
    });
    for (let k = fxItems.length - 1; k >= 0; k--) {
      const f = fxItems[k];
      f.t += 0.016;
      if (f.kind === 'pulse') {
        const s2 = 1 + Math.sin(f.t * 3.4) * 0.12;
        if (f.ring) { f.ring.scale.set(s2, s2, 1); f.ring.material.opacity = 0.45 + Math.abs(Math.sin(f.t * 3.4)) * 0.45; }
        if (f.bub) f.bub.position.y = f.baseY + Math.sin(f.t * 2.2) * 0.07;
      } else if (f.kind === 'fly') {
        const p = Math.min(1, f.t / f.dur);
        const e = p * p * (3 - 2 * p);
        f.mesh.position.x = f.from.x + (f.to.x - f.from.x) * e;
        f.mesh.position.z = f.from.z + (f.to.z - f.from.z) * e;
        f.mesh.position.y = 1.45 + Math.sin(Math.PI * p) * 0.85;
        f.mesh.rotation.y += 0.12;
        f.mesh.rotation.z = Math.sin(p * Math.PI) * 0.5;
        if (p >= 1) {
          scene.remove(f.mesh);
          fxItems.splice(k, 1);
          if (f.cb) f.cb();
        }
      }
    }
    frameNo = (frameNo + 1) % 3;
    if (frameNo === 0) updateTags();
    renderer.render(scene, camera);
  }

  /* ---------- public ---------- */
  O.init = function (canvasEl, opts) {
    opts = opts || {};
    // r149: convert material colours from sRGB so lighting does not blow out
    if (THREE.ColorManagement) {
      if ('legacyMode' in THREE.ColorManagement) THREE.ColorManagement.legacyMode = false;
      else THREE.ColorManagement.enabled = true;
    }
    lowPower = !!opts.lowPower;
    canvas = canvasEl;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: !lowPower, alpha: false, powerPreference: 'high-performance' });
    } catch (e) {
      return false;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowPower ? 1 : 2));
    renderer.shadowMap.enabled = !lowPower;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if ('outputColorSpace' in renderer && THREE.SRGBColorSpace) renderer.outputColorSpace = THREE.SRGBColorSpace;
    else if (THREE.sRGBEncoding !== undefined) renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    raycaster = new THREE.Raycaster();
    pointerNDC = new THREE.Vector2();
    cam.target = new THREE.Vector3(0, 0.9, 0.4);
    buildScene();
    applyCamera();
    bindEvents();
    resize();
    if (window.ResizeObserver) new ResizeObserver(() => resize()).observe(canvas);
    window.addEventListener('resize', resize);
    running = true;
    if (!raf) loop();
    O.setLabels(App.state.settings.labels3d !== false);
    builtSig = sceneSignature();
    return true;
  };

  O.stop = function () {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  };
  O.resume = function () { if (renderer) { running = true; if (!raf) loop(); resize(); } };
  O.setLabels = function (on) {
    labelsOn = !!on;
    labelSprites.forEach((s) => { s.visible = labelsOn; });
    if (tagLayer) tagLayer.style.display = labelsOn ? '' : 'none';
  };
  O.zoom = function (dir) {
    cam.fit = Math.max(0.5, Math.min(1.9, cam.fit * (dir > 0 ? 0.86 : 1.16)));
    updateFrustum();
  };
  O.reset = function () {
    cam.fit = 0.95; cam.phi = 0.95; cam.theta = 0.7;
    cam.target = new THREE.Vector3(0, 0.9, 0.4);
    applyCamera(); updateFrustum();
  };
  O.focusPerson = function (pid) {
    const idx = App.state.people.findIndex((p) => p.id === pid);
    if (idx < 0 || idx >= DESK_SLOTS.length) return;
    const slot = DESK_SLOTS[idx];
    cam.target = new THREE.Vector3(slot.x, 0.6, slot.z - 0.3);
    cam.fit = 0.62;
    applyCamera(); updateFrustum();
    const g = findPersonGroup(pid);
    if (g) { g.scale.setScalar(1.14); setTimeout(() => g.scale.setScalar(1), 900); }
  };
  O.focusDept = function (did) {
    const people = App.peopleOfDept(did);
    if (!people.length) return;
    const idxs = people.map((p) => App.state.people.findIndex((x) => x.id === p.id)).filter((i) => i >= 0 && i < DESK_SLOTS.length);
    if (!idxs.length) return;
    const xs = idxs.map((i) => DESK_SLOTS[i].x), zs = idxs.map((i) => DESK_SLOTS[i].z);
    cam.target = new THREE.Vector3((Math.min(...xs) + Math.max(...xs)) / 2, 0.6, (Math.min(...zs) + Math.max(...zs)) / 2 - 0.3);
    cam.fit = 0.75;
    applyCamera(); updateFrustum();
  };
  function sceneSignature() {
    return App.state.people.map((p) => [p.id, p.deptId, p.color, p.availability].join('~')).join('|') +
      '#' + App.state.departments.map((d) => d.id + d.color + d.name).join('|');
  }

  function rebuildScene() {
    if (scene) {
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          mats.forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); });
        }
      });
    }
    pickables = []; labelSprites = []; personGroups = []; boardMesh = null;
    fxItems.length = 0;
    Object.keys(workMarks).forEach((k2) => { delete workMarks[k2]; });
    buildScene();
    applyCamera();
    updateFrustum();
    O.setLabels(labelsOn);
  }

  let builtSig = '';

  O.refresh = function () {
    if (!scene) return;
    const sig = sceneSignature();
    if (sig !== builtSig) {
      builtSig = sig;
      rebuildScene();
      return;
    }
    // board texture follows task counts
    if (boardMesh && boardMesh.material.map) {
      boardMesh.material.map.dispose();
      boardMesh.material.map = drawBoardTexture();
      boardMesh.material.needsUpdate = true;
    }
    O.refreshStatus();
  };
  function bubbleSprite(text) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 140;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 512, 140);
    ctx.fillStyle = 'rgba(18,105,90,0.94)';
    roundRect(ctx, 10, 8, 492, 92, 24); ctx.fill();
    ctx.beginPath(); ctx.moveTo(236, 99); ctx.lineTo(276, 99); ctx.lineTo(256, 130); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 52px ' + AR_FONT;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(text || 'يشتغل…'), 256, 55);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: ctex(c), transparent: true, depthWrite: false }));
    sp.scale.set(3.6, 1.0, 1);
    return sp;
  }
  O.setWorking = function (pid, on, label) {
    if (!scene) return;
    const g = personGroups.find((x) => x.userData.personId === pid);
    const cur = workMarks[pid];
    if (!on) {
      if (cur) {
        if (cur.ring) { scene.remove(cur.ring); cur.ring.geometry.dispose(); cur.ring.material.dispose(); }
        if (cur.bub) { scene.remove(cur.bub); if (cur.bub.material.map) cur.bub.material.map.dispose(); cur.bub.material.dispose(); }
        delete workMarks[pid];
        for (let k = fxItems.length - 1; k >= 0; k--) if (fxItems[k].pid === pid) fxItems.splice(k, 1);
      }
      return;
    }
    if (!g) return;
    if (cur && cur.bub) { scene.remove(cur.bub); if (cur.bub.material.map) cur.bub.material.map.dispose(); cur.bub.material.dispose(); }
    const bub = bubbleSprite(label || 'يشتغل…');
    bub.position.set(g.position.x, 2.75, g.position.z);
    scene.add(bub);
    if (!cur) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.9, 36), new THREE.MeshBasicMaterial({ color: 0x2fd0a6, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(g.position.x, 0.035, g.position.z);
      scene.add(ring);
      workMarks[pid] = { ring: ring, bub: bub };
      fxItems.push({ kind: 'pulse', pid: pid, ring: ring, bub: bub, baseY: 2.75, t: 0 });
    } else {
      workMarks[pid].bub = bub;
      fxItems.push({ kind: 'pulse', pid: pid, ring: workMarks[pid].ring, bub: bub, baseY: 2.75, t: 0 });
    }
  };
  O.clearWorking = function () {
    Object.keys(workMarks).forEach((pid) => O.setWorking(pid, false));
  };
  O.handoff = function (fromPid, toPid, cb) {
    if (!scene) return;
    const a = personGroups.find((x) => x.userData.personId === fromPid);
    const b = personGroups.find((x) => x.userData.personId === toPid);
    if (!a || !b) { if (cb) cb(); return; }
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.36), new THREE.MeshBasicMaterial({ color: 0xfffdf3, side: THREE.DoubleSide }));
    paper.position.set(a.position.x, 1.45, a.position.z);
    scene.add(paper);
    fxItems.push({ kind: 'fly', mesh: paper, from: a.position.clone(), to: b.position.clone(), t: 0, dur: 1.1, cb: cb });
  };
  O.refreshStatus = function () {
    if (!scene) return;
    (App.state.people || []).forEach((p) => {
      const el = tagEls.get(p.id);
      if (!el) return;
      const sub = (App.personLine ? App.personLine(p.id) : '') || '';
      const s = el.querySelector('span');
      if (s && s.textContent !== sub) {
        s.textContent = sub;
        el._w = el.offsetWidth || el._w;
        el._h = el.offsetHeight || el._h;
      }
    });
    updateTags();
  };
  O.isReady = () => !!renderer;
  O.screenPos = function (pid) {
    const g = personGroups.find((x) => x.userData.personId === pid);
    if (!g || !camera) return null;
    const v = new THREE.Vector3();
    g.getWorldPosition(v);
    v.y += 0.85;
    v.project(camera);
    const rect = canvas.getBoundingClientRect();
    return { x: rect.left + (v.x * 0.5 + 0.5) * rect.width, y: rect.top + (-v.y * 0.5 + 0.5) * rect.height };
  };
  O.deskCount = () => DESK_SLOTS.length;
})();
