/*
 * Hero background: Lagrangian tracers advected through a slowly evolving
 * two-dimensional flow — a uniform stream carrying a population of
 * Lamb–Oseen vortices, plus a weak unsteady streamfunction perturbation.
 * Trails fade with time, so the canvas shows short pathlines.
 */
(function () {
  "use strict";
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Gentle reveal of home sections (content stays visible if this script is absent)
  document.documentElement.classList.add("reveal-ready");
  var reveals = document.querySelectorAll(".reveal");
  if (!("IntersectionObserver" in window) || reduceMotion) {
    reveals.forEach(function (el) {
      el.classList.add("is-visible");
    });
  } else {
    var ro = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting) {
            e.target.classList.add("is-visible");
            ro.unobserve(e.target);
          }
        });
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    reveals.forEach(function (el) {
      ro.observe(el);
    });
  }
})();

(function () {
  "use strict";

  var canvas = document.getElementById("flow-canvas");
  if (!canvas || !canvas.getContext) return;

  var ctx = canvas.getContext("2d");
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var TWO_PI = Math.PI * 2;
  var U0 = 0.24; // mean stream (domain-height units)
  var U_RMS = 0.13; // rms of the multi-scale fluctuation (turbulence intensity ~ U_RMS / U0)
  var N_MODES = 14; // Fourier modes of the background streamfunction
  var K_MIN = 2.2,
    K_MAX = 34; // wavenumber range (domain-height units)
  var PX_PER_UNIT = 3.6; // pixel displacement per frame per unit velocity
  var W = 0,
    H = 0,
    dpr = 1;
  var t = 0;
  var particles = [];
  var vortices = [];
  var modes = [];
  var color = "31, 79, 120";
  var alpha = 0.32;
  var running = false;
  var visible = true;
  var rafId = null;

  function readTheme() {
    var css = getComputedStyle(document.documentElement);
    var hex = (css.getPropertyValue("--global-theme-color") || "").trim();
    var a = parseFloat(css.getPropertyValue("--flow-alpha"));
    if (!isNaN(a)) alpha = a;
    var m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
    if (m) color = parseInt(m[1], 16) + ", " + parseInt(m[2], 16) + ", " + parseInt(m[3], 16);
  }

  function rand(a, b) {
    return a + Math.random() * (b - a);
  }

  function aspect() {
    return W / H;
  }

  // Random-phase Fourier modes with a Kolmogorov-like spectrum E(k) ~ k^(-5/3):
  // velocity amplitude per mode ~ k^(-1/3), turnover frequency ~ k^(2/3).
  function makeModes() {
    modes = [];
    var sum = 0;
    for (var i = 0; i < N_MODES; i++) {
      var k = K_MIN * Math.pow(K_MAX / K_MIN, i / (N_MODES - 1));
      var th = rand(0, TWO_PI);
      var amp = Math.pow(k, -1 / 3);
      sum += amp * amp;
      modes.push({ kx: k * Math.cos(th), ky: k * Math.sin(th), a: amp, w: 0.9 * Math.pow(k, 2 / 3), ph: rand(0, TWO_PI) });
    }
    // scale so that the rms velocity of the fluctuation equals U_RMS
    var scale = U_RMS / Math.sqrt(sum / 2);
    for (var j = 0; j < modes.length; j++) {
      var m = modes[j];
      m.a = (m.a * scale) / Math.sqrt(m.kx * m.kx + m.ky * m.ky); // streamfunction amplitude
    }
  }

  function newVortex(v, anywhere) {
    v.x = anywhere ? rand(0, aspect()) : rand(-0.1, 0.25 * aspect());
    v.y = rand(0.05, 0.95);
    v.rc = Math.exp(rand(Math.log(0.025), Math.log(0.1))); // log-uniform core size: many small, few large
    v.g0 = (Math.random() < 0.5 ? -1 : 1) * rand(0.9, 1.6) * v.rc; // circulation scales with size
    v.g = 0;
    v.age = anywhere ? rand(0, 300) : 0;
    v.life = rand(260, 620);
    v.drift = rand(0.7, 1.1);
    return v;
  }

  function makeVortices() {
    vortices = [];
    var count = Math.max(9, Math.round(7 + aspect() * 5));
    for (var i = 0; i < count; i++) vortices.push(newVortex({}, true));
  }

  function spawn(p, anywhere) {
    p.x = anywhere ? rand(0, aspect()) : rand(-0.05, 0.02);
    p.y = rand(0, 1);
    p.age = 0;
    p.life = rand(140, 420);
  }

  function makeParticles() {
    var n = Math.round(Math.min(1300, Math.max(320, (W * H) / 1300)));
    particles = new Array(n);
    for (var i = 0; i < n; i++) {
      particles[i] = {};
      spawn(particles[i], true);
    }
  }

  // Velocity at (x, y) in domain units (y in [0,1], x in [0, aspect]).
  function background(x, y, out) {
    // u = dpsi/dy, v = -dpsi/dx with psi = sum a sin(kx x + ky y - w t + ph)
    var u = U0,
      v = 0;
    for (var i = 0; i < modes.length; i++) {
      var m = modes[i];
      var c = m.a * Math.cos(m.kx * x + m.ky * y - m.w * t + m.ph);
      u += c * m.ky;
      v -= c * m.kx;
    }
    out.u = u;
    out.v = v;
  }

  function velocity(x, y, out) {
    background(x, y, out);
    var u = out.u,
      v = out.v;
    // Lamb–Oseen vortices: u_theta = G / (2 pi r) * (1 - exp(-r^2 / rc^2))
    for (var i = 0; i < vortices.length; i++) {
      var vx = vortices[i];
      var dx = x - vx.x,
        dy = y - vx.y;
      var r2 = dx * dx + dy * dy + 1e-6;
      if (r2 > 36 * vx.rc * vx.rc + 0.02) continue; // negligible far field: skip for speed
      var f = (vx.g / (TWO_PI * r2)) * (1 - Math.exp(-r2 / (vx.rc * vx.rc)));
      u -= f * dy;
      v += f * dx;
    }
    out.u = u;
    out.v = v;
  }

  var vel = { u: 0, v: 0 };

  function step(fade) {
    if (fade) {
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = "rgba(0, 0, 0, 0.045)";
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = "source-over";
    }

    var a = aspect();
    for (var j = 0; j < vortices.length; j++) {
      var vx = vortices[j];
      // vortices are carried by the large-scale field, grow and decay over their life
      background(vx.x, vx.y, vel);
      vx.x += (vx.drift * vel.u * PX_PER_UNIT) / H;
      vx.y += (vx.drift * vel.v * PX_PER_UNIT) / H;
      vx.age++;
      vx.g = vx.g0 * Math.sin((Math.PI * Math.min(vx.age, vx.life)) / vx.life);
      if (vx.age > vx.life || vx.x - 3 * vx.rc > a || vx.y < -0.1 || vx.y > 1.1) newVortex(vx, false);
    }

    ctx.strokeStyle = "rgba(" + color + ", " + alpha + ")";
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    for (var i = 0; i < particles.length; i++) {
      var p = particles[i];
      velocity(p.x, p.y, vel);
      var nx = p.x + (vel.u * PX_PER_UNIT) / H;
      var ny = p.y + (vel.v * PX_PER_UNIT) / H;
      ctx.moveTo(p.x * H, p.y * H);
      ctx.lineTo(nx * H, ny * H);
      p.x = nx;
      p.y = ny;
      p.age++;
      if (p.age > p.life || p.x > a + 0.02 || p.x < -0.1 || p.y < -0.05 || p.y > 1.05) spawn(p, p.age > p.life);
    }
    ctx.stroke();
    t += 0.004;
  }

  function resize() {
    var rect = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(1, rect.width);
    H = Math.max(1, rect.height);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    makeModes();
    makeVortices();
    makeParticles();
    if (reduceMotion) drawStill();
  }

  function drawStill() {
    ctx.clearRect(0, 0, W, H);
    for (var k = 0; k < 90; k++) step(false);
  }

  function loop() {
    if (!running) return;
    step(true);
    rafId = window.requestAnimationFrame(loop);
  }

  function start() {
    if (running || reduceMotion || !visible || document.hidden) return;
    running = true;
    rafId = window.requestAnimationFrame(loop);
  }

  function stop() {
    running = false;
    if (rafId) window.cancelAnimationFrame(rafId);
  }

  readTheme();
  resize();

  var resizeTimer;
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      stop();
      resize();
      start();
    }, 150);
  });

  new MutationObserver(function () {
    readTheme();
    if (reduceMotion) drawStill();
    else ctx.clearRect(0, 0, W, H);
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      if (visible) start();
      else stop();
    }).observe(canvas);
  }

  document.addEventListener("visibilitychange", function () {
    if (document.hidden) stop();
    else start();
  });

  start();

})();
