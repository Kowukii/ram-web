/* 正弦声共振 · 音圈电机（VCM）直驱谐振混合平台展示场景 (Three.js r160, 无构建依赖) */
(function () {
  'use strict';
  var THREE = window.THREE;
  var canvas = document.getElementById('stage');
  if (!THREE || !canvas) return;

  var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  camera.position.set(0, 2.55, 8.6);
  camera.lookAt(0, 0.6, 0);

  /* 摄影棚柔光环境贴图：无需外部 HDR 资源即可获得金属反射 */
  function makeEnvMap() {
    var c = document.createElement('canvas');
    c.width = 512; c.height = 256;
    var ctx = c.getContext('2d');
    var g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#33435c');
    g.addColorStop(0.48, '#101724');
    g.addColorStop(1, '#04060a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 256);

    function softbox(x, y, rx, ry, color) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1, ry / rx);
      var rg = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
      rg.addColorStop(0, color);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    softbox(120, 58, 130, 52, 'rgba(255,255,255,0.95)');
    softbox(380, 78, 110, 46, 'rgba(125,225,255,0.75)');
    softbox(260, 175, 150, 36, 'rgba(255,190,135,0.32)');

    var tex = new THREE.CanvasTexture(c);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    var pmrem = new THREE.PMREMGenerator(renderer);
    var env = pmrem.fromEquirectangular(tex).texture;
    pmrem.dispose();
    tex.dispose();
    return env;
  }
  scene.environment = makeEnvMap();

  /* 灯光 */
  var key = new THREE.DirectionalLight(0xffffff, 2.3);
  key.position.set(4, 7, 5);
  scene.add(key);
  var rim = new THREE.DirectionalLight(0x6ee7ff, 1.5);
  rim.position.set(-5, 3, -4);
  scene.add(rim);
  var warm = new THREE.PointLight(0xffb877, 6, 14);
  warm.position.set(3, 1.2, -3);
  scene.add(warm);
  scene.add(new THREE.AmbientLight(0x9fb8d8, 0.35));

  /* 材质 */
  var matDark = new THREE.MeshStandardMaterial({ color: 0x1a202b, metalness: 0.86, roughness: 0.38 });
  var matBody = new THREE.MeshStandardMaterial({ color: 0x394456, metalness: 0.9, roughness: 0.28 });
  var matSteel = new THREE.MeshStandardMaterial({ color: 0xb9c5d6, metalness: 0.96, roughness: 0.2 });
  var matChrome = new THREE.MeshStandardMaterial({ color: 0xe6eef8, metalness: 1, roughness: 0.12 });
  var matCopper = new THREE.MeshStandardMaterial({ color: 0xd08b58, metalness: 0.95, roughness: 0.26 });
  var matRubber = new THREE.MeshStandardMaterial({ color: 0x0d1118, metalness: 0.1, roughness: 0.85 });
  var matGlow = new THREE.MeshStandardMaterial({ color: 0x7eeeff, emissive: 0x38d8f0, emissiveIntensity: 1.6, metalness: 0.2, roughness: 0.3 });

  function mesh(geo, mat, parent, x, y, z) {
    var m = new THREE.Mesh(geo, mat);
    if (x !== undefined) m.position.set(x, y || 0, z || 0);
    (parent || scene).add(m);
    return m;
  }

  function ringShape(outer, inner) {
    var s = new THREE.Shape();
    s.absarc(0, 0, outer, 0, Math.PI * 2, false);
    var h = new THREE.Path();
    h.absarc(0, 0, inner, 0, Math.PI * 2, true);
    s.holes.push(h);
    return s;
  }
  function flatRing(outer, inner, depth, bevel) {
    var g = new THREE.ExtrudeGeometry(ringShape(outer, inner), {
      depth: depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel,
      bevelSegments: 3, curveSegments: 88
    });
    g.rotateX(-Math.PI / 2);
    return g;
  }

  var root = new THREE.Group();
  scene.add(root);
  var pivot = new THREE.Group();
  root.add(pivot);

  /* 01 底座与减震支脚 */
  var baseGroup = new THREE.Group();
  pivot.add(baseGroup);
  mesh(new THREE.CylinderGeometry(2.02, 2.12, 0.3, 96), matDark, baseGroup, 0, 0.02, 0);
  mesh(flatRing(2.04, 1.86, 0.06, 0.015), matBody, baseGroup, 0, 0.19, 0);
  mesh(new THREE.TorusGeometry(2.02, 0.022, 14, 96), matSteel, baseGroup, 0, 0.17, 0).rotation.x = Math.PI / 2;
  mesh(flatRing(1.72, 1.66, 0.025, 0.008), matSteel, baseGroup, 0, 0.25, 0);

  // 侧面散热鳍片
  for (var i = 0; i < 48; i++) {
    var a = (i / 48) * Math.PI * 2;
    var fin = mesh(new THREE.BoxGeometry(0.025, 0.17, 0.09), matBody, baseGroup,
      Math.sin(a) * 2.09, 0.01, Math.cos(a) * 2.09);
    fin.rotation.y = a;
  }
  // 四只隔振脚
  for (var f = 0; f < 4; f++) {
    var fa = (f / 4) * Math.PI * 2 + Math.PI / 4;
    var fx = Math.sin(fa) * 1.62, fz = Math.cos(fa) * 1.62;
    mesh(new THREE.CylinderGeometry(0.2, 0.23, 0.16, 28), matRubber, baseGroup, fx, -0.2, fz);
    mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.028, 28), matChrome, baseGroup, fx, -0.12, fz);
  }
  // 前面板铭牌与状态灯
  var badge = mesh(new THREE.BoxGeometry(0.62, 0.075, 0.03), matSteel, baseGroup, 0, 0.02, 2.11);
  badge.rotation.x = -0.12;
  mesh(new THREE.SphereGeometry(0.022, 16, 16), matGlow, baseGroup, 0.25, 0.03, 2.135);

  /* 02 VCM 音圈电机：环形磁轭 + 铜绕组 */
  var motorGroup = new THREE.Group();
  motorGroup.position.y = 0.26;
  pivot.add(motorGroup);
  mesh(flatRing(1.56, 1.14, 0.46, 0.028), matBody, motorGroup, 0, 0, 0);
  mesh(new THREE.TorusGeometry(1.55, 0.03, 14, 96), matChrome, motorGroup, 0, 0.48, 0).rotation.x = Math.PI / 2;
  mesh(new THREE.TorusGeometry(1.14, 0.022, 14, 96), matSteel, motorGroup, 0, 0.48, 0).rotation.x = Math.PI / 2;
  mesh(new THREE.CylinderGeometry(1.06, 1.06, 0.44, 72, 1, true), matDark, motorGroup, 0, 0.24, 0);
  // 铜色绕组
  for (var w = 0; w < 11; w++) {
    var coil = mesh(new THREE.TorusGeometry(1.0, 0.021, 10, 88), matCopper, motorGroup, 0, 0.06 + w * 0.035, 0);
    coil.rotation.x = Math.PI / 2;
  }
  // 磁轭紧固螺栓
  for (var b = 0; b < 8; b++) {
    var ba = (b / 8) * Math.PI * 2;
    mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.035, 6), matChrome, motorGroup,
      Math.sin(ba) * 1.35, 0.49, Math.cos(ba) * 1.35);
  }

  /* 03 谐振台面（振动 + 分解升降） */
  var stageGroup = new THREE.Group();
  stageGroup.position.y = 0.86;
  pivot.add(stageGroup);
  mesh(new THREE.CylinderGeometry(1.42, 1.46, 0.12, 96), matSteel, stageGroup, 0, 0, 0);
  mesh(flatRing(1.43, 1.32, 0.012, 0.004), matChrome, stageGroup, 0, 0.062, 0);
  mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.13, 64), matDark, stageGroup, 0, 0.08, 0);
  mesh(new THREE.TorusGeometry(0.3, 0.016, 12, 64), matCopper, stageGroup, 0, 0.148, 0).rotation.x = Math.PI / 2;
  mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.035, 48), matChrome, stageGroup, 0, 0.155, 0);
  // 同心刻纹
  [0.62, 0.88, 1.16].forEach(function (r) {
    mesh(new THREE.TorusGeometry(r, 0.006, 8, 96), matDark, stageGroup, 0, 0.064, 0).rotation.x = Math.PI / 2;
  });
  // 中心动子轴，贯穿线圈，与谐振台面刚性连接
  mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.72, 48), matChrome, stageGroup, 0, -0.4, 0);
  // 谐振发光环
  var glowRing = mesh(new THREE.TorusGeometry(1.38, 0.016, 12, 96), matGlow, stageGroup, 0, -0.02, 0);
  glowRing.rotation.x = Math.PI / 2;

  /* 03b 透明玻璃混料罐（厚底直筒，造型对齐实拍图）+ 品牌标识贴 + 大量混合颗粒 */
  var cupGroup = new THREE.Group();
  stageGroup.add(cupGroup);
  var jarR = 0.52, jarH = 1.26, jarWall = 0.038, jarY = 0.175;
  var jarBaseInner = jarY + 0.078;               // 罐内底面高度
  var jarInnerR = jarR - jarWall;                // 罐内半径
  var jarTop = jarY + jarH;                      // 罐口高度
  var matGlass = new THREE.MeshPhysicalMaterial({
    color: 0xe8f4ff, metalness: 0.0, roughness: 0.04,
    transparent: true, opacity: 0.17, side: THREE.DoubleSide,
    clearcoat: 1, clearcoatRoughness: 0.03, depthWrite: false,
    envMapIntensity: 1.6
  });
  var matGlassEdge = new THREE.MeshPhysicalMaterial({
    color: 0xdff0ff, metalness: 0.0, roughness: 0.06,
    transparent: true, opacity: 0.42, side: THREE.DoubleSide,
    clearcoat: 1, clearcoatRoughness: 0.04, depthWrite: false,
    envMapIntensity: 1.9
  });
  // 车削轮廓：厚玻璃底 → 直筒外壁 → 平口唇缘 → 内壁 → 厚底内角
  (function () {
    var prof = [
      [0.0, jarY],
      [jarR - 0.055, jarY],
      [jarR - 0.014, jarY + 0.005],
      [jarR, jarY + 0.024],
      [jarR, jarTop - 0.014],
      [jarR - 0.004, jarTop],
      [jarInnerR + 0.004, jarTop],
      [jarInnerR, jarTop - 0.010],
      [jarInnerR, jarBaseInner + 0.016],
      [jarInnerR - 0.042, jarBaseInner],
      [0.0, jarBaseInner]
    ].map(function (p) { return new THREE.Vector2(p[0], p[1]); });
    var jarGeo = new THREE.LatheGeometry(prof, 96);
    mesh(jarGeo, matGlass, cupGroup, 0, 0, 0);
  })();
  // 罐口与罐底的高光加强（玻璃厚边反射）
  mesh(new THREE.TorusGeometry(jarR - jarWall / 2, 0.006, 10, 96), matGlassEdge, cupGroup, 0, jarTop, 0).rotation.x = Math.PI / 2;
  mesh(new THREE.TorusGeometry(jarR - 0.012, 0.007, 10, 96), matGlassEdge, cupGroup, 0, jarY + 0.018, 0).rotation.x = Math.PI / 2;

  // 罐身丝印：红色品牌图形 + 「正弦声共振」+ 拼音（与实拍罐体一致）
  function makeJarLabel() {
    var c = document.createElement('canvas');
    c.width = 1200; c.height = 480;
    var x = c.getContext('2d');
    var tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    function drawText() {
      x.fillStyle = '#0c0e12';
      x.textBaseline = 'alphabetic';
      x.font = '700 116px "Microsoft YaHei", "PingFang SC", "Noto Sans SC", sans-serif';
      x.fillText('正弦声共振', 578, 254);
      x.font = '700 30px Arial, "Helvetica Neue", sans-serif';
      var py = 'ZHENG XIAN SHENG GONG ZHEN', px = 584, pyY = 318;
      for (var i = 0; i < py.length; i++) { x.fillText(py[i], px, pyY); px += 17.4; }
      tex.needsUpdate = true;
    }
    var img = new Image();
    img.onload = function () {
      var h = 198, w = h * img.width / img.height;
      x.drawImage(img, 28, 141, w, h);
      drawText();
    };
    img.onerror = drawText;
    img.src = './assets/img/ram_long_logo.png';
    drawText();
    return tex;
  }
  (function () {
    var arc = 1.42, lh = 0.30;
    var labelGeo = new THREE.CylinderGeometry(jarR + 0.003, jarR + 0.003, lh, 48, 1, true, -arc / 2, arc);
    var labelMat = new THREE.MeshBasicMaterial({
      map: makeJarLabel(), transparent: true, opacity: 0.96,
      depthWrite: false, toneMapped: false, side: THREE.FrontSide
    });
    var label = new THREE.Mesh(labelGeo, labelMat);
    label.position.y = jarY + 0.70;
    label.renderOrder = 3;
    cupGroup.add(label);
  })();

  // 混合颗粒：两种颜色的陶瓷珠（白 / 蓝，模拟两组分物料），数量 64、半径 0.034
  var beadR = 0.034, beadCount = 64;
  var beadFloor = jarBaseInner + beadR, beadCeil = jarTop - beadR - 0.02;
  var beadMaxR = jarInnerR - beadR;
  var beadGeo = new THREE.SphereGeometry(beadR, 16, 12);
  var beadMats = [
    new THREE.MeshStandardMaterial({ color: 0xf5f7fa, metalness: 0.02, roughness: 0.4 }),
    new THREE.MeshStandardMaterial({ color: 0x4aa8e0, metalness: 0.08, roughness: 0.36 })
  ];
  // 初始按 x 排序后对半染色：罐底左白右蓝，起振后两色在罐内翻腾互混
  var layout = [];
  for (var i = 0; i < beadCount; i++) {
    var ang = i * 2.39996;
    var rad = Math.min(Math.sqrt(i + 0.4) * beadR * 1.84, beadMaxR);
    layout.push({ x: Math.cos(ang) * rad, z: Math.sin(ang) * rad, ang: ang });
  }
  layout.sort(function (p, q) { return p.x - q.x; });
  var beads = [];
  for (var k = 0; k < layout.length; k++) {
    var pt = layout[k];
    var m = mesh(beadGeo, beadMats[k < beadCount / 2 ? 0 : 1], cupGroup, pt.x, beadFloor, pt.z);
    m.rotation.set(pt.ang, k * 0.7, k * 0.3);
    beads.push({
      m: m, x: pt.x, y: beadFloor, z: pt.z, vx: 0, vy: 0, vz: 0,
      seed: k * 2.39996
    });
  }

  /* 04 弹性悬挂弹簧、精密导向与加速度传感支架 */
  var guideGroup = new THREE.Group();
  pivot.add(guideGroup);
  function springGeo(radius, height, turns) {
    var pts = [], n = turns * 20;
    for (var i = 0; i <= n; i++) {
      var t = i / n, a = t * turns * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * radius, t * height, Math.sin(a) * radius));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, 0.018, 6, false);
  }
  var springs = [];
  [[-1.24, -1.24], [1.24, -1.24], [-1.24, 1.24], [1.24, 1.24]].forEach(function (p) {
    mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.06, 24), matBody, guideGroup, p[0], 0.28, p[1]);
    var sp = mesh(springGeo(0.11, 0.52, 7), matChrome, guideGroup, p[0], 0.31, p[1]);
    mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.05, 24), matBody, guideGroup, p[0], 0.85, p[1]);
    springs.push(sp);
  });
  [-1.82, 1.82].forEach(function (gx) {
    mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.25, 24), matChrome, guideGroup, gx, 0.75, 0);
    mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.16, 24), matBody, guideGroup, gx, 0.24, 0);
    mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.12, 24), matBody, guideGroup, gx, 1.38, 0);
    var arm = mesh(new THREE.BoxGeometry(0.36, 0.06, 0.08), matBody, guideGroup, gx * 0.87, 1.28, 0);
    arm.rotation.z = gx > 0 ? -0.08 : 0.08;
    mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.09, 16), matGlow, guideGroup, gx * 0.71, 1.23, 0);
  });

  /* 05 地面谐振光晕 */
  function makeHaloTexture() {
    var c = document.createElement('canvas');
    c.width = c.height = 256;
    var ctx = c.getContext('2d');
    var g = ctx.createRadialGradient(128, 128, 10, 128, 128, 128);
    g.addColorStop(0, 'rgba(90,225,255,0.55)');
    g.addColorStop(0.45, 'rgba(56,170,230,0.18)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(c);
  }
  var halo = new THREE.Mesh(
    new THREE.PlaneGeometry(7, 7),
    new THREE.MeshBasicMaterial({ map: makeHaloTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.75 })
  );
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = -0.29;
  pivot.add(halo);

  /* 06 悬浮微尘 */
  var dustGeo = new THREE.BufferGeometry();
  var dustCount = 90, dustPos = new Float32Array(dustCount * 3);
  for (var d = 0; d < dustCount; d++) {
    var da = Math.random() * Math.PI * 2, dr = 2.5 + Math.random() * 3.4;
    dustPos[d * 3] = Math.cos(da) * dr;
    dustPos[d * 3 + 1] = (Math.random() - 0.35) * 4;
    dustPos[d * 3 + 2] = Math.sin(da) * dr;
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  var dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0x88d9f5, size: 0.025, transparent: true, opacity: 0.45, depthWrite: false }));
  scene.add(dust);

  /* 状态与场景预设 */
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var state = {
    scene: 'hero',
    rotY: -1.35, rotYTarget: 0.35,
    rotX: 0.5, rotXTarget: 0.28,
    offsetX: 1.2, offsetXTarget: 1.2,
    camZ: 8.6, camZTarget: 8.6,
    explode: 0, explodeTarget: 0,
    freq: 58, intensity: 0.6,
    dragX: 0, dragY: 0, dragging: false, lastX: 0, lastY: 0,
    intro: 0, visible: true
  };

  var presets = {
    hero:     { rotX: 0.28, offsetX: 1.2, camZ: 8.6, explode: 0.0 },
    overview: { rotX: 0.34, offsetX: -1.15, camZ: 8.1, explode: 0.5 },
    core:     { rotX: 0.16, offsetX: 1.35, camZ: 7.0, explode: 0.85 },
    lab:      { rotX: 0.24, offsetX: 2.0, camZ: 8.4, explode: 0.28 },
    spec:     { rotX: 0.3, offsetX: 0, camZ: 9.4, explode: 0.0 }
  };

  function setScene(name) {
    if (!presets[name] || state.scene === name) return;
    state.scene = name;
    var p = presets[name];
    state.rotXTarget = p.rotX;
    state.offsetXTarget = window.innerWidth < 900 ? 0 : p.offsetX;
    state.camZTarget = p.camZ;
    state.explodeTarget = p.explode;
  }

  function resize() {
    var w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w < 720 ? 42 : 34;
    camera.updateProjectionMatrix();
    if (w < 900) {
      state.offsetXTarget = 0;
      state.camZTarget = Math.max(state.camZTarget, 9.6);
    } else {
      state.offsetXTarget = presets[state.scene].offsetX;
      state.camZTarget = presets[state.scene].camZ;
    }
  }
  window.addEventListener('resize', resize);
  resize();

  /* 拖拽旋转 */
  canvas.addEventListener('pointerdown', function (e) {
    state.dragging = true;
    state.lastX = e.clientX; state.lastY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add('grabbing');
  });
  canvas.addEventListener('pointermove', function (e) {
    if (!state.dragging) return;
    state.dragY += (e.clientX - state.lastX) * 0.007;
    state.dragX = Math.max(-0.45, Math.min(0.75, state.dragX + (e.clientY - state.lastY) * 0.004));
    state.lastX = e.clientX; state.lastY = e.clientY;
  });
  function endDrag() { state.dragging = false; canvas.classList.remove('grabbing'); }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  var clock = new THREE.Clock();
  function lerp(a, b, t) { return a + (b - a) * t; }

  function animate() {
    requestAnimationFrame(animate);
    var dt = Math.min(clock.getDelta(), 0.05);
    var t = clock.elapsedTime;
    var k = 1 - Math.pow(0.001, dt); // 与帧率无关的阻尼

    state.intro = Math.min(1, state.intro + dt * 0.72);
    var introEase = 1 - Math.pow(1 - state.intro, 3);

    if (!state.dragging && !reduced) state.rotYTarget += dt * 0.14;
    state.rotY = lerp(state.rotY, state.rotYTarget + state.dragY, k * 0.45);
    state.rotX = lerp(state.rotX, state.rotXTarget + state.dragX, k);
    state.offsetX = lerp(state.offsetX, state.offsetXTarget, k);
    state.camZ = lerp(state.camZ, state.camZTarget, k);
    state.explode = lerp(state.explode, state.explodeTarget, k * 0.8);

    root.position.x = state.offsetX;
    root.scale.setScalar(0.76 + 0.24 * introEase);
    pivot.rotation.set(state.rotX + (1 - introEase) * 0.3, state.rotY - (1 - introEase) * 0.9, 0);
    pivot.position.y = (1 - introEase) * -0.55;
    camera.position.z = state.camZ;

    // 音圈电机驱动参振体垂直谐振：视觉频率压缩到可感知区间，保留高低频节奏差异
    var visualHz = 1.2 + Math.max(0, Math.min(1, (state.freq - 40) / 40)) * 7.5;
    var amp = state.intensity * (0.014 + (state.freq / 60) * 0.058);
    var wave = reduced ? 0 : Math.sin(t * visualHz * Math.PI * 2) * amp;
    stageGroup.position.y = 0.86 + state.explode * 0.55 + wave;
    motorGroup.position.y = 0.26 + state.explode * 0.16;
    springs.forEach(function (sp) { sp.scale.y = Math.max(0.6, 1 + wave * 0.9); });
    glowRing.material.emissiveIntensity = 1.3 + (wave / (amp || 1)) * 0.4 + state.intensity * 1.1;
    halo.material.opacity = 0.5 + state.intensity * 0.35 + (wave / (amp || 1)) * 0.08;

    // 罐内颗粒：接近 60 Hz 谐振点且强度足够时被底板持续甩起，在罐内沸腾翻滚；偏离则沉回罐底
    var q = (state.freq - 60) / 5.5;
    var drive = reduced ? 0 : Math.min(1, state.intensity * 1.15) / (1 + q * q);
    var power = drive * drive;                     // 谐振响应平方：偏离谐振时迅速衰减
    var kickBase = power * 0.95, kickPeak = power * 4.35;
    var minGap = beadR * 2;
    // 离开谐振后快速衰减：能量不再注入，颗粒沉降回罐底
    var settle = Math.pow(0.1, dt * (1 - Math.min(1, power * 6)));
    for (var bi = 0; bi < beads.length; bi++) {
      var b = beads[bi];
      b.vy -= 9.4 * dt;
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      // 振动底板：颗粒落回底板时按相位获得向上初速度，形成“沸腾床”
      if (b.y <= beadFloor) {
        b.y = beadFloor;
        var phase = t * (8.0 + state.freq * 0.22) + b.seed;
        var kick = kickBase + kickPeak * Math.pow(Math.abs(Math.sin(phase)), 1.6);
        if (b.vy < 0) b.vy = Math.max(-b.vy * 0.32, kick);
        // 底板扰动带来的横向游走
        var sway = drive * 1.35 * dt;
        b.vx += Math.sin(t * 9.1 + b.seed * 3.7) * sway;
        b.vz += Math.cos(t * 7.7 + b.seed * 2.9) * sway;
      }
      if (b.y > beadCeil) { b.y = beadCeil; b.vy = -Math.abs(b.vy) * 0.42; }
      var rr = Math.sqrt(b.x * b.x + b.z * b.z);
      if (rr > beadMaxR) {
        var nx = b.x / rr, nz = b.z / rr;
        b.x = nx * beadMaxR; b.z = nz * beadMaxR;
        var vn = b.vx * nx + b.vz * nz;
        if (vn > 0) { b.vx -= 1.55 * vn * nx; b.vz -= 1.55 * vn * nz; }
      }
      var damp = Math.pow(0.3, dt) * settle;
      b.vx *= damp; b.vz *= damp;
      b.vy *= Math.pow(0.72, dt) * settle;
    }
    // 颗粒间碰撞分离与动量交换
    for (var i1 = 0; i1 < beads.length; i1++) {
      var a = beads[i1];
      for (var i2 = i1 + 1; i2 < beads.length; i2++) {
        var c = beads[i2];
        var ddx = c.x - a.x, ddy = c.y - a.y, ddz = c.z - a.z;
        var d2 = ddx * ddx + ddy * ddy + ddz * ddz;
        if (d2 < minGap * minGap && d2 > 1e-8) {
          var dd = Math.sqrt(d2);
          var ux = ddx / dd, uy = ddy / dd, uz = ddz / dd;
          var push = (minGap - dd) * 0.42;
          a.x -= ux * push; a.y -= uy * push; a.z -= uz * push;
          c.x += ux * push; c.y += uy * push; c.z += uz * push;
          var rel = (c.vx - a.vx) * ux + (c.vy - a.vy) * uy + (c.vz - a.vz) * uz;
          if (rel < 0) {
            var imp = -rel * 0.52;
            a.vx -= ux * imp; a.vy -= uy * imp; a.vz -= uz * imp;
            c.vx += ux * imp; c.vy += uy * imp; c.vz += uz * imp;
          }
        }
      }
    }
    for (var bi2 = 0; bi2 < beads.length; bi2++) {
      var s = beads[bi2];
      s.y = Math.max(beadFloor, Math.min(beadCeil, s.y));
      var sr = Math.sqrt(s.x * s.x + s.z * s.z);
      if (sr > beadMaxR) { s.x *= beadMaxR / sr; s.z *= beadMaxR / sr; }
      s.m.position.set(s.x, s.y, s.z);
    }

    dust.rotation.y += dt * 0.02;
    scene.visible = true;
    renderer.render(scene, camera);
  }
  animate();

  window.AcousticResonanceScene = {
    setScene: setScene,
    setParams: function (freq, intensity) {
      state.freq = freq;
      state.intensity = intensity;
    }
  };
})();
