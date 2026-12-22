/* A small Python for the practice robot. It covers what the Python Basics page teaches:
   variables, loops, functions, imports, if/while, lists, print, numpy angle helpers and the main reachy_mini calls. */
(function () {
  "use strict";
  var R = window.ReachyRobot, D2R = R.D2R;
  function PyErr(type, msg, line) { this.type = type; this.msg = msg; this.line = line; }
  function Flt(v, np) { this.v = v; this.np = np; }
  var STOP = { stop: 1 }, BREAK = { b: 1 }, CONT = { c: 1 }, EXIT = { exit: 1 };
  var fail = function (t, m) { throw new PyErr(t, m); };
  var isNum = function (v) { return typeof v === "number" || v instanceof Flt || typeof v === "boolean"; };
  var N = function (v) { return v instanceof Flt ? v.v : +v; };
  var seq = function (v) { return v && (v.k === "list" || v.k === "tuple" || v.k === "nd"); };

  /* ---- reading code ---- */
  var KW = "False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield".split(" ");
  function tokenize(src) {
    var out = [], ind = [0], depth = 0, lines = src.replace(/\t/g, "    ").split("\n");
    for (var ln = 0; ln < lines.length; ln++) {
      var s = lines[ln], i = 0;
      if (!depth) {
        if (/^\s*(#.*)?$/.test(s)) continue;
        i = s.match(/^ */)[0].length;
        if (i > ind[ind.length - 1]) { ind.push(i); out.push({ t: "IN", l: ln + 1 }); }
        while (i < ind[ind.length - 1]) { ind.pop(); out.push({ t: "OUT", l: ln + 1 }); }
        if (i !== ind[ind.length - 1]) throw new PyErr("IndentationError", "unindent does not match any outer indentation level", ln + 1);
      }
      while (i < s.length) {
        var c = s[i], r = s.slice(i), m;
        if (c === " ") { i++; continue; }
        if (c === "#") break;
        if (/[\u2018\u2019\u201c\u201d]/.test(c)) throw new PyErr("SyntaxError", "invalid character '" + c + "' (U+" + c.charCodeAt(0).toString(16).toUpperCase() + ")", ln + 1);
        if ((m = r.match(/^(\d[\d_]*\.?\d*(e[+-]?\d+)?|\.\d+(e[+-]?\d+)?)/i))) out.push({ t: "num", v: m[0].replace(/_/g, ""), l: ln + 1 });
        else if ((m = r.match(/^([fF]?)("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')/))) out.push({ t: "str", f: !!m[1], l: ln + 1, v: m[2].slice(1, -1).replace(/\\(.)/g, function (_, x) { return x === "n" ? "\n" : x === "t" ? "\t" : x; }) });
        else if (c === '"' || c === "'") throw new PyErr("SyntaxError", "unterminated string literal (detected at line " + (ln + 1) + ")", ln + 1);
        else if ((m = r.match(/^[A-Za-z_]\w*/))) out.push({ t: KW.indexOf(m[0]) >= 0 ? "kw" : "id", v: m[0], l: ln + 1 });
        else if ((m = r.match(/^(\*\*=|\/\/=|\*\*|\/\/|==|!=|<=|>=|\+=|-=|\*=|\/=|%=|->|[-+*\/%<>=()\[\]{},:.;@])/))) {
          if ("([{".indexOf(m[0]) >= 0) depth++;
          if (")]}".indexOf(m[0]) >= 0) { if (!depth) throw new PyErr("SyntaxError", "unmatched '" + m[0] + "'", ln + 1); depth--; }
          out.push({ t: "op", v: m[0], l: ln + 1 });
        } else throw new PyErr("SyntaxError", "invalid syntax", ln + 1);
        i += m[0].length;
      }
      if (!depth) out.push({ t: "NL", l: ln + 1 });
    }
    if (depth) { var e = new PyErr("SyntaxError", "'(' was never closed", lines.length); e.more = true; throw e; }
    while (ind.length > 1) { ind.pop(); out.push({ t: "OUT", l: lines.length }); }
    out.push({ t: "END", l: lines.length });
    return out;
  }
  function parse(src) {
    var T = tokenize(src), p = 0;
    var is = function (v) { return (T[p].t === "op" || T[p].t === "kw") && T[p].v === v; };
    var eat = function (v) { if (is(v)) { p++; return true; } return false; };
    var bad = function (m, type) { throw new PyErr(type || "SyntaxError", m || "invalid syntax", T[p].l); };
    var need = function (v) { if (!eat(v)) bad(v === ":" ? "expected ':'" : null); };
    var name = function () { if (T[p].t !== "id") bad(); return T[p++].v; };
    var end = function () { if (T[p].t === "NL") p++; else if (!eat(";")) { if (T[p].t !== "END") bad(); } };
    function block() {
      need(":");
      if (T[p].t !== "NL") return simple();
      p++; if (T[p].t !== "IN") bad("expected an indented block", "IndentationError");
      p++; var b = []; while (T[p].t !== "OUT") b = b.concat(stmt()); p++; return b;
    }
    function dotted() { var n = name(); while (eat(".")) n += "." + name(); return n; }
    function stmt() {
      var l = T[p].l, n;
      if (T[p].t === "IN") bad("unexpected indent", "IndentationError");
      if (eat("if")) {
        n = { s: "if", l: l, c: expr(), b: block(), o: [] };
        if (is("elif")) { T[p] = { t: "kw", v: "if", l: T[p].l }; n.o = stmt(); } else if (eat("else")) n.o = block();
        return [n];
      }
      if (eat("while")) return [{ s: "while", l: l, c: expr(), b: block() }];
      if (eat("for")) { n = { s: "for", l: l, v: targets() }; need("in"); n.it = exprs(); n.b = block(); return [n]; }
      if (eat("def")) {
        n = { s: "def", l: l, n: name(), a: [] }; need("(");
        while (!is(")")) { var a = [name()]; if (eat("=")) a.push(expr()); n.a.push(a); if (!eat(",")) break; }
        need(")"); n.b = block(); return [n];
      }
      if (eat("with")) { n = { s: "with", l: l, c: expr() }; if (eat("as")) n.v = name(); n.b = block(); return [n]; }
      if (T[p].t === "kw" && ["try", "class", "async", "lambda", "global", "raise", "del", "assert"].indexOf(T[p].v) >= 0)
        bad("'" + T[p].v + "' works in real Python, but this practice version does not include it");
      return simple();
    }
    function simple() {
      var out = [];
      do { out.push(small()); } while (eat(";") && T[p].t !== "NL");
      end(); return out;
    }
    function targets() { var a = [name()]; while (eat(",")) a.push(name()); return a; }
    function small() {
      var l = T[p].l, n;
      if (eat("pass")) return { s: "pass", l: l };
      if (eat("break")) return { s: "break", l: l };
      if (eat("continue")) return { s: "continue", l: l };
      if (eat("return")) return { s: "return", l: l, e: T[p].t === "NL" ? null : exprs() };
      if (eat("import")) { n = { s: "import", l: l, m: [] }; do { var m = [dotted()]; if (eat("as")) m.push(name()); n.m.push(m); } while (eat(",")); return n; }
      if (eat("from")) {
        n = { s: "from", l: l, m: dotted(), n: [] }; need("import"); var par = eat("(");
        do { var q = [name()]; if (eat("as")) q.push(name()); n.n.push(q); } while (eat(",")); if (par) need(")"); return n;
      }
      var e = exprs();
      if (eat("=")) {
        var tg = e.e === "id" ? [e.n] : e.e === "tuple" && e.a.every(function (x) { return x.e === "id"; }) ? e.a.map(function (x) { return x.n; }) : bad("cannot assign to expression here. Maybe you meant '==' instead of '='?");
        return { s: "set", l: l, v: tg, e: exprs() };
      }
      if (T[p].t === "op" && /^(\+|-|\*|\/|%|\*\*|\/\/)=$/.test(T[p].v) && e.e === "id") { var o = T[p++].v.slice(0, -1); return { s: "set", l: l, v: [e.n], e: { e: "bin", o: o, a: e, b: expr() } }; }
      if (T[p].t === "id" || T[p].t === "num" || T[p].t === "str") bad();
      return { s: "expr", l: l, e: e };
    }
    function exprs() { var a = expr(); if (!is(",")) return a; a = [a]; while (eat(",")) { if (T[p].t === "NL" || is(")") || is("=")) break; a.push(expr()); } return { e: "tuple", a: a }; }
    function expr() { var a = or(); if (eat("if")) { var c = or(); need("else"); return { e: "tern", c: c, a: a, b: expr() }; } return a; }
    function or() { var a = and(); while (eat("or")) a = { e: "or", a: a, b: and() }; return a; }
    function and() { var a = not(); while (eat("and")) a = { e: "and", a: a, b: not() }; return a; }
    function not() { return eat("not") ? { e: "not", a: not() } : cmp(); }
    function cmp() {
      var a = bin(0), parts = [];
      while (T[p].t === "op" && /^(==|!=|<|>|<=|>=)$/.test(T[p].v) || is("in") || is("is")) { var o = T[p++].v; if (o === "is" && eat("not")) o = "is not"; parts.push([o, bin(0)]); }
      return parts.length ? { e: "cmp", a: a, p: parts } : a;
    }
    var LV = [["+", "-"], ["*", "/", "//", "%"]];
    function bin(k) {
      if (k === 2) return un();
      var a = bin(k + 1);
      while (T[p].t === "op" && LV[k].indexOf(T[p].v) >= 0) a = { e: "bin", o: T[p++].v, a: a, b: bin(k + 1) };
      return a;
    }
    function un() { if (eat("-")) return { e: "neg", a: un() }; if (eat("+")) return un(); var a = post(); return eat("**") ? { e: "bin", o: "**", a: a, b: un() } : a; }
    function post() {
      var a = atom();
      for (;;) {
        var l = T[p].l;
        if (eat(".")) a = { e: "attr", a: a, n: name(), l: l };
        else if (eat("(")) {
          var c = { e: "call", f: a, a: [], k: [], l: l };
          while (!is(")")) {
            if (T[p].t === "id" && T[p + 1].t === "op" && T[p + 1].v === "=") { var n = T[p].v; p += 2; if (c.k.some(function (x) { return x[0] === n; })) bad("keyword argument repeated: " + n); c.k.push([n, expr()]); }
            else { if (c.k.length) bad("positional argument follows keyword argument"); c.a.push(expr()); }
            if (!eat(",")) break;
          }
          if (!is(")")) bad("invalid syntax. Perhaps you forgot a comma?");
          p++; a = c;
        } else if (eat("[")) { a = { e: "sub", a: a, i: exprs() }; need("]"); }
        else return a;
      }
    }
    function atom() {
      var t = T[p], a;
      if (t.t === "num") { p++; return { e: "lit", v: /[.e]/i.test(t.v) ? new Flt(+t.v) : +t.v }; }
      if (t.t === "str") {
        p++; if (!t.f) return { e: "lit", v: t.v };
        var bits = t.v.split(/\{([^{}]*)\}/).map(function (x, i) {
          if (i % 2 === 0) return { e: "lit", v: x };
          var m = x.match(/^(.*?)(?::(\.?\d*)f?)?$/); return { e: "fmt", a: parse(m[1])[0].e, d: m[2] };
        });
        return { e: "fstr", a: bits };
      }
      if (t.t === "id") { p++; return { e: "id", n: t.v, l: t.l }; }
      if (eat("True")) return { e: "lit", v: true };
      if (eat("False")) return { e: "lit", v: false };
      if (eat("None")) return { e: "lit", v: null };
      if (eat("(")) { if (eat(")")) return { e: "tuple", a: [] }; a = exprs(); need(")"); return a; }
      if (eat("[")) { a = { e: "list", a: [] }; while (!is("]")) { a.a.push(expr()); if (!eat(",")) break; } need("]"); return a; }
      if (is("{")) bad("dictionaries work in real Python, but this practice version does not include them");
      bad();
    }
    var prog = [];
    while (T[p].t !== "END") prog = prog.concat(stmt());
    return prog;
  }

  /* ---- showing values ---- */
  function fl(v) {
    if (v === Infinity) return "inf"; if (v === -Infinity) return "-inf"; if (v !== v) return "nan";
    if (Number.isInteger(v) && Math.abs(v) < 1e16) return (Object.is(v, -0) ? "-0" : String(v)) + ".0";
    return String(v).replace(/e([+-])(\d)$/, "e$10$2");
  }
  function ndText(a, pre) {
    var all = a.flat(Infinity), num = function (x) { var s = String(+x.toFixed(8)); return s.indexOf(".") < 0 ? s + "." : s; };
    var tx = all.map(num), w = Math.max.apply(null, tx.map(function (s) { return s.indexOf("."); })), f = Math.max.apply(null, tx.map(function (s) { return s.length - s.indexOf("."); }));
    var pad = function (x) { var s = num(x), i = s.indexOf("."); return " ".repeat(w - i) + s + " ".repeat(f - (s.length - i)); };
    var row = function (r) { return "[" + r.map(pad).join(pre ? ", " : " ") + "]"; };
    return Array.isArray(a[0]) ? "[" + a.map(row).join((pre ? "," : "") + "\n " + (pre || "")) + "]" : row(a);
  }
  function repr(v) {
    if (typeof v === "string") return v.indexOf("'") >= 0 && v.indexOf('"') < 0 ? '"' + v + '"' : "'" + v.replace(/\n/g, "\\n") + "'";
    if (v instanceof Flt && v.np) return "np.float64(" + fl(v.v) + ")";
    if (v && v.k === "nd") return "array(" + ndText(v.a, "      ") + ")";
    return str(v);
  }
  function str(v) {
    if (v === null || v === undefined) return "None";
    if (v === true) return "True"; if (v === false) return "False";
    if (v instanceof Flt) return fl(v.v);
    if (typeof v !== "object") return String(v);
    if (v.k === "nd") return ndText(v.a, "");
    if (v.k === "list") return "[" + v.a.map(repr).join(", ") + "]";
    if (v.k === "tuple") return "(" + v.a.map(repr).join(", ") + (v.a.length === 1 ? ",)" : ")");
    if (v.k === "range") return "range(" + v.s + ", " + v.e + ")";
    if (v.k === "mod") return "<module '" + v.n + "'>";
    if (v.k === "fn") return "<function " + v.n + ">";
    return "<" + (v.cls || v.n) + " object>";
  }
  function typeName(v) {
    return v === null ? "NoneType" : typeof v === "string" ? "str" : typeof v === "boolean" ? "bool" : typeof v === "number" ? "int" : v instanceof Flt ? "float" : v.k === "nd" ? "numpy.ndarray" : v.k === "fn" || v.k === "nf" ? "function" : v.k === "mod" ? "module" : v.cls || v.k;
  }
  var truth = function (v) { return isNum(v) ? !!N(v) : typeof v === "string" ? !!v : seq(v) ? !!v.a.length : v !== null; };

  /* ---- the robot and helper packages ---- */
  var REQ = {};
  function nf(n, params, fn) { return { k: "nf", n: n, p: params, fn: fn }; }
  function bind(f, args, kw) {
    if (!f.p) return args;
    var short = f.n.split(".").pop(), out = [];
    if (args.length > f.p.length) fail("TypeError", f.n + "() takes " + f.p.length + " positional arguments but " + args.length + " were given");
    kw.forEach(function (x) { if (!f.p.some(function (q) { return q[0] === x[0]; })) fail("TypeError", f.n + "() got an unexpected keyword argument '" + x[0] + "'"); });
    f.p.forEach(function (q, i) {
      var k = kw.filter(function (x) { return x[0] === q[0]; })[0];
      if (i < args.length && k) fail("TypeError", f.n + "() got multiple values for argument '" + q[0] + "'");
      var v = i < args.length ? args[i] : k ? k[1] : q[1];
      if (v === REQ) fail("TypeError", short + "() missing 1 required positional argument: '" + q[0] + "'");
      out.push(v);
    });
    return out;
  }
  var numArg = function (v, n) { if (!isNum(v)) fail("TypeError", n + " must be a number, not " + typeName(v)); return N(v); };
  function rotation(r, p, y) {
    var cr = Math.cos(r), sr = Math.sin(r), cp = Math.cos(p), sp = Math.sin(p), cy = Math.cos(y), sy = Math.sin(y);
    return [[cy * cp, cy * sp * sr - sy * cr, cy * sp * cr + sy * sr], [sy * cp, sy * sp * sr + cy * cr, sy * sp * cr - cy * sr], [-sp, cp * sr, cp * cr]];
  }
  function matrix(x, y, z, r, p, w) { var m = rotation(r, p, w); return { k: "nd", a: [m[0].concat(x), m[1].concat(y), m[2].concat(z), [0, 0, 0, 1]] }; }
  function toPose(v) {
    if (v === null) return null;
    if (!v || v.k !== "nd" || v.a.length !== 4 || !Array.isArray(v.a[0]) || v.a[0].length !== 4) fail("ValueError", "head must be a 4x4 pose. Use create_head_pose() to make one.");
    var a = v.a;
    return R.pose(a[0][3], a[1][3], a[2][3], Math.atan2(a[2][1], a[2][2]), Math.asin(Math.max(-1, Math.min(1, -a[2][0]))), Math.atan2(a[1][0], a[0][0]));
  }
  function toAnt(v) {
    if (v === null) return null;
    if (!seq(v) || v.a.length !== 2) fail("ValueError", "antennas must be a list of 2 numbers: [right, left]");
    return v.a.map(function (x) { return numArg(x, "each antenna angle"); });
  }
  function mapNum(name, f) {
    return nf(name, [["x", REQ]], function (v) {
      var g = function (x) { return Array.isArray(x) ? x.map(g) : f(numArg(x, "angle")); };
      return seq(v) ? { k: "nd", a: g(v.a) } : new Flt(f(numArg(v, "angle")), true);
    });
  }
  var createPose = nf("create_head_pose", [["x", 0], ["y", 0], ["z", 0], ["roll", 0], ["pitch", 0], ["yaw", 0], ["mm", false], ["degrees", true]],
    function (x, y, z, r, p, w, mm, deg) {
      var s = truth(mm) ? 0.001 : 1, d = truth(deg) ? D2R : 1;
      return matrix(numArg(x, "x") * s, numArg(y, "y") * s, numArg(z, "z") * s, numArg(r, "roll") * d, numArg(p, "pitch") * d, numArg(w, "yaw") * d);
    });
  var REAL_ONLY = "play_move async_play_move start_recording stop_recording start_head_tracking stop_head_tracking get_tracked_face look_at_image enable_wobbling disable_wobbling enable_gravity_compensation disable_gravity_compensation set_automatic_body_yaw set_target_head_pose set_target_antenna_joint_positions set_target_body_yaw get_current_joint_positions acquire_media release_media cancel_move client".split(" ");
  function makeRobot(it) {
    var alive = function () { return !it.stopped; }, C = "ReachyMini.";
    var go = nf(C + "goto_target", [["head", null], ["antennas", null], ["duration", new Flt(0.5)], ["method", "minjerk"], ["body_yaw", new Flt(0)]], async function (h, a, d, m, b) {
      if (h === null && a === null && b === null) fail("ValueError", "At least one of head, antennas or body_yaw must be provided.");
      d = numArg(d, "duration");
      if (d <= 0) fail("ValueError", "Duration must be positive and non-zero. Use set_target() for immediate position setting.");
      if (!R.CURVES[m]) fail("ValueError", "'" + str(m) + "' is not a valid InterpolationTechnique");
      var an = toAnt(a), big = "";
      if (an && Math.max(Math.abs(an[0]), Math.abs(an[1])) > 3.2) big = "Antennas use radians, and that number is a very large angle in radians. Wrap degrees like this: antennas=np.deg2rad([45, 45])";
      else if (b !== null && Math.abs(numArg(b, "body_yaw")) > 3.2) big = "The body uses radians, and that number is a very large angle in radians. Wrap degrees like this: body_yaw=np.deg2rad(30)";
      else if (h !== null && h.a && Math.abs(N(h.a[2][3])) > 0.5) big = "The head height is in meters unless you add mm=True, so the robot went as far as it could. Add mm=True to use millimeters.";
      it.moved(big);
      await R.goTo(toPose(h), an, b === null ? null : numArg(b, "body_yaw"), d, m); return null;
    });
    var at = {
      goto_target: go,
      set_target: nf(C + "set_target", [["head", null], ["antennas", null], ["body_yaw", null]], async function (h, a, b) {
        if (h === null && a === null && b === null) fail("ValueError", "At least one of head, antennas or body_yaw must be provided.");
        it.moved(); await R.goTo(toPose(h), toAnt(a), b === null ? null : numArg(b, "body_yaw"), 0.06, "linear"); return null;
      }),
      look_at_world: nf(C + "look_at_world", [["x", REQ], ["y", REQ], ["z", REQ], ["duration", new Flt(1)], ["perform_movement", true]], async function (x, y, z, d, mv) {
        x = numArg(x, "x"); y = numArg(y, "y"); z = numArg(z, "z"); d = numArg(d, "duration");
        if (d < 0) fail("ValueError", "Duration can't be negative.");
        var n = Math.hypot(x, y, z), m;
        if (n < 1e-12) m = matrix(0, 0, 0, 0, 0, 0);
        else {                                       // shortest turn from straight ahead to the target, as in the SDK
          var c = x / n, u = y / n, v = z / n, k = 1 / (1 + c);
          m = c < -0.99999999 ? matrix(0, 0, 0, 0, 0, Math.PI) : { k: "nd", a: [[c, -u, -v, 0], [u, 1 - u * u * k, -u * v * k, 0], [v, -u * v * k, 1 - v * v * k, 0], [0, 0, 0, 1]] };
        }
        if (truth(mv)) { it.moved(); await R.goTo(toPose(m), null, 0, d || 0.06); } return m;
      }),
      wake_up: nf(C + "wake_up", [], async function () { it.moved(); await R.wakeUp(alive); return null; }),
      goto_sleep: nf(C + "goto_sleep", [], async function () { it.moved(); await R.goToSleep(alive); return null; }),
      enable_motors: nf(C + "enable_motors", [["ids", null]], function () { R.setMotors(true); return null; }),
      disable_motors: nf(C + "disable_motors", [["ids", null]], function () { R.setMotors(false); return null; }),
      get_current_head_pose: nf(C + "get_current_head_pose", [], function () { var h = R.current().h; return matrix(h.p[0], h.p[1], h.p[2], h.r[0], h.r[1], h.r[2]); }),
      get_present_antenna_joint_positions: nf(C + "get_present_antenna_joint_positions", [], function () { return { k: "list", a: R.current().a.map(function (v) { return new Flt(v); }) }; }),
      media: { k: "obj", cls: "MediaManager", at: { play_sound: nf("MediaManager.play_sound", [["sound_file", REQ]], function (f) {
        var n = String(f).replace(/\.wav$/, ""); if (n !== "wake_up" && n !== "go_sleep") fail("ValueError", "this practice robot has two sounds: 'wake_up.wav' and 'go_sleep.wav'"); R.play(n); return null; }) } }
    };
    return { k: "obj", cls: "ReachyMini", at: at };
  }
  function modules(it) {
    var mod = function (n, at) { return { k: "mod", n: n, at: at }; };
    var F = function (f, n) { return nf(n, [["x", REQ]], function (x) { return new Flt(f(numArg(x, "x"))); }); };
    var utils = mod("reachy_mini.utils", { create_head_pose: createPose });
    return {
      "reachy_mini": mod("reachy_mini", { ReachyMini: nf("ReachyMini", null, function () { return makeRobot(it); }), utils: utils }),
      "reachy_mini.utils": utils,
      "numpy": mod("numpy", { pi: new Flt(Math.PI), deg2rad: mapNum("deg2rad", function (x) { return x * D2R; }), radians: mapNum("radians", function (x) { return x * D2R; }), rad2deg: mapNum("rad2deg", function (x) { return x / D2R; }),
        sin: mapNum("sin", Math.sin), cos: mapNum("cos", Math.cos), array: nf("array", [["object", REQ]], function (v) { return { k: "nd", a: v.a.map(function (x) { return seq(x) ? x.a.map(N) : N(x); }) }; }),
        linspace: nf("linspace", [["start", REQ], ["stop", REQ], ["num", 50]], function (a, b, n) { var o = []; for (var i = 0; i < n; i++) o.push(N(a) + (N(b) - N(a)) * i / Math.max(1, n - 1)); return { k: "nd", a: o }; }) }),
      "math": mod("math", { pi: new Flt(Math.PI), sin: F(Math.sin, "sin"), cos: F(Math.cos, "cos"), radians: F(function (x) { return x * D2R; }, "radians"), degrees: F(function (x) { return x / D2R; }, "degrees"), sqrt: F(Math.sqrt, "sqrt") }),
      "time": mod("time", { sleep: nf("sleep", [["seconds", REQ]], async function (s) { s = numArg(s, "seconds"); if (s < 0) fail("ValueError", "sleep length must be non-negative"); await it.wait(s * 1000); return null; }), time: nf("time", [], function () { return new Flt(Date.now() / 1000); }) }),
      "random": mod("random", { randint: nf("randint", [["a", REQ], ["b", REQ]], function (a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }), uniform: nf("uniform", [["a", REQ], ["b", REQ]], function (a, b) { return new Flt(N(a) + Math.random() * (N(b) - N(a))); }), choice: nf("choice", [["seq", REQ]], function (s) { return s.a[Math.floor(Math.random() * s.a.length)]; }) })
    };
  }

  /* ---- running code ---- */
  // opts: print(text), hasRobot (false for the system python3), onMove()
  function Python(opts) { this.o = opts; this.g = {}; this.ops = 0; this.stopped = false; this.line = 1; this.mods = modules(this); this.wake = null; }
  var P = Python.prototype;
  P.moved = function (big) { if (this.o.onMove) this.o.onMove(big); };
  P.stop = function () { this.stopped = true; R.stop(); if (this.wake) this.wake(); };
  P.wait = function (ms) { var it = this; return new Promise(function (ok) { var t = setTimeout(ok, ms); it.wake = function () { clearTimeout(t); ok(); }; }); };
  P.tick = async function () { if (this.stopped) throw STOP; if (++this.ops % 400 === 0) { await new Promise(function (ok) { setTimeout(ok, 0); }); if (this.stopped) throw STOP; } };
  P.builtins = {
    print: { k: "nf", n: "print", raw: true }, range: nf("range", null, function (a, b, c) {
      [].forEach.call(arguments, function (x) { if (typeof x !== "number") fail("TypeError", "'" + typeName(x) + "' object cannot be interpreted as an integer"); });
      if (c === 0) fail("ValueError", "range() arg 3 must not be zero");
      return b === undefined ? { k: "range", s: 0, e: a, d: 1 } : { k: "range", s: a, e: b, d: c || 1 }; }),
    len: nf("len", [["obj", REQ]], function (v) { if (typeof v === "string") return v.length; if (!seq(v)) fail("TypeError", "object of type '" + typeName(v) + "' has no len()"); return v.a.length; }),
    abs: nf("abs", [["x", REQ]], function (v) { return v instanceof Flt ? new Flt(Math.abs(v.v)) : Math.abs(v); }),
    round: nf("round", [["number", REQ], ["ndigits", null]], function (v, n) { return n === null ? Math.round(N(v)) : new Flt(+N(v).toFixed(n)); }),
    str: nf("str", [["object", ""]], function (v) { return str(v); }), int: nf("int", [["x", 0]], function (v) { return Math.trunc(typeof v === "string" ? +v : N(v)); }), float: nf("float", [["x", 0]], function (v) { return new Flt(typeof v === "string" ? +v : N(v)); }),
    type: nf("type", [["object", REQ]], function (v) { return { k: "obj", cls: "class '" + typeName(v) + "'", at: {} }; }),
    help: nf("help", null, function () { fail("NotImplementedError", "help() works in real Python, but this practice version does not include it"); }),
    exit: nf("exit", null, function () { throw EXIT; }), quit: nf("quit", null, function () { throw EXIT; })
  };
  P.get = function (n, env) {
    if (env && Object.prototype.hasOwnProperty.call(env, n)) return env[n];
    if (Object.prototype.hasOwnProperty.call(this.g, n)) return this.g[n];
    if (Object.prototype.hasOwnProperty.call(this.builtins, n)) return this.builtins[n];
    fail("NameError", "name '" + n + "' is not defined");
  };
  P.attr = function (o, n) {
    if (o && o.at && Object.prototype.hasOwnProperty.call(o.at, n)) return o.at[n];
    if (o && o.k === "list" && n === "append") return nf("append", [["object", REQ]], function (v) { o.a.push(v); return null; });
    if (o && o.cls === "ReachyMini" && REAL_ONLY.indexOf(n) >= 0) fail("NotImplementedError", n + " works on a real Reachy Mini, but this practice version does not include it");
    if (o && o.k === "mod") fail("AttributeError", "module '" + o.n + "' has no attribute '" + n + "'");
    fail("AttributeError", "'" + typeName(o) + "' object has no attribute '" + n + "'");
  };
  function binop(o, a, b) {
    if (o === "+" && typeof a === "string" && typeof b === "string") return a + b;
    if (o === "+" && seq(a) && a.k !== "nd" && b && a.k === b.k) return { k: a.k, a: a.a.concat(b.a) };
    if (o === "*" && typeof a === "string" && typeof b === "number") return a.repeat(Math.max(0, b));
    if ((a && a.k === "nd") || (b && b.k === "nd")) {
      var f = function (x, y) { return Array.isArray(x) ? x.map(function (v, i) { return f(v, Array.isArray(y) ? y[i] : y); }) : Array.isArray(y) ? y.map(function (v) { return f(x, v); }) : N(binop(o, new Flt(N(x)), new Flt(N(y)))); };
      return { k: "nd", a: f(seq(a) ? a.a : a, seq(b) ? b.a : b) };
    }
    if (!isNum(a) || !isNum(b)) fail("TypeError", "unsupported operand type(s) for " + o + ": '" + typeName(a) + "' and '" + typeName(b) + "'");
    var x = N(a), y = N(b), isF = a instanceof Flt || b instanceof Flt, np = (a && a.np) || (b && b.np), r;
    if ((o === "/" || o === "//" || o === "%") && y === 0) fail("ZeroDivisionError", "division by zero");
    if (o === "+") r = x + y; else if (o === "-") r = x - y; else if (o === "*") r = x * y; else if (o === "/") { r = x / y; isF = true; }
    else if (o === "//") r = Math.floor(x / y); else if (o === "%") r = x - y * Math.floor(x / y); else { r = Math.pow(x, y); if (y < 0) isF = true; }
    return isF ? new Flt(r, np) : r;
  }
  function same(a, b) { return isNum(a) && isNum(b) ? N(a) === N(b) : seq(a) && seq(b) ? a.a.length === b.a.length && a.a.every(function (v, i) { return same(v, b.a[i]); }) : a === b; }
  P.ev = async function (n, env) {
    var it = this, a, b, i;
    switch (n.e) {
      case "lit": return n.v;
      case "id": return this.get(n.n, env);
      case "list": case "tuple": a = []; for (i = 0; i < n.a.length; i++) a.push(await this.ev(n.a[i], env)); return { k: n.e, a: a };
      case "neg": a = await this.ev(n.a, env); if (a && a.k === "nd") return binop("*", a, -1); if (!isNum(a)) fail("TypeError", "bad operand type for unary -: '" + typeName(a) + "'"); return a instanceof Flt ? new Flt(-a.v, a.np) : -a;
      case "not": return !truth(await this.ev(n.a, env));
      case "or": a = await this.ev(n.a, env); return truth(a) ? a : this.ev(n.b, env);
      case "and": a = await this.ev(n.a, env); return truth(a) ? this.ev(n.b, env) : a;
      case "tern": return this.ev(truth(await this.ev(n.c, env)) ? n.a : n.b, env);
      case "bin": a = await this.ev(n.a, env); return binop(n.o, a, await this.ev(n.b, env));
      case "cmp":
        a = await this.ev(n.a, env);
        for (i = 0; i < n.p.length; i++) {
          b = await this.ev(n.p[i][1], env); var o = n.p[i][0], r;
          if (o === "==") r = same(a, b); else if (o === "!=") r = !same(a, b); else if (o === "is") r = a === b; else if (o === "is not") r = a !== b;
          else if (o === "in") r = typeof b === "string" ? b.indexOf(a) >= 0 : seq(b) && b.a.some(function (v) { return same(v, a); });
          else { if (!isNum(a) || !isNum(b)) fail("TypeError", "'" + o + "' not supported between instances of '" + typeName(a) + "' and '" + typeName(b) + "'"); var x = N(a), y = N(b); r = o === "<" ? x < y : o === ">" ? x > y : o === "<=" ? x <= y : x >= y; }
          if (!r) return false; a = b;
        }
        return true;
      case "attr": return this.attr(await this.ev(n.a, env), n.n);
      case "sub":
        a = await this.ev(n.a, env); i = await this.ev(n.i, env); b = typeof a === "string" ? a : seq(a) ? a.a : fail("TypeError", "'" + typeName(a) + "' object is not subscriptable");
        if (typeof i !== "number") fail("TypeError", "indices must be integers"); if (i < 0) i += b.length; if (i < 0 || i >= b.length) fail("IndexError", typeName(a) + " index out of range");
        return a.k === "nd" ? (Array.isArray(b[i]) ? { k: "nd", a: b[i] } : new Flt(N(b[i]), true)) : b[i];
      case "fstr": a = ""; for (i = 0; i < n.a.length; i++) a += str(await this.ev(n.a[i], env)); return a;
      case "fmt": a = await this.ev(n.a, env); return n.d && n.d[0] === "." ? N(a).toFixed(+n.d.slice(1)) : a;
      case "call":
        var f = await this.ev(n.f, env), args = [], kw = [];
        for (i = 0; i < n.a.length; i++) args.push(await this.ev(n.a[i], env));
        for (i = 0; i < n.k.length; i++) kw.push([n.k[i][0], await this.ev(n.k[i][1], env)]);
        await this.tick();
        if (f && f.raw) { this.o.print(args.map(str).join(" ")); return null; }
        if (f && f.k === "nf") { b = await f.fn.apply(null, bind(f, args, kw)); if (it.stopped) throw STOP; return b === undefined ? null : b; }
        if (f && f.k === "fn") {
          var loc = {}; bind(f, args, kw).forEach(function (v, j) { loc[f.p[j][0]] = v; });
          if ((this.depth = (this.depth || 0) + 1) > 200) { this.depth = 0; fail("RecursionError", "maximum recursion depth exceeded"); }
          b = await this.run(f.b, loc); this.depth--; return b && b.ret !== undefined ? b.ret : null;
        }
        fail("TypeError", "'" + typeName(f) + "' object is not callable");
    }
  };
  P.assign = function (names, v, env) {
    var t = env || this.g;
    if (names.length === 1) { t[names[0]] = v; return; }
    if (!seq(v)) fail("TypeError", "cannot unpack non-iterable " + typeName(v) + " object");
    if (v.a.length !== names.length) fail("ValueError", v.a.length < names.length ? "not enough values to unpack (expected " + names.length + ", got " + v.a.length + ")" : "too many values to unpack (expected " + names.length + ")");
    names.forEach(function (n, i) { t[n] = v.a[i]; });
  };
  P.module = function (n) {
    if (/^reachy_mini/.test(n) && this.o.hasRobot === false) fail("ModuleNotFoundError", "No module named 'reachy_mini'");
    if (n === "numpy" && this.o.hasRobot === false) fail("ModuleNotFoundError", "No module named 'numpy'");
    return this.mods[n] || fail("ModuleNotFoundError", "No module named '" + n + "'");
  };
  P.run = async function (body, env, echo) {
    for (var i = 0; i < body.length; i++) {
      var s = body[i], v, r, k; this.line = s.l; await this.tick();
      switch (s.s) {
        case "expr": v = await this.ev(s.e, env); if (echo && v !== null) this.o.print(repr(v)); break;
        case "set": this.assign(s.v, await this.ev(s.e, env), env); break;
        case "import": for (k = 0; k < s.m.length; k++) { v = this.module(s.m[k][0]); (env || this.g)[s.m[k][1] || s.m[k][0].split(".")[0]] = s.m[k][1] ? v : this.module(s.m[k][0].split(".")[0]); } break;
        case "from": v = this.module(s.m); for (k = 0; k < s.n.length; k++) { if (!Object.prototype.hasOwnProperty.call(v.at, s.n[k][0])) fail("ImportError", "cannot import name '" + s.n[k][0] + "' from '" + s.m + "'"); (env || this.g)[s.n[k][1] || s.n[k][0]] = v.at[s.n[k][0]]; } break;
        case "def": var ps = []; for (k = 0; k < s.a.length; k++) ps.push([s.a[k][0], s.a[k][1] ? await this.ev(s.a[k][1], env) : REQ]); (env || this.g)[s.n] = { k: "fn", n: s.n, p: ps, b: s.b }; break;
        case "if": r = await this.run(truth(await this.ev(s.c, env)) ? s.b : s.o, env, echo); if (r) return r; break;
        case "while": while (truth(await this.ev(s.c, env))) { await this.tick(); r = await this.run(s.b, env, echo); if (r === BREAK) break; if (r && r !== CONT) return r; } break;
        case "for":
          v = await this.ev(s.it, env); var n, at;
          if (v && v.k === "range") { n = Math.max(0, Math.ceil((v.e - v.s) / v.d)); at = function (j) { return v.s + j * v.d; }; }
          else if (typeof v === "string") { n = v.length; at = function (j) { return v[j]; }; }
          else if (seq(v)) { n = v.a.length; at = function (j) { var x = v.a[j]; return v.k === "nd" ? (Array.isArray(x) ? { k: "nd", a: x } : new Flt(N(x), true)) : x; }; }
          else fail("TypeError", "'" + typeName(v) + "' object is not iterable");
          for (k = 0; k < n; k++) { await this.tick(); this.assign(s.v, at(k), env); r = await this.run(s.b, env, echo); if (r === BREAK) break; if (r && r !== CONT) return r; }
          break;
        case "with": v = await this.ev(s.c, env); if (!v || v.cls !== "ReachyMini") fail("TypeError", "'" + typeName(v) + "' object does not support the context manager protocol"); if (s.v) (env || this.g)[s.v] = v; r = await this.run(s.b, env, echo); if (r) return r; break;
        case "return": return { ret: s.e ? await this.ev(s.e, env) : null };
        case "break": return BREAK;
        case "continue": return CONT;
      }
    }
  };
  // returns {ok, exit, err}. Never throws.
  P.exec = async function (src, file, echo) {
    this.stopped = false; this.depth = 0;
    var lines = src.split("\n"), ast;
    try { ast = parse(src); } catch (e) {
      if (!(e instanceof PyErr)) throw e;
      this.o.print('  File "' + file + '", line ' + e.line + "\n    " + (lines[e.line - 1] || "").trim() + "\n" + e.type + ": " + e.msg, "err"); return { ok: false, err: e };
    }
    try { await this.run(ast, null, echo); return { ok: true }; } catch (e) {
      if (e === EXIT) return { ok: true, exit: true };
      if (e === STOP) { this.o.print('Traceback (most recent call last):\n  File "' + file + '", line ' + this.line + ", in <module>\nKeyboardInterrupt", "err"); return { ok: false, stopped: true }; }
      if (!(e instanceof PyErr)) throw e;
      this.o.print('Traceback (most recent call last):\n  File "' + file + '", line ' + this.line + ", in <module>\n" + (echo ? "" : "    " + (lines[this.line - 1] || "").trim() + "\n") + e.type + ": " + e.msg, "err"); return { ok: false, err: e };
    }
  };
  // does the interactive prompt need more lines?
  Python.incomplete = function (src) {
    var ls = src.split("\n");
    try { tokenize(src); } catch (e) { if (e.more) return true; }
    return /^(for|while|if|def|with|elif|else|try|class)\b/.test(src) && ls[ls.length - 1].trim() !== "" && (ls.length > 1 || /:\s*(#.*)?$/.test(src) || /:/.test(src));
  };
  window.ReachyPython = Python;
})();
