/* 正弦声共振 · 页面交互 */
(function () {
  'use strict';
  var progress = document.getElementById('progress');
  var nav = document.getElementById('nav');
  var paper = document.getElementById('spec');
  var footer = document.getElementById('contact');
  var scene = window.AcousticResonanceScene;

  function onScroll() {
    var y = window.scrollY;
    var h = document.documentElement.scrollHeight - window.innerHeight;
    progress.style.width = (h > 0 ? (y / h) * 100 : 0) + '%';
    nav.classList.toggle('scrolled', y > 40);
    var pr = paper.getBoundingClientRect();
    nav.classList.toggle('light', pr.top < 72 && pr.bottom > 72);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* 章节切换 3D 场景预设 */
  if (scene && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting && e.intersectionRatio > 0.45) {
          scene.setScene(e.target.getAttribute('data-scene'));
        }
      });
    }, { threshold: [0.45, 0.65] });
    document.querySelectorAll('[data-scene]').forEach(function (s) { io.observe(s); });
  }

  /* 渐显 */
  if ('IntersectionObserver' in window) {
    var ro = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('in'); ro.unobserve(e.target); }
      });
    }, { threshold: 0.15 });
    document.querySelectorAll('.reveal').forEach(function (el) { ro.observe(el); });
  } else {
    document.querySelectorAll('.reveal').forEach(function (el) { el.classList.add('in'); });
  }

  /* 谐振控制台 */
  var freqRange = document.getElementById('freqRange');
  var intRange = document.getElementById('intRange');
  var freqVal = document.getElementById('freqVal');
  var intVal = document.getElementById('intVal');
  var respVal = document.getElementById('respVal');
  var wave = document.getElementById('wave');
  var ctx = wave.getContext('2d');
  var F0 = 60; // 声共振系统典型工作谐振频率（约 60 Hz）
  var freq = 58, intensity = 0.6;
  var phase = 0;

  function fillRange(el) {
    var min = +el.min, max = +el.max;
    el.style.setProperty('--fill', (((+el.value - min) / (max - min)) * 100) + '%');
  }
  function update() {
    freq = +freqRange.value;
    intensity = +intRange.value / 100;
    freqVal.textContent = freq.toFixed(1);
    intVal.textContent = Math.round(intensity * 100);
    // 洛伦兹响应曲线：接近固有频率时幅值上升
    var q = (freq - F0) / 4.5;
    var response = intensity / (1 + q * q);
    respVal.textContent = Math.round(response * 100) + '%';
    respVal.style.color = response > 0.55 ? '#6ee7f5' : '#eef3fa';
    fillRange(freqRange);
    fillRange(intRange);
    if (scene) scene.setParams(freq, intensity);
  }
  freqRange.addEventListener('input', update);
  intRange.addEventListener('input', update);
  update();

  function resizeWave() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    wave.width = wave.clientWidth * dpr;
    wave.height = wave.clientHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resizeWave);
  resizeWave();

  function drawWave() {
    var w = wave.clientWidth, h = wave.clientHeight;
    var mid = h / 2;
    ctx.clearRect(0, 0, w, h);

    // 网格
    ctx.strokeStyle = 'rgba(140, 185, 225, 0.08)';
    ctx.lineWidth = 1;
    for (var gx = 0; gx <= w; gx += 40) {
      ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke();
    }
    for (var gy = 0; gy <= h; gy += 30) {
      ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(140, 185, 225, 0.22)';
    ctx.beginPath(); ctx.moveTo(0, mid); ctx.lineTo(w, mid); ctx.stroke();

    // 谐振响应幅值决定波形包络
    var q = (freq - F0) / 4.5;
    var response = intensity / (1 + q * q);
    var amp = response * (h * 0.4);
    var cycles = freq / 10;

    // 包络虚线
    ctx.save();
    ctx.setLineDash([4, 5]);
    ctx.strokeStyle = 'rgba(110, 231, 245, 0.22)';
    [-amp, amp].forEach(function (a) {
      ctx.beginPath(); ctx.moveTo(0, mid + a); ctx.lineTo(w, mid + a); ctx.stroke();
    });
    ctx.restore();

    // 主波形：基波 + 轻微三次谐波，呈现谐振质感
    var grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, 'rgba(56, 189, 248, 0.35)');
    grad.addColorStop(0.5, '#6ee7f5');
    grad.addColorStop(1, 'rgba(56, 189, 248, 0.35)');
    ctx.beginPath();
    for (var x = 0; x <= w; x += 2) {
      var u = x / w;
      var theta = u * cycles * Math.PI * 2 - phase;
      var env = Math.sin(u * Math.PI);
      var y = mid - (Math.sin(theta) * 0.88 + Math.sin(theta * 3) * 0.12) * amp * env;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = grad;
    ctx.lineWidth = 2;
    ctx.shadowBlur = 14;
    ctx.shadowColor = 'rgba(110, 231, 245, 0.55)';
    ctx.stroke();
    ctx.shadowBlur = 0;

    phase += 0.035 + (freq / 60) * 0.075;
    requestAnimationFrame(drawWave);
  }
  drawWave();

  /* 整机模型：进入视口才懒加载 14MB GLB */
  var device = window.DeviceViewer;
  var deviceSection = document.getElementById('device');
  if (device && deviceSection && 'IntersectionObserver' in window) {
    var dio = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) device.load();
        device.setActive(e.isIntersecting);
      });
    }, { threshold: 0.05 });
    dio.observe(deviceSection);
    var viewButtons = document.getElementById('deviceViews');
    viewButtons.addEventListener('click', function (e) {
      if (e.target.closest('#lidToggle')) { device.toggleLid(); return; }
      var btn = e.target.closest('button[data-view]');
      if (!btn) return;
      viewButtons.querySelectorAll('button[data-view]').forEach(function (b) { b.classList.remove('on'); });
      btn.classList.add('on');
      device.view(btn.getAttribute('data-view'));
    });
  }
})();
