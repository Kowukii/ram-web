/* 声共振 · 整机 GLB 懒加载、实机配色与上盖开合动画 (无额外依赖) */
(function () {
  'use strict';
  var THREE = window.THREE;
  var canvas = document.getElementById('deviceStage');
  var statusEl = document.getElementById('deviceStatus');
  if (!THREE || !canvas) return;

  var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(34, 1, 0.1, 200);

  /* 摄影棚柔和环境反射 */
  (function () {
    var c = document.createElement('canvas');
    c.width = 512; c.height = 256;
    var x = c.getContext('2d');
    var g = x.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.42, '#c8d6e4'); g.addColorStop(1, '#2a3544');
    x.fillStyle = g; x.fillRect(0, 0, 512, 256);
    var rg = x.createRadialGradient(130, 55, 0, 130, 55, 140);
    rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = rg; x.fillRect(0, 0, 512, 256);
    var tex = new THREE.CanvasTexture(c);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    var pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromEquirectangular(tex).texture;
    pm.dispose(); tex.dispose();
  })();

  var key = new THREE.DirectionalLight(0xffffff, 2.1);
  key.position.set(5, 8, 6);
  scene.add(key);
  var fill = new THREE.DirectionalLight(0xdcecff, 1.0);
  fill.position.set(-6, 3, -5);
  scene.add(fill);
  scene.add(new THREE.AmbientLight(0xffffff, 0.65));

  /* 按实机照片还原的配色：白色哑光机壳 / 不锈钢夹持架 / 透明上罩 / 红色旋钮 */
  var palette = {
    '0.604,0.604,0.604,1.000': [0xe6eaf0, 0.04, 0.46],   // 机壳主体：珍珠白
    '0.305,0.283,0.262,1.000': [0xb9c3ce, 0.90, 0.24],   // 内部夹持架 / 压盘：不锈钢
    '0.140,0.056,0.012,1.000': [0x20242b, 0.10, 0.78],   // 四只隔振脚：深黑橡胶
    '0.059,0.064,0.047,1.000': [0x1b2026, 0.30, 0.72],   // 散热孔 / 深色件
    '0.405,0.406,0.387,1.000': [0x7c848c, 0.65, 0.35],   // 中灰接口
    '0.361,0.429,0.521,1.000': [0x4b596a, 0.60, 0.36],   // 蓝灰接口
    '0.001,0.001,1.000,1.000': [0x3a63c8, 0.35, 0.38],   // 蓝色接头 / 按钮
    '1.000,1.000,0.000,1.000': [0xe0b540, 0.55, 0.32],   // 黄铜接头
    '1.000,0.000,0.000,1.000': [0xd9292b, 0.25, 0.36],   // 红色旋钮 / 电源开关
    '0.000,1.000,0.000,1.000': [0x38ad6b, 0.30, 0.38],   // 绿色指示件
    '1.000,1.000,0.888,1.000': [0xeee7d2, 0.20, 0.45],   // 米白件
    '1.000,1.000,1.000,1.000': [0xf6f8fa, 0.05, 0.38]    // 白色件
  };

  /* 上盖组件：弧形罩壳 + 密封条 + 内框 + 提手（外壳精简版 GLB 的新索引） */
  var LID = new Set([200, 201, 203, 204, 207, 223, 305]);
  var SCREEN_MESH = 184;

  var pivot = new THREE.Group();
  scene.add(pivot);
  var loaded = false, active = false;
  var state = {
    rotY: -0.95, rotYTarget: -0.95,
    rotX: 0.18, rotXTarget: 0.18,
    lidAngle: 0, lidTarget: 0, lidT: 0, lidOpen: false, autoPlayed: false,
    lidMax: 108,
    drag: false, lx: 0, ly: 0
  };
  var lidPivot = null;

  function resize() {
    var w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w < 640 ? 40 : 34;
    camera.position.set(0, 2.2, w < 640 ? 8.6 : 6.8);
    camera.lookAt(0, 1.28, 0);
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  /* 仿实机触摸屏 UI */
  function makeScreenTexture() {
    var c = document.createElement('canvas');
    c.width = 512; c.height = 420;
    var x = c.getContext('2d');
    x.fillStyle = '#f6f8fb'; x.fillRect(0, 0, 512, 420);
    x.fillStyle = '#e8383c';
    x.beginPath(); x.arc(44, 34, 9, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#1e2733'; x.font = 'bold 19px sans-serif'; x.textAlign = 'left';
    x.fillText('正弦声共振', 64, 41);
    x.fillStyle = '#6d7785'; x.font = '13px sans-serif'; x.textAlign = 'right';
    x.fillText('声共振混合一体机', 486, 40);
    x.fillStyle = '#c8d0dc'; x.fillRect(22, 58, 468, 1);

    function btn(bx, by, bw, bh, col, title, sub) {
      x.fillStyle = col;
      var r = 9;
      x.beginPath();
      x.moveTo(bx + r, by); x.lineTo(bx + bw - r, by); x.quadraticCurveTo(bx + bw, by, bx + bw, by + r);
      x.lineTo(bx + bw, by + bh - r); x.quadraticCurveTo(bx + bw, by + bh, bx + bw - r, by + bh);
      x.lineTo(bx + r, by + bh); x.quadraticCurveTo(bx, by + bh, bx, by + bh - r);
      x.lineTo(bx, by + r); x.quadraticCurveTo(bx, by, bx + r, by); x.closePath(); x.fill();
      x.fillStyle = '#ffffff'; x.textAlign = 'center';
      x.font = 'bold 21px sans-serif'; x.fillText(title, bx + bw / 2, by + bh / 2 - 2);
      if (sub) { x.font = '11px sans-serif'; x.fillStyle = 'rgba(255,255,255,.78)'; x.fillText(sub, bx + bw / 2, by + bh / 2 + 20); }
    }
    btn(22, 78, 148, 118, '#4357c8', '粉碎', 'CRUSH');
    btn(182, 78, 148, 118, '#1fa69c', '混合', 'MIX');
    btn(342, 78, 148, 118, '#546475', '设置', 'SETUP');
    var row2 = ['#e8763a', '#8b6a4f', '#7455c9', '#2fa8dc', '#3bb37a'];
    var labels = ['预设一', '预设二', '预设三', '预设四', '预设五'];
    for (var i = 0; i < 5; i++) {
      btn(22 + i * 96, 216, 86, 104, row2[i], labels[i], '');
    }
    x.fillStyle = '#e8383c'; x.textAlign = 'center';
    x.font = 'bold 30px sans-serif'; x.fillText('⌁', 256, 390);
    var tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  /* 正面红色波形 LOGO + 品牌字样 */
  function makeLogoTexture() {
    var c = document.createElement('canvas');
    c.width = 320; c.height = 120;
    var x = c.getContext('2d');
    x.fillStyle = '#e8383c';
    x.beginPath(); x.arc(105, 40, 22, Math.PI, 0); x.fill();
    x.beginPath(); x.arc(215, 40, 22, Math.PI, 0); x.fill();
    x.strokeStyle = '#e8383c'; x.lineWidth = 4;
    x.beginPath();
    for (var i = 0; i <= 140; i++) {
      var px = 90 + i, py = 62 - Math.sin(i * 0.22) * 12;
      if (i === 0) x.moveTo(px, py); else x.lineTo(px, py);
    }
    x.stroke();
    x.fillStyle = '#1a1f28'; x.font = 'bold 34px sans-serif'; x.textAlign = 'center';
    x.fillText('正弦声共振', 160, 110);
    var tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  /* 沿面板斜面生成 UV，使 UI 精确贴合内凹屏幕 */
  function applyScreenUV(geo) {
    var pos = geo.attributes.position;
    var dx = 0.543, dz = 0.840;
    var tMin = Infinity, tMax = -Infinity, yMin = Infinity, yMax = -Infinity;
    for (var i = 0; i < pos.count; i++) {
      var t = pos.getX(i) * dx + pos.getZ(i) * dz;
      var y = pos.getY(i);
      tMin = Math.min(tMin, t); tMax = Math.max(tMax, t);
      yMin = Math.min(yMin, y); yMax = Math.max(yMax, y);
    }
    var uv = new Float32Array(pos.count * 2);
    for (var j = 0; j < pos.count; j++) {
      var tj = pos.getX(j) * dx + pos.getZ(j) * dz;
      uv[j * 2] = (pos.getY(j) - yMin) / (yMax - yMin);
      uv[j * 2 + 1] = 1 - (tj - tMin) / (tMax - tMin);
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  }

  function parseGLB(buf) {
    var dv = new DataView(buf);
    if (dv.getUint32(0, true) !== 0x46546C67) throw new Error('不是有效的 GLB 文件');
    var off = 12, json = null, bin = null;
    while (off < buf.byteLength) {
      var len = dv.getUint32(off, true), type = dv.getUint32(off + 4, true);
      off += 8;
      if (type === 0x4E4F534A) json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, off, len)));
      else if (type === 0x004E4942) bin = new Uint8Array(buf, off, len);
      off += len;
    }
    if (!json || !bin) throw new Error('GLB 缺少 JSON 或 BIN 数据块');
    return { json: json, bin: bin };
  }

  function partGeometry(json, bin, pr) {
    var pa = json.accessors[pr.attributes.POSITION];
    var na = json.accessors[pr.attributes.NORMAL];
    var ia = json.accessors[pr.indices];
    var pb = json.bufferViews[pa.bufferView], nb = json.bufferViews[na.bufferView], ib = json.bufferViews[ia.bufferView];
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(bin.buffer, bin.byteOffset + (pb.byteOffset || 0) + (pa.byteOffset || 0), pa.count * 3), 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(bin.buffer, bin.byteOffset + (nb.byteOffset || 0) + (na.byteOffset || 0), na.count * 3), 3));
    geo.setIndex(new THREE.BufferAttribute(new Uint32Array(bin.buffer, bin.byteOffset + (ib.byteOffset || 0) + (ia.byteOffset || 0), ia.count), 1));
    return geo;
  }

  function materialFor(key, isLid) {
    if (isLid) {
      // 透明防护罩：白框 + 半透明乳白亚克力窗
      if (key === '0.604,0.604,0.604,1.000' || key === '1.000,1.000,1.000,1.000') {
        return new THREE.MeshPhysicalMaterial({
          color: 0xeaf3fa, metalness: 0.02, roughness: 0.06,
          transparent: true, opacity: 0.32, side: THREE.DoubleSide,
          clearcoat: 1, clearcoatRoughness: 0.05, depthWrite: false
        });
      }
      return new THREE.MeshStandardMaterial({ color: 0xe6ebf1, metalness: 0.08, roughness: 0.38, side: THREE.DoubleSide });
    }
    var p = palette[key] || [0xf1f3f6, 0.05, 0.42];
    return new THREE.MeshStandardMaterial({ color: p[0], metalness: p[1], roughness: p[2] });
  }

  function build(buf) {
    var parsed = parseGLB(buf);
    var json = parsed.json, bin = parsed.bin;
    var holder = new THREE.Group();
    holder.rotation.x = Math.PI / 2; // 原模型 Z-up、隔振脚朝 +Z，校正为脚朝下
    var body = new THREE.Group();
    holder.add(body);

    // 上盖铰链：位于罩体后顶缘（沿左右方向水平轴），与 X-15 实机后翻姿态一致
    // 原模型 Z-up：罩体后缘 X≈-65、顶缘 Z≈-356，绕局部 Y 轴（世界左右轴）向上翻起
    lidPivot = new THREE.Group();
    lidPivot.position.set(-65, 0, -356);
    holder.add(lidPivot);
    var lidContent = new THREE.Group();
    lidContent.position.set(65, 0, 356);
    lidPivot.add(lidContent);

    for (var i = 0; i < json.meshes.length; i++) {
      var pr = json.meshes[i].primitives[0];
      var fac = (json.materials[pr.material] && json.materials[pr.material].pbrMetallicRoughness &&
        json.materials[pr.material].pbrMetallicRoughness.baseColorFactor) || [1, 1, 1, 1];
      var key = fac.map(function (v) { return v.toFixed(3); }).join(',');
      var geo = partGeometry(json, bin, pr);
      var m;
      if (LID.has(i)) {
        m = new THREE.Mesh(geo, materialFor(key, true));
        lidContent.add(m);
      } else if (i === SCREEN_MESH) {
        applyScreenUV(geo);
        m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
          map: makeScreenTexture(), metalness: 0.05, roughness: 0.25, emissive: 0x1a2634, emissiveIntensity: 0.12
        }));
        body.add(m);
      } else {
        m = new THREE.Mesh(geo, materialFor(key, false));
        body.add(m);
      }
    }
    var logo = new THREE.Mesh(new THREE.PlaneGeometry(82, 32),
      new THREE.MeshStandardMaterial({ map: makeLogoTexture(), transparent: true, roughness: 0.5, metalness: 0, depthWrite: false }));
    logo.position.set(282, 0, 78);
    logo.rotation.set(0, 2.145, Math.PI / 2);
    body.add(logo);

    pivot.add(holder);

    var box = new THREE.Box3().setFromObject(pivot);
    var size = box.getSize(new THREE.Vector3());
    var scale = 2.55 / size.y;
    holder.scale.setScalar(scale);
    // 按缩放后的包围盒归位（底部贴地、水平居中）
    var box2 = new THREE.Box3().setFromObject(pivot);
    var c2 = box2.getCenter(new THREE.Vector3());
    holder.position.x -= c2.x;
    holder.position.z -= c2.z;
    holder.position.y -= box2.min.y;

    // 地面柔光
    var cv = document.createElement('canvas');
    cv.width = cv.height = 256;
    var x = cv.getContext('2d');
    var rg = x.createRadialGradient(128, 128, 8, 128, 128, 128);
    rg.addColorStop(0, 'rgba(120,220,255,0.34)');
    rg.addColorStop(0.5, 'rgba(56,160,220,0.10)');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = rg; x.fillRect(0, 0, 256, 256);
    var halo = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 5.5),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = -0.02;
    pivot.add(halo);

    loaded = true;
    active = true;
    if (statusEl) statusEl.classList.add('done');
    canvas.classList.add('ready');
    // 首次进入视口后自动演示一次开盖
    setTimeout(function () {
      if (!state.autoPlayed) { state.autoPlayed = true; setLid(true); }
    }, 1100);
    loop();
  }

  function load() {
    if (loaded) { active = true; return; }
    if (statusEl) statusEl.textContent = '正在载入整机模型…';
    fetch('./assets/zong.glb').then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.arrayBuffer();
    }).then(build).catch(function (e) {
      if (statusEl) statusEl.textContent = '模型载入失败：' + e.message;
      console.error('[device]', e);
    });
  }

  function setLid(open) {
    state.lidOpen = open;
    state.lidTarget = open ? state.lidMax : 0;
    var btn = document.getElementById('lidToggle');
    if (btn) { btn.textContent = open ? '合上防护罩' : '打开防护罩'; btn.classList.toggle('on', open); }
  }

  canvas.addEventListener('pointerdown', function (e) {
    state.drag = true; state.lx = e.clientX; state.ly = e.clientY;
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add('grabbing');
  });
  canvas.addEventListener('pointermove', function (e) {
    if (!state.drag) return;
    state.rotYTarget += (e.clientX - state.lx) * 0.008;
    state.rotXTarget = Math.max(-0.3, Math.min(0.75, state.rotXTarget + (e.clientY - state.ly) * 0.005));
    state.lx = e.clientX; state.ly = e.clientY;
  });
  function endDrag() { state.drag = false; canvas.classList.remove('grabbing'); }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  var views = {
    iso:   { x: 0.18, y: -0.95 },
    front: { x: 0.12, y: -Math.PI / 2 },
    side:  { x: 0.12, y: 0 },
    back:  { x: 0.12, y: Math.PI / 2 }
  };
  window.DeviceViewer = {
    load: load,
    view: function (name) {
      if (!views[name]) return;
      state.rotXTarget = views[name].x;
      state.rotYTarget = views[name].y;
    },
    toggleLid: function () { setLid(!state.lidOpen); },
    setActive: function (on) { active = on && loaded; if (active) loop(); }
  };

  var clock = new THREE.Clock(), running = false;
  function loop() {
    if (!active || running) return;
    running = true;
    (function frame() {
      if (!active) { running = false; return; }
      requestAnimationFrame(frame);
      var dt = Math.min(clock.getDelta(), 0.5);
      if (!state.drag) state.rotYTarget += dt * 0.12;
      var k = 1 - Math.pow(0.001, dt);
      state.rotY += (state.rotYTarget - state.rotY) * k;
      state.rotX += (state.rotXTarget - state.rotX) * k;
      state.lidT = Math.max(0, Math.min(1, state.lidT + (state.lidOpen ? 1 : -1) * dt / 1.15));
      var lt = state.lidT;
      var ease = lt < 0.5 ? 4 * lt * lt * lt : 1 - Math.pow(-2 * lt + 2, 3) / 2;
      state.lidAngle = ease * state.lidMax;
      pivot.rotation.set(state.rotX, state.rotY, 0);
      if (lidPivot) lidPivot.rotation.y = state.lidAngle * Math.PI / 180;
      // 开盖后镜头轻微上抬后移，保证掀起的防护罩完整入画
      var baseZ = canvas.clientWidth < 640 ? 8.6 : 6.8;
      camera.position.set(0, 2.2 + lt * 0.62, baseZ + lt * 0.9);
      camera.lookAt(0, 1.28 + lt * 0.52, 0);
      renderer.render(scene, camera);
    })();
  }
})();
