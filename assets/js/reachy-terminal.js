/* Practice terminal and the 25-command guide. Everything runs in the page; nothing is sent anywhere. */
(function () {
  "use strict";
  var R = window.ReachyRobot, $ = function (id) { return document.getElementById(id); };
  var PY = "/venvs/apps_venv/bin/python", API = "http://localhost:8000/api/";
  var mac = /Mac|iPhone|iPad/.test(navigator.platform || "");
  var LOCAL = mac ? "you@MacBook ~ % " : "PS C:\\Users\\you> ", ROBOT = "pollen@reachy-mini:~ $ ";
  var NOD = "from reachy_mini import ReachyMini\nfrom reachy_mini.utils import create_head_pose\n\nwith ReachyMini() as mini:\n    # Start from a level head, facing straight ahead\n    mini.goto_target(head=create_head_pose(), duration=1.0)\n    # Nod three times\n    for i in range(3):\n        mini.goto_target(head=create_head_pose(pitch=15, degrees=True), duration=0.5)\n        mini.goto_target(head=create_head_pose(pitch=0, degrees=True), duration=0.5)";

  /* ---- the 25 commands ----  at: where the command belongs, done: how we know it ran */
  var py = function (re) { return function (e) { return e.at === "python" && e.ok && re.test(e.line); }; };
  var STEPS = [
    ["Connect to the robot"],
    { t: "Ask your computer its name", at: "local", c: "hostname", w: "A practice command. The computer that hears it answers with its own name.", done: function (e) { return e.at === "local" && e.line === "hostname"; } },
    { t: "Open a session with the robot", at: "local", c: "ssh pollen@reachy-mini.local", w: "SSH connects your computer to the small computer inside the robot. “pollen” is the account name and “reachy-mini.local” is the robot's name on the Wi-Fi.", done: function (e) { return e.id === "ssh"; } },
    { t: "Trust this robot", at: "confirm", c: "yes", w: "The first time you connect, your computer asks whether you recognize the robot.", done: function (e) { return e.id === "trust"; } },
    { t: "Enter the practice password", at: "password", c: "practice", w: "Paste it once and press Enter, even though nothing appears. Terminals hide passwords. Use this practice password only, and keep your own passwords out of this window.", done: function (e) { return e.id === "login"; } },
    ["Get ready to program"],
    { t: "Ask the same question again", at: "robot", c: "hostname", w: "The prompt changed, so the robot is the one listening now. Compare this answer with your first one.", done: function (e) { return e.at === "robot" && e.line === "hostname"; } },
    { t: "Pause the conversation app", at: "robot", c: "curl -s -X POST " + API + "apps/stop-current-app", w: "The robot normally runs an app that lets it talk and look around. Pausing it keeps the app from moving the head while your code does. The answer “null” means nothing is running.", done: function (e) { return e.id === "stop-app"; } },
    { t: "Start Python", at: "robot", c: PY, w: "This opens Python on the robot. The prompt becomes >>> and each line you enter runs right away.", done: function (e) { return e.id === "python"; } },
    { t: "Bring in the robot's tools", at: "python", c: "from reachy_mini import ReachyMini\nfrom reachy_mini.utils import create_head_pose\nimport numpy as np", w: "Imports borrow code someone else wrote. The first two lines come from Pollen Robotics, who make the robot. NumPy helps with angles. Python prints nothing when an import works.", done: py(/^import numpy as np/) },
    { t: "Take control of the robot", at: "python", c: "mini = ReachyMini()", w: "This connects your code to the robot and gives it the short name “mini”.", done: py(/^mini\s*=\s*ReachyMini\(/) },
    ["Make it move"],
    { t: "Look up and tilt", at: "python", c: "mini.goto_target(head=create_head_pose(z=10, roll=15, degrees=True, mm=True), duration=1.0)", w: "“z” raises the head 10 millimeters and “roll” tilts it 15 degrees. The move takes one second.", y: "Change roll=15 to roll=-15. Predict which way the head will tilt, then run it.", done: py(/goto_target\(.*roll=/) },
    { t: "Turn the head", at: "python", c: "mini.goto_target(head=create_head_pose(yaw=30, degrees=True), duration=1.0)", w: "“yaw” turns the head like shaking “no.” A positive number turns it toward the robot's own left.", y: "Try yaw=100. The head can sit only 65 degrees away from the body, so watch what the body does.", done: py(/goto_target\(head=create_head_pose\(yaw=(?!.*body_yaw)/) },
    { t: "Nod", at: "python", c: "mini.goto_target(head=create_head_pose(pitch=15, degrees=True), duration=0.5)", w: "“pitch” nods the head forward or back.", y: "Try pitch=90. The robot's limit is 40 degrees. Check the numbers under the robot to see where it stopped.", done: py(/goto_target\(.*pitch=/) },
    { t: "Spread the antennas", at: "python", c: "mini.goto_target(head=create_head_pose(), antennas=np.deg2rad([-45, 45]), duration=1.0)", w: "The two numbers are the right antenna, then the left. Antennas use radians, so np.deg2rad converts the degrees for you.", y: "Swap the signs to [45, -45]. What shape do you expect?", done: py(/antennas=np\.deg2rad\(\[\s*-?\d+\s*,\s*-?\d+\s*\]\)(?!.*body_yaw)/) },
    { t: "Turn the body", at: "python", c: "mini.goto_target(head=create_head_pose(yaw=30, degrees=True), body_yaw=np.deg2rad(30), duration=1.5)", w: "The body has its own motor. Here the head and body turn together.", y: "Set yaw=-30 and keep the body at 30. The head and body now turn in opposite directions.", done: py(/body_yaw=np\.deg2rad\((?!.*antennas)/) },
    { t: "Look at a spot in the room", at: "python", c: "mini.look_at_world(x=0.5, y=-0.3, z=0.2, duration=1.0)", w: "You give a place in meters: half a meter ahead, 0.3 to the robot's right, 0.2 up. The robot works out the angles and prints them as a grid of numbers called a pose.", y: "Change z=0.2 to z=-0.2 and see where it looks.", done: py(/look_at_world\(/) },
    { t: "Move like a cartoon", at: "python", c: "mini.goto_target(head=create_head_pose(yaw=30, degrees=True), antennas=np.deg2rad([30, -30]), duration=1.5, method=\"cartoon\")", w: "“method” sets the style of the move. In the “cartoon” style, the robot winds up backward, swings a little past the target, then settles, like a character in an animated film.", y: "Run command 15 again, then run this one with method=\"linear\". The wind-up and the extra swing disappear.", done: py(/method\s*=/) },
    { t: "Return to center", at: "python", c: "mini.goto_target(head=create_head_pose(), antennas=np.deg2rad([0, 0]), body_yaw=0, duration=1.0)", w: "This levels the head, stands the antennas up and faces the body forward. It is a good way to begin or end any program.", done: py(/body_yaw=0\b/) },
    { t: "Put the robot to sleep", at: "python", c: "mini.goto_sleep()", w: "One short command can hold a whole routine. This one lowers the head and folds the antennas.", done: py(/goto_sleep\(/) },
    { t: "Wake it up", at: "python", c: "mini.wake_up()", w: "The head rises, the robot plays its wake-up sound and it gives a quick tilt.", done: py(/wake_up\(/) },
    { t: "Leave Python", at: "python", c: "exit()", w: "This closes Python and returns you to the robot's own prompt.", done: function (e) { return e.id === "exit-python"; } },
    ["Write a program"],
    { t: "Save a program on the robot", at: "robot", c: "cat > nod_loop.py << 'EOF'\n" + NOD + "\nEOF", w: "This creates a file called nod_loop.py. Everything between the first line and EOF goes into the file. The “for” line repeats the nod three times.", done: function (e) { return e.id === "wrote"; } },
    { t: "Read the file back", at: "robot", c: "cat nod_loop.py", w: "“cat” prints a file to the screen. This shows the program you saved in command 21, so you can check it before you run it.", done: function (e) { return e.id === "read"; } },
    { t: "Run your program", at: "robot", c: PY + " nod_loop.py", w: "Python carries out the file from top to bottom.", y: "Go back to command 21, change range(3) to range(5) in the terminal before you press Enter, then run the program again.", done: function (e) { return e.id === "ran" && e.ok; } },
    ["Finish up"],
    { t: "Restart the conversation app", at: "robot", c: "curl -s -X POST " + API + "apps/start-app/reachy_mini_conversation_app", w: "“starting” means it worked. The app wakes the robot if it is asleep, and the antennas begin to sway. A real robot would also start listening and talking.", done: function (e) { return e.id === "start-app"; } },
    { t: "Close the session", at: "robot", c: "exit", w: "This ends your connection to the robot. Your own computer is listening again.", done: function (e) { return e.id === "logout"; } }
  ];
  var LIST = STEPS.filter(function (s) { return !Array.isArray(s); });
  LIST.forEach(function (s, i) { s.n = i + 1; });

  /* ---- terminal ---- */
  var out = $("tr-out"), inp = $("tr-in"), prm = $("tr-prompt"), row = $("tr-row"), scr = $("tr-screen");
  var mode, files, trusted, power, app, py3, buf, doc, queue = [], busy = false, hist = [], hi = 0, abort = null, epoch = 0, tries = 0;

  function print(text, cls) {
    var d = document.createElement("div"); if (cls) d.className = "tr-" + cls; d.textContent = text === "" ? "\u00a0" : text;
    out.appendChild(d); while (out.childNodes.length > 600) out.removeChild(out.firstChild); scr.scrollTop = scr.scrollHeight;
  }
  var PROMPT = { local: LOCAL, robot: ROBOT, python: ">>> ", more: "... ", doc: "> ", password: "pollen@reachy-mini.local's password: ", confirm: "Are you sure you want to continue connecting (yes/no)? " };
  function shown() { return mode === "python" && buf ? PROMPT.more : PROMPT[mode]; }
  function setMode(m) { mode = m; refresh(); }
  function refresh() {
    prm.textContent = shown(); row.classList.toggle("is-busy", busy); inp.classList.toggle("is-secret", mode === "password");
    var where = mode === "local" || mode === "confirm" || mode === "password" ? "your computer" : mode === "python" ? "Python, on the robot" : "the robot";
    $("tr-where").textContent = where; $("tr-stop").hidden = !busy; checkPlace(); fit(); secretNote();
  }
  function fit() { inp.style.height = "auto"; inp.style.height = inp.scrollHeight + "px"; scr.scrollTop = scr.scrollHeight; }
  function secretNote() {
    var on = mode === "password" && !busy, n = $("tr-secret"); n.hidden = !on;
    if (on) n.textContent = inp.value ? "Your password is in there, hidden. Press Enter." : "Paste or type the password here. You will not see it appear.";
  }
  function inView() {                              // bring the robot and terminal row back on screen
    var t = $("tr-term").getBoundingClientRect(), lab = $("tr-lab").getBoundingClientRect(), r = $("tr-robot").getBoundingClientRect(), side = r.right <= t.left + 1;
    var head = 76, top = side ? t.top : t.top - r.height - 12, d = 0;
    if (side && lab.height <= innerHeight - head) { if (lab.top < head - 4 || lab.bottom > innerHeight) d = lab.top - head; }
    else if (t.bottom > innerHeight) d = Math.min(t.bottom - innerHeight + 8, Math.max(0, top - head));
    else if (top < head) d = top - head;
    if (Math.abs(d) > 2) window.scrollBy({ top: d, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }
  function hint(t) { $("tr-hint").textContent = t || ""; $("tr-hint").hidden = !t; }
  function wait(ms) { return new Promise(function (ok) { var t = setTimeout(ok, ms); abort = function () { clearTimeout(t); ok(); }; }); }

  function send(text) {
    if (busy) return;
    if (mode !== "password" && text.trim()) { hist.push(text); } hi = hist.length;
    hint(""); inView(); queue = queue.concat(text.replace(/\r/g, "").replace(/\u00a0/g, " ").split("\n")); inp.value = ""; pump();
  }
  async function pump() {
    if (busy) return; busy = true; var me = epoch;
    while (queue.length) {
      var line = queue.shift(), at = mode;
      print(shown() + (mode === "password" ? "" : line)); refresh();
      try { await handle(line, at); } catch (err) { console.error(err); print("The practice terminal hit a problem of its own. Use Start over to reset it.", "err"); }
      if (me !== epoch) return;
      abort = null;
    }
    busy = false; refresh(); if (document.activeElement === document.body || row.contains(document.activeElement)) inp.focus({ preventScroll: true });
  }
  function interrupt() {
    queue = []; if (busy) { if (py3) py3.stop(); if (abort) abort(); return; }
    print(shown() + (mode === "password" ? "" : inp.value) + "^C"); inp.value = ""; buf = ""; doc = null;
    if (mode === "python") print("KeyboardInterrupt", "err");
    if (mode === "doc") mode = "robot"; if (mode === "password" || mode === "confirm") mode = "local"; refresh();
  }
  function event(e) { LIST.forEach(function (s) { if (s.done(e)) complete(s); }); }

  async function handle(line, at) {
    if (at === "doc") {
      if (line === doc.end) { files[doc.name] = doc.lines.join("\n"); mode = "robot"; event({ id: "wrote", name: doc.name }); doc = null; } else doc.lines.push(line); return;
    }
    if (at === "python") return repl(line);
    var cmd = line.trim(); if (!cmd && at !== "confirm" && at !== "password") return;
    if (at === "confirm") {
      if (cmd === "yes") { trusted = true; print("Warning: Permanently added 'reachy-mini.local' to the list of known hosts."); mode = "password"; event({ id: "trust" }); }
      else if (cmd === "no") { print("Host key verification failed."); mode = "local"; } else print("Please type 'yes' or 'no'."); return;
    }
    if (at === "password") {
      await wait(500);
      if (cmd === "practice") { tries = 0; print("Linux reachy-mini aarch64\nWelcome to the practice robot."); mode = "robot"; event({ id: "login" }); }
      else if (++tries >= 3) { tries = 0; print("pollen@reachy-mini.local: Permission denied (publickey,password).", "err"); mode = "local"; hint("Three wrong passwords end the attempt. Run the ssh command again. The practice password is: practice"); }
      else { print("Permission denied, please try again.", "err"); hint("The password was wrong. Type it again: practice. Remember that nothing shows while you type."); }
      return;
    }
    return at === "local" ? local(cmd) : robot(cmd);
  }

  async function local(c) {
    var w = c.split(/\s+/);
    if (c === "hostname") { print(mac ? "MacBook.local" : "MY-COMPUTER"); return event({ at: "local", line: c }); }
    if (/^(clear|cls)$/.test(c)) { out.textContent = ""; return; }
    if (w[0] === "ssh") {
      var host = w[w.length - 1]; if (w.length < 2) return print("usage: ssh [user@]hostname", "err");
      await wait(700);
      if (!/@reachy-mini(\.local)?$/.test(host) && host !== "reachy-mini.local" || !power) {
        print("ssh: Could not resolve hostname " + host.split("@").pop() + ": No such host is known.", "err");
        return hint(power ? "Your computer cannot find a robot by that name. Check the spelling: reachy-mini.local" : "The robot is off. Use Start over to turn it back on.");
      }
      if (!/^pollen@/.test(host)) { print(host + ": Permission denied (publickey,password).", "err"); return hint("The robot's account name is pollen, so the address starts with pollen@"); }
      event({ id: "ssh" });
      if (!trusted) { print("The authenticity of host 'reachy-mini.local' can't be established.\nThis is the first time this computer has met the robot."); mode = "confirm"; } else mode = "password";
      return;
    }
    if (c === "exit") return hint("A real terminal window would close here. This one stays open for you.");
    if (w[0] === "sudo") { print(mac ? "sudo: a password is required" : "Sudo is disabled on this machine.", "err"); return hint("This command ran on your own computer. Connect to the robot with ssh first, then run it there."); }
    print(mac ? "zsh: command not found: " + w[0] : w[0] + ": The term '" + w[0] + "' is not recognized as a name of a cmdlet, function, script file, or executable program.", "err");
    hint(/^(curl|cat|\/venvs|python|mini|from|import)/.test(c) ? "That command is meant for the robot, and your own computer is listening. Connect first with: ssh pollen@reachy-mini.local" : "This practice computer knows two commands: hostname and ssh pollen@reachy-mini.local");
  }

  function newPy(hasRobot) { return new ReachyPython({ print: print, hasRobot: hasRobot, onMove: function (big) { if (big) hint(big); else if (app) hint("The conversation app is still running. On a real robot it would compete with your code for the head. Pause it with command 6."); if (!R.status().motors) hint("The motors are off, so the robot accepts the command and stays limp. Turn them on with: curl -s -X POST " + API + "motors/set_mode/enabled"); } }); }
  function status(state) { return { info: { name: "reachy_mini_conversation_app", source_kind: "installed" }, state: state, error: null }; }

  function noFile(n) { return n === "nod_loop.py" ? "You have not saved nod_loop.py yet. Run command 21 first, then try this again." : "There is no file by that name. Type ls to see your files."; }

  async function robot(c) {
    var m, w = c.split(/\s+/);
    if ((m = c.match(/^cat\s*>\s*([\w.\-]+)\s*<<-?\s*(['"]?)(\w+)\2$/))) { doc = { name: m[1], end: m[3], lines: [] }; mode = "doc"; return; }
    if (c === "hostname") { print("reachy-mini"); return event({ at: "robot", line: c }); }
    if (c === "whoami") return print("pollen");
    if (c === "pwd") return print("/home/pollen");
    if (c === "clear") { out.textContent = ""; return; }
    if (w[0] === "echo") return print(c.slice(5).replace(/^(['"])(.*)\1$/, "$2"));
    if (w[0] === "ls") { var f = Object.keys(files).sort(); if (f.length) print(f.join("  ")); else hint("The folder is empty. Command 21 saves a program here."); return; }
    if (w[0] === "cat" || w[0] === "rm") {
      if (w.length < 2) return print(w[0] + ": missing file name", "err");
      w.slice(1).forEach(function (n) {
        if (!Object.prototype.hasOwnProperty.call(files, n)) { print(w[0] + ": " + n + ": No such file or directory", "err"); hint(noFile(n)); }
        else if (w[0] === "rm") delete files[n]; else { print(files[n]); event({ id: "read" }); }
      }); return;
    }
    if (w[0] === "exit" || w[0] === "logout") { print("logout\nConnection to reachy-mini.local closed."); mode = "local"; return event({ id: "logout" }); }
    if (w[0] === PY || w[0] === PY + "3" || w[0] === "python3" || w[0] === "python") {
      var good = w[0].indexOf("/venvs") === 0; py3 = newPy(good);
      if (!w[1]) { print("Python 3 (practice version)\nType exit() to leave."); mode = "python"; buf = ""; if (good) event({ id: "python" }); else hint("This is the robot's plain Python, which does not have the reachy_mini package. Type exit() and use the full path: " + PY); return; }
      if (!Object.prototype.hasOwnProperty.call(files, w[1])) { print(w[0] + ": can't open file '/home/pollen/" + w[1] + "': [Errno 2] No such file or directory", "err"); py3 = null; return hint(noFile(w[1])); }
      var r = await py3.exec(files[w[1]], "/home/pollen/" + w[1], false); py3 = null;
      event({ id: "ran", ok: r.ok }); return explain(r);
    }
    if (w[0] === "curl") return curl(c);
    if (/^https?:/.test(c)) { print("bash: " + c + ": No such file or directory", "err"); return hint("The first word of the command is missing. Put curl -s -X POST in front of the address."); }
    if (c === "sudo systemctl restart reachy-mini-daemon") { await wait(1800); app = false; R.setMotors(true); R.setChat(false); return hint("The robot's main software restarted. Bring the conversation app back with command 24."); }
    if (c === "sudo reboot" || c === "sudo shutdown -h now") {
      var alive = epoch; print("client_loop: send disconnect: Connection reset"); mode = "local"; refresh(); R.setMotors(true); R.setChat(false); app = false;
      await R.goToSleep(function () { return alive === epoch; }); if (alive !== epoch) return;
      if (c === "sudo reboot") { await wait(1500); if (alive !== epoch) return; await R.wakeUp(function () { return alive === epoch; }); if (alive !== epoch) return; app = true; R.setChat(true); hint("The robot restarted and your session closed. Connect again with ssh."); }
      else { power = false; hint("The robot is off. Use Start over to turn it back on."); } return;
    }
    if (w[0] === "sudo") { print("sudo: " + (w[1] || "") + ": command not found", "err"); return hint("This practice robot knows sudo reboot, sudo shutdown -h now and sudo systemctl restart reachy-mini-daemon."); }
    if (/^(from|import|mini|print|for|with|def)\b/.test(c)) { print("bash: " + w[0] + ": command not found", "err"); return hint("That is Python code, and the robot's terminal is listening. Start Python first with: " + PY); }
    print("bash: " + w[0] + ": command not found", "err");
    hint("This practice robot knows: hostname, ls, cat, rm, echo, whoami, pwd, clear, curl, " + PY + " and exit.");
  }
  async function curl(c) {
    var u = (c.match(/https?:\/\/[^\s|'"]+/) || [""])[0], post = /-X\s*POST/.test(c), pretty = /\|\s*python3 -m json\.tool\s*$/.test(c), p = u.indexOf(API) === 0 ? u.slice(API.length) : null, m;
    await wait(250);
    var say = function (o) { print(pretty ? JSON.stringify(o, null, 4) : JSON.stringify(o)); };
    if (p === null) { print("curl: (6) Could not resolve host", "err"); return hint("This practice robot answers only addresses that start with " + API); }
    var need = function (v) { if (post === v) return true; say({ detail: "Method Not Allowed" }); hint(v ? "This address needs -X POST, which tells the robot to do something." : "This address only reports information, so leave out -X POST."); return false; };
    if (p === "apps/stop-current-app") { if (!need(true)) return; app = false; R.setChat(false); say(null); return event({ id: "stop-app" }); }
    if ((m = p.match(/^apps\/start-app\/(.+)$/))) {
      if (!need(true)) return; if (m[1] !== "reachy_mini_conversation_app") { say({ detail: "App '" + m[1] + "' is not installed" }); return; }
      app = true; R.setMotors(true); say(status("starting")); event({ id: "start-app" });
      var me = epoch, go = function () { return me === epoch && app; };   // like the real app: wake up if asleep, settle, then breathe
      (async function () { if (R.asleep()) await R.wakeUp(go); else await R.neutral(); if (go()) R.setChat(true); })(); return;
    }
    if (p === "apps/current-app-status") { if (need(false)) say(app ? status("running") : null); return; }
    if ((m = p.match(/^motors\/set_mode\/(enabled|disabled)$/))) { if (!need(true)) return; R.setMotors(m[1] === "enabled"); say({ status: "motors changed to " + m[1] + " mode" }); return; }
    say({ detail: "Not Found" });
  }

  async function repl(line) {
    if (!buf && /^\s*(exit|quit)\s*$/.test(line)) return print("Use " + line.trim() + "() or Ctrl-D (i.e. EOF) to exit");
    var src = buf ? buf + "\n" + line : line; if (!src.trim()) { buf = ""; return; }
    if (ReachyPython.incomplete(src)) { buf = src; return; }
    buf = ""; var before = JSON.stringify(R.status()), r = await py3.exec(src, "<stdin>", true);
    if (r.exit) { mode = "robot"; py3 = null; return event({ id: "exit-python" }); }
    event({ at: "python", line: src.trim(), ok: r.ok }); explain(r, src);
    if (r.ok && /^mini\.(goto_target|look_at_world)\(/.test(src.trim()) && R.status().motors && $("tr-hint").hidden && JSON.stringify(R.status()) === before) hint("The command worked. The robot was already in that position, so it had nowhere to go. Change a number to see it move.");
  }
  function explain(r, src) {
    var e = r.err; if (!e) return;
    if (/^(cat|curl|ls|hostname|exit|ssh|\/venvs)\b/.test(String(src || "").trim()) || /^\/venvs/.test(src || "")) return hint("That is a command for the robot's terminal, and Python is listening. Leave Python with command 20, exit(), then try it again.");
    var n = (e.msg.match(/name '(\w+)'/) || [])[1];
    if (e.type === "NameError") hint(/^(mini|ReachyMini|create_head_pose|np)$/.test(n) ? "Python has not met “" + n + "” yet. Run command " + (n === "mini" ? 9 : 8) + " first, then try again." : "Python does not know the word “" + n + "”. Check the spelling, including capital letters.");
    else if (e.type === "ModuleNotFoundError") hint(/reachy_mini|numpy/.test(e.msg) ? "You used the robot's plain Python. Start it with the full path: " + PY : "That package is not on this practice robot.");
    else if (e.type === "IndentationError") hint("The spaces at the start of a line tell Python which lines belong together. Copy the block again so the spaces come with it.");
    else if (e.type === "SyntaxError") hint("Python could not read that line. Look for a missing comma, quotation mark or parenthesis.");
    else if (e.type === "TypeError" && /keyword/.test(e.msg)) hint("The command does not have a setting by that name. Check the spelling.");
  }

  /* ---- guide ---- */
  var now = 0, done = {};
  var PLACE = { local: "your computer", confirm: "the yes/no question", password: "the password prompt", robot: "the robot", python: "Python" };
  function group(k) { var g = ""; for (var i = 0; i < STEPS.length; i++) { if (Array.isArray(STEPS[i])) g = STEPS[i][0]; else if (STEPS[i] === LIST[k]) return g; } }
  function card() {
    var s = LIST[now], ok = !!done[s.n];
    $("tr-count").textContent = "Command " + s.n + " of " + LIST.length + " · " + group(now); $("tr-title").textContent = s.t; $("tr-what").textContent = s.w; $("tr-code").textContent = s.c;
    $("tr-try").hidden = !(ok && s.y); $("tr-try-text").textContent = s.y || "";
    $("tr-done").hidden = !ok; $("tr-prev").disabled = now === 0; $("tr-next").disabled = now === LIST.length - 1; $("tr-next").classList.toggle("is-ready", ok); $("tr-next").textContent = ok || now === LIST.length - 1 ? "Next" : "Skip";
    $("tr-copy").disabled = $("tr-put").disabled = ok; $("tr-go").hidden = $("tr-next2").hidden = !ok || now === LIST.length - 1;
    var miss = LIST.filter(function (x) { return !done[x.n] && (x.n < s.n || (ok && now === LIST.length - 1)); }), box = $("tr-missed"); box.hidden = !miss.length; box.textContent = "";
    if (miss.length) {
      box.append("Go back to skipped: ");
      miss.slice(0, 6).forEach(function (x) { var b = document.createElement("button"); b.type = "button"; b.className = "tr-back"; b.textContent = x.n; b.title = x.t; b.setAttribute("aria-label", "Go back to command " + x.n + ": " + x.t); b.onclick = function () { go(x.n - 1); }; box.append(b, " "); });
      if (miss.length > 6) box.append("and " + (miss.length - 6) + " more");
    }
    $("tr-bar").style.width = Object.keys(done).length / LIST.length * 100 + "%"; $("tr-finish").hidden = !(now === LIST.length - 1 && Object.keys(done).length === LIST.length); $("tr-what").hidden = !$("tr-finish").hidden;
    document.querySelectorAll("[data-step]").forEach(function (li) { var n = +li.dataset.step; li.classList.toggle("is-done", !!done[n]); li.classList.toggle("is-now", n === s.n); li.querySelector(".tr-tick").textContent = done[n] ? "✓" : n; li.querySelector(".tr-state").textContent = done[n] ? "Completed. " : ""; });
    checkPlace();
  }
  /* One card height for all 25 commands, so the robot and terminal below it never change size. */
  var fitW = 0;
  function lockCard() {
    var real = document.querySelector(".tr-card"), c = real.cloneNode(true), q = function (id) { return c.querySelector("#" + id); }, most = 0; fitW = real.offsetWidth;
    c.style.cssText = "position:absolute;visibility:hidden;height:auto;left:0;top:0;width:" + fitW + "px"; c.setAttribute("aria-hidden", "true"); real.parentNode.appendChild(c);
    var grow = function () { most = Math.max(most, c.offsetHeight); };
    q("tr-finish").hidden = true; q("tr-what").hidden = q("tr-go").hidden = q("tr-missed").hidden = q("tr-done").hidden = false;
    q("tr-missed").textContent = "Go back to skipped: 10 11 12 13 14 15 and 10 more";
    LIST.forEach(function (x) {
      q("tr-title").textContent = x.t; q("tr-what").textContent = x.w; q("tr-code").textContent = x.c; q("tr-try-text").textContent = x.y || "";
      q("tr-try").hidden = !x.y; q("tr-place").hidden = true; grow();
      q("tr-try").hidden = true; q("tr-place").hidden = false; q("tr-place").textContent = "This one goes to Python. Connect with commands 2 to 4, then start Python with command 7."; grow();
    });
    q("tr-place").hidden = q("tr-what").hidden = true; q("tr-finish").hidden = false; grow();
    c.remove(); real.style.setProperty("--card-h", most + "px");
  }
  function checkPlace() {
    var s = LIST[now], el = $("tr-place"); if (!s || !mode || busy) return;
    var here = mode === "doc" ? "robot" : mode, off = here !== s.at && !done[s.n];
    el.hidden = !off; if (!off) return;
    var fix = { local: here === "python" ? "Type exit() and then exit to get there." : "Type exit to get there.", confirm: "It appears after command 2, the first time you connect.", password: "It appears after you run command 2.", robot: here === "python" ? "Type exit() to get there." : "Connect with commands 2 to 4 to get there.", python: here === "robot" ? "Start Python with command 7 to get there." : "Connect with commands 2 to 4, then start Python with command 7." };
    el.textContent = "This one goes to " + PLACE[s.at] + ". " + fix[s.at];
  }
  function complete(s) {
    var first = !done[s.n]; done[s.n] = true;
    var i = LIST.indexOf(s);
    if (first && i > now) now = i;                 // always wait for Next, so nobody skips one by accident
    if (s.n === 2 && trusted) done[3] = true;
    card();
  }
  function go(i) { now = Math.max(0, Math.min(LIST.length - 1, i)); card(); if (!done[LIST[now].n] && !busy && mode !== "password" && inp.value && LIST.some(function (x) { return x.c === inp.value; })) { inp.value = ""; fit(); } }
  async function copy(text, btn) {
    var ok = true;
    try { await navigator.clipboard.writeText(text); } catch (e) {
      var t = document.createElement("textarea"); t.value = text; t.style.cssText = "position:fixed;opacity:0"; document.body.appendChild(t); t.select(); ok = document.execCommand("copy"); t.remove();
    }
    var old = btn.dataset.label || (btn.dataset.label = btn.textContent); btn.textContent = ok ? "Copied" : "Press Ctrl+C"; clearTimeout(btn._t); btn._t = setTimeout(function () { btn.textContent = old; }, 1600);
    if (ok && btn.id === "tr-copy") { inp.focus({ preventScroll: true }); inView(); }
  }
  function buildList() {
    var box = $("tr-list"), ol;
    STEPS.forEach(function (s) {
      if (Array.isArray(s)) { var h = document.createElement("h3"); h.textContent = s[0]; ol = document.createElement("ol"); ol.start = LIST.indexOf(STEPS[STEPS.indexOf(s) + 1]) + 1; var d = document.createElement("div"); d.className = "tr-group"; d.append(h, ol); box.appendChild(d); return; }
      var li = document.createElement("li"); li.dataset.step = s.n;
      li.innerHTML = '<span class="tr-tick" aria-hidden="true"></span><div class="tr-item"><button type="button" class="tr-open"><span class="tr-state tr-sr"></span></button><pre tabindex="0"><code></code></pre></div><button type="button" class="tr-btn tr-c">Copy</button>';
      li.querySelector(".tr-open").append(s.t); li.querySelector("pre").setAttribute("aria-label", "Command " + s.n); li.querySelector("code").textContent = s.c;
      li.querySelector(".tr-c").setAttribute("aria-label", "Copy command " + s.n + ": " + s.t);
      li.querySelector(".tr-open").onclick = function () { go(s.n - 1); $("tr-lab").scrollIntoView({ block: "start" }); };
      li.querySelector(".tr-c").onclick = function () { copy(s.c, this); go(s.n - 1); };
      ol.appendChild(li);
    });
  }

  function start() {
    epoch++; queue = []; if (py3) py3.stop(); if (abort) abort(); R.reset();
    files = {}; trusted = false; power = true; app = true; py3 = null; buf = ""; doc = null; busy = false; tries = 0; abort = null; done = {}; now = 0;
    out.textContent = ""; inp.value = ""; print("Practice terminal. Paste or type a command, then press Enter.", "dim"); hint(""); setMode("local"); card();
  }

  inp.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(inp.value); }
    else if ((e.key === "ArrowUp" || e.key === "ArrowDown") && mode !== "password" && (inp.value.indexOf("\n") < 0 || inp.value === hist[hi])) { e.preventDefault(); hi = Math.max(0, Math.min(hist.length, hi + (e.key === "ArrowUp" ? -1 : 1))); inp.value = hist[hi] || ""; fit(); }
    else if (e.ctrlKey && e.key.toLowerCase() === "c" && inp.selectionStart === inp.selectionEnd && !String(getSelection())) { e.preventDefault(); interrupt(); }
    else if (e.ctrlKey && e.key.toLowerCase() === "l") { e.preventDefault(); out.textContent = ""; }
    else if (e.ctrlKey && e.key.toLowerCase() === "d" && !inp.value && !busy) { e.preventDefault(); if (mode === "python") send("exit()"); else if (mode === "robot") send("exit"); }
  });
  inp.addEventListener("input", function () { fit(); secretNote(); });
  if (window.ResizeObserver) new ResizeObserver(function () { scr.scrollTop = scr.scrollHeight; }).observe(scr);
  scr.addEventListener("click", function () { if (!String(getSelection())) inp.focus({ preventScroll: true }); });
  $("tr-form").addEventListener("submit", function (e) { e.preventDefault(); send(inp.value); });
  $("tr-stop").onclick = interrupt; $("tr-reset").onclick = start;
  $("tr-copy").onclick = function () { copy(LIST[now].c, this); };
  $("tr-put").onclick = function () { inp.value = LIST[now].c; fit(); secretNote(); inp.focus({ preventScroll: true }); inView(); };
  $("tr-prev").onclick = function () { go(now - 1); }; $("tr-next").onclick = function () { go(now + 1); };
  $("tr-next2").onclick = function () {
    go(now + 1); var c = document.querySelector(".tr-card").getBoundingClientRect(), r = $("tr-robot").getBoundingClientRect();
    window.scrollBy({ top: c.top - (r.width > c.width - 4 ? 64 + r.height + 10 : 76) });
  };
  $("tr-front").onclick = function () { if (R.view) R.view(0, 0.12); }; $("tr-side").onclick = function () { if (R.view) R.view(Math.PI / 2, 0.12); }; $("tr-angle").onclick = function () { if (R.view) R.view(0.42, 0.16); };
  $("tr-sound").onclick = function () { var on = this.getAttribute("aria-pressed") !== "true"; this.setAttribute("aria-pressed", on); this.textContent = on ? "Sound on" : "Sound off"; R.setSound(on); };
  R.onChange(function (s) {
    var d = "\u00b0"; $("tr-n-roll").textContent = s.roll + d; $("tr-n-pitch").textContent = s.pitch + d; $("tr-n-yaw").textContent = s.yaw + d; $("tr-n-z").textContent = s.z + " mm";
    $("tr-n-ant").textContent = s.right + d + ", " + s.left + d; $("tr-n-body").textContent = s.body + d;
    $("tr-state").textContent = !s.motors ? "Motors off" : s.moving ? "Moving" : s.chat ? "Conversation app running" : "Waiting for your code";
  });
  addEventListener("resize", function () { if (document.querySelector(".tr-card").offsetWidth !== fitW) lockCard(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(lockCard);
  lockCard();
  buildList(); if (!R.mount($("tr-stage"))) $("tr-nogl").hidden = false;
  start();
  window.ReachyLab = { send: send, steps: LIST, state: function () { return { mode: mode, busy: busy, done: Object.keys(done).length, now: now + 1, text: out.innerText }; } };
})();
