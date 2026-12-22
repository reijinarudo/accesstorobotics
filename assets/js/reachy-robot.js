/* Practice Reachy Mini: 3D view and motion.
   Limits, sleep pose, wake pose and interpolation curves follow Pollen Robotics' reachy_mini SDK. */
(function () {
  "use strict";
  var M = window.REACHY_MODEL, D2R = Math.PI / 180;
  var V3 = THREE.Vector3, Q = THREE.Quaternion;

  var CURVES = {
    linear: function (t) { return t; },
    minjerk: function (t) { return t * t * t * (10 - 15 * t + 6 * t * t); },
    ease_in_out: function (t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; },
    cartoon: function (t) {
      var c = 1.70158 * 1.525;
      return t < 0.5 ? (Math.pow(2 * t, 2) * ((c + 1) * 2 * t - c)) / 2
        : (Math.pow(2 * t - 2, 2) * ((c + 1) * (2 * t - 2) + c) + 2) / 2;
    }
  };
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };

  function pose(x, y, z, roll, pitch, yaw) { return { p: [x, y, z], r: [roll, pitch, yaw] }; }
  var INIT = pose(0, 0, 0, 0, 0, 0), INIT_ANT = [-0.1745, 0.1745];
  var SLEEP = pose(-0.021, 0.001, -0.044, 0, 24.4 * D2R, 0), SLEEP_ANT = [-3.05, 3.05];
  var LIMP = pose(-0.012, 0, -0.03, 0, 20 * D2R, 0);

  /* ---- neck geometry: six legs, each a 40 mm arm and an 85 mm rod ---- */
  var legs = M.legs.map(function (l) {
    var C = new V3().fromArray(l.C), ax = new V3().fromArray(l.ax), A = new V3().fromArray(l.A), B = new V3().fromArray(l.B);
    var u = A.clone().sub(C), v = ax.clone().cross(u);
    var leg = { C: C, ax: ax, u: u, v: v, Bh: new V3().fromArray(l.Bh), A0: A, d0: B.clone().sub(A).normalize(), sign: 1 };
    var s = solve(leg, B, 1);
    if (Math.abs(s) > 1e-3) leg.sign = -1;
    return leg;
  });
  function solve(leg, B, sign) {
    var w = B.clone().sub(leg.C), R = 0.04, L = 0.085;
    var a = w.dot(leg.u), b = w.dot(leg.v), c = (R * R + w.lengthSq() - L * L) / 2, h = Math.hypot(a, b);
    if (Math.abs(c) > h) return NaN;
    var t = Math.atan2(b, a) + sign * Math.acos(c / h);
    return Math.atan2(Math.sin(t), Math.cos(t));
  }
  function quatOf(r) { return new Q().setFromEuler(new THREE.Euler(r[0], r[1], r[2], "ZYX")); }
  function legTargets(h, body) {
    var q = quatOf(h.r), inv = new Q().setFromAxisAngle(new V3(0, 0, 1), -body);
    return legs.map(function (l) {
      return l.Bh.clone().applyQuaternion(q).add(new V3(h.p[0], h.p[1], h.p[2] + M.z0)).applyQuaternion(inv);
    });
  }
  function reachable(h, body) {
    return legTargets(h, body).every(function (B, i) { return !isNaN(solve(legs[i], B, legs[i].sign)); });
  }
  function followBody(headYaw, body) {
    var lim = 65 * D2R;
    return clamp(clamp(body, headYaw - lim, headYaw + lim), -160 * D2R, 160 * D2R);
  }
  function limitHead(h, body) {
    var L = 40 * D2R, r = [clamp(h.r[0], -L, L), clamp(h.r[1], -L, L), clamp(h.r[2], -Math.PI, Math.PI)];
    var p = [clamp(h.p[0], -0.03, 0.03), clamp(h.p[1], -0.03, 0.03), clamp(h.p[2], -0.05, 0.03)];
    body = followBody(r[2], body);
    r[2] = clamp(r[2], body - 65 * D2R, body + 65 * D2R);
    for (var k = 1; k > 0; k -= 0.04) {
      var t = { p: p.map(function (v) { return v * k; }), r: r };
      if (reachable(t, body)) return t;
    }
    for (k = 1; k > 0; k -= 0.04) {
      t = { p: [0, 0, 0], r: [r[0] * k, r[1] * k, r[2]] };
      if (reachable(t, body)) return t;
    }
    return { p: [0, 0, 0], r: [0, 0, r[2]] };
  }

  /* ---- motion state ---- */
  var cur = { h: INIT, a: INIT_ANT.slice(), b: 0 }, move = null, motors = true, held = null, chat = true, idle = 0, sound = true, listeners = [];
  function mix(a, b, k) { return a.map(function (v, i) { return v + (b[i] - v) * k; }); }
  function sample(now) {
    if (!move) return cur;
    var t = clamp((now - move.t0) / move.ms, 0, 1), k = CURVES[move.method](t), s = move.from, g = move.to;
    // yaw moves as a plain number, so the head always turns through the front
    var qa = quatOf([s.h.r[0], s.h.r[1], 0]), qb = quatOf([g.h.r[0], g.h.r[1], 0]);
    var e = new THREE.Euler().setFromQuaternion(qa.slerp(qb, clamp(k, 0, 1)), "ZYX"), over = k - clamp(k, 0, 1);
    var yaw = s.h.r[2] + (g.h.r[2] - s.h.r[2]) * k;
    var r = [e.x + (g.h.r[0] - s.h.r[0]) * over, e.y + (g.h.r[1] - s.h.r[1]) * over, e.z + yaw];
    return { h: { p: mix(s.h.p, g.h.p, k), r: r }, a: mix(s.a, g.a, k), b: followBody(yaw, s.b + (g.b - s.b) * k) };
  }
  function emit() { listeners.forEach(function (f) { f(api.status()); }); }

  function goTo(h, a, b, seconds, method, force) {
    if (!motors && !force) {                       // limp motors accept the command and stay still
      return new Promise(function (ok) { setTimeout(ok, seconds * 1000); });
    }
    stop();
    var body = b == null ? cur.b : clamp(b, -160 * D2R, 160 * D2R);
    var head = h ? limitHead(h, body) : cur.h;
    body = followBody(head.r[2], body);
    var ant = a ? a.map(function (v) { return clamp(v, -3.05, 3.05); }) : cur.a;
    return new Promise(function (ok) {
      var m = move = { from: cur, to: { h: head, a: ant, b: body }, t0: performance.now(), ms: Math.max(1, seconds * 1000), method: method || "minjerk", ok: ok };
      m.timer = setTimeout(function () { if (move === m) { cur = m.to; move = null; idle = performance.now(); emit(); } ok(); }, m.ms);
      emit();
    });
  }
  function stop() {
    if (!move) return;
    var m = move; cur = sample(performance.now()); clearTimeout(m.timer); move = null; m.ok(); emit();
  }
  var clips = {};
  function play(name) {
    if (!sound) return;
    var a = clips[name] || (clips[name] = new Audio("assets/audio/" + name + ".mp3"));
    a.currentTime = 0; var p = a.play(); if (p) p.catch(function () {});
  }

  var api = window.ReachyRobot = {
    D2R: D2R, pose: pose, CURVES: CURVES,
    goTo: goTo, stop: stop, play: play,
    current: function () { return sample(performance.now()); },
    wakeUp: async function (alive) {
      await goTo(INIT, INIT_ANT, 0, 2); if (!alive()) return;
      play("wake_up");
      await goTo(pose(0, 0, 0, 20 * D2R, 0, 0), null, 0, 0.2); if (!alive()) return;
      await goTo(INIT, null, 0, 0.2);
    },
    goToSleep: async function (alive) {
      await goTo(INIT, INIT_ANT, 0, 1); if (!alive()) return;
      play("go_sleep");
      await goTo(SLEEP, SLEEP_ANT, 0, 2);
    },
    setMotors: function (on) {
      if (on === motors) return;
      if (!on) { stop(); held = cur; motors = false; goTo(LIMP, null, null, 0.6, "ease_in_out", true); }
      else { motors = true; goTo(held.h, held.a, held.b, 0.35, "ease_in_out"); }
    },
    setChat: function (on) { chat = on; idle = performance.now(); emit(); },
    asleep: function () { return cur.h.p[2] < -0.035 && cur.h.r[1] > 20 * D2R; },
    neutral: function () { return goTo(INIT, INIT_ANT, 0, 1); },
    setSound: function (on) { sound = on; if (!on) Object.keys(clips).forEach(function (k) { clips[k].pause(); }); },
    chatting: function () { return chat; },
    reset: function () { stop(); cur = { h: INIT, a: INIT_ANT.slice(), b: 0 }; motors = true; chat = true; emit(); },
    onChange: function (f) { listeners.push(f); },
    status: function () {
      var s = move ? move.to : cur, d = function (v) { return Math.round(v / D2R) || 0; };
      return { moving: !!move, motors: motors, chat: chat, roll: d(s.h.r[0]), pitch: d(s.h.r[1]), yaw: d(s.h.r[2]),
        x: Math.round(s.h.p[0] * 1000) || 0, y: Math.round(s.h.p[1] * 1000) || 0, z: Math.round(s.h.p[2] * 1000) || 0, right: d(s.a[0]), left: d(s.a[1]), body: d(s.b) };
    }
  };

  /* ---- drawing ---- */
  function bytes(s) { var b = atob(s), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a.buffer; }
  function geometry(m) {
    var p = new Uint16Array(bytes(m.p)), pos = new Float32Array(p.length);
    for (var i = 0; i < p.length; i++) pos[i] = p[i] / 65535 * m.span[i % 3] + m.lo[i % 3];
    var g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(new Int8Array(bytes(m.n)), 3, true));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes(m.i)), 1));
    return g;
  }
  function mat4(a) { var m = new THREE.Matrix4(); m.set.apply(m, a); return m; }

  api.mount = function (box) {
    var renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch (e) { return false; }
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    box.appendChild(renderer.domElement);
    var scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, 0.05, 5);
    scene.add(new THREE.HemisphereLight(0xfff6e8, 0xb9a88c, 1.5));
    var key = new THREE.DirectionalLight(0xffffff, 2.3); key.position.set(0.6, 0.9, 0.5); key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.002; key.shadow.radius = 5;
    var sc = key.shadow.camera; sc.left = sc.bottom = -0.35; sc.right = sc.top = 0.35; sc.near = 0.3; sc.far = 2.2;
    scene.add(key);
    var rim = new THREE.DirectionalLight(0xffd9b8, 0.9); rim.position.set(-0.6, 0.5, -0.7); scene.add(rim);
    var floor = new THREE.Mesh(new THREE.CircleGeometry(0.9, 64), new THREE.ShadowMaterial({ opacity: 0.22 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

    var root = new THREE.Group(); root.rotation.x = -Math.PI / 2; scene.add(root);   // robot: x forward, y left, z up
    var G = {}; ["base", "body", "head", "right", "left"].forEach(function (n) { G[n] = new THREE.Group(); });
    root.add(G.base, G.body, G.head); G.head.add(G.right, G.left); G.head.matrixAutoUpdate = false;
    for (var k = 1; k < 7; k++) { G["arm" + k] = new THREE.Group(); G["rod" + k] = new THREE.Group(); G.body.add(G["arm" + k], G["rod" + k]); }
    ["right", "left"].forEach(function (s) { G[s].matrixAutoUpdate = false; });
    var geos = {}, mats = {};
    M.parts.forEach(function (p) {
      var c = p.c.join(), glass = p.c[3] < 1, light = p.c[0] > 0.85 && !glass;
      var m = mats[c] || (mats[c] = new THREE.MeshStandardMaterial({
        color: new THREE.Color().setRGB(glass ? 0.03 : light ? 0.93 : p.c[0], glass ? 0.035 : light ? 0.92 : p.c[1], glass ? 0.045 : light ? 0.89 : p.c[2], THREE.SRGBColorSpace),
        roughness: glass ? 0.12 : 0.55, metalness: glass ? 0.3 : 0.05, transparent: glass, opacity: glass ? 0.72 : 1 }));
      var mesh = new THREE.Mesh(geos[p.m] || (geos[p.m] = geometry(M.meshes[p.m])), m);
      mesh.applyMatrix4(mat4(p.T)); mesh.castShadow = !glass; mesh.receiveShadow = !glass; G[p.g].add(mesh);
    });

    var az = 0.42, el = 0.16, zoom = 1, calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    api.view = function (a, e) { az = a; el = e; };
    var one = new V3(1, 1, 1), zAxis = new V3(0, 0, 1);
    function draw(now) {
      var s = sample(now), h = s.h, ant = s.a;
      if (chat && !move && motors && !calm) {       // the conversation app's idle "breathing": 5 mm at 0.1 Hz, antennas 15 degrees at 0.5 Hz
        var t = (now - idle) / 1000, sway = 15 * D2R * Math.sin(Math.PI * t);
        h = { p: [h.p[0], h.p[1], h.p[2] + 0.005 * Math.sin(0.2 * Math.PI * t)], r: h.r }; ant = [ant[0] + sway, ant[1] - sway];
      }
      G.body.rotation.z = s.b;
      G.head.matrix.compose(new V3(h.p[0], h.p[1], h.p[2] + M.z0), quatOf(h.r), one);
      ["right", "left"].forEach(function (n, i) {
        G[n].matrix.copy(mat4(M.ant[n].T)).multiply(new THREE.Matrix4().makeRotationAxis(new V3().fromArray(M.ant[n].axis), -ant[i]));   // minus: the CAD joint turns opposite to the physical robot, where [-45, 45] is a V
      });
      legTargets(h, s.b).forEach(function (B, i) {
        var l = legs[i], t = solve(l, B, l.sign); if (isNaN(t)) t = l.last || 0; l.last = t;
        var q = new Q().setFromAxisAngle(l.ax, t), arm = G["arm" + (i + 1)], rod = G["rod" + (i + 1)];
        arm.quaternion.copy(q); arm.position.copy(l.C).sub(l.C.clone().applyQuaternion(q));
        var A = l.A0.clone().sub(l.C).applyQuaternion(q).add(l.C);
        rod.quaternion.setFromUnitVectors(l.d0, B.clone().sub(A).normalize());
        rod.position.copy(A).sub(l.A0.clone().applyQuaternion(rod.quaternion));
      });
      var w = box.clientWidth, H = box.clientHeight;
      if (w && H && (renderer.domElement.clientWidth !== w || renderer.domElement.clientHeight !== H)) {
        renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.setSize(w, H); cam.aspect = w / H;
        zoom = Math.max(1, 0.86 / cam.aspect); cam.updateProjectionMatrix();
      }
      var d = 1.02 * zoom, c = new V3(0, 0.195, 0);
      cam.position.set(c.x + d * Math.cos(el) * Math.cos(az), c.y + d * Math.sin(el), c.z + d * Math.cos(el) * Math.sin(az));
      cam.lookAt(c); renderer.render(scene, cam);
    }
    api.draw = draw;
    (function loop() { requestAnimationFrame(loop); draw(performance.now()); })();

    var drag = null, cv = renderer.domElement;
    cv.addEventListener("pointerdown", function (e) { drag = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener("pointermove", function (e) {
      if (!drag) return;
      az += (e.clientX - drag[0]) * 0.01; el = clamp(el + (e.clientY - drag[1]) * 0.006, -0.05, 1.2); drag = [e.clientX, e.clientY];
    });
    ["pointerup", "pointercancel"].forEach(function (n) { cv.addEventListener(n, function () { drag = null; }); });
    return true;
  };
})();
