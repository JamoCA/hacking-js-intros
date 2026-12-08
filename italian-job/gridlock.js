/*
 * gridlock.js
 *
 * A full-viewport page intro: an amber street map of a city on a
 * black screen. A red box picks out a district and the view pushes
 * in. An access code is accepted, and the traffic signals stop taking
 * turns: one route goes green from end to end for a single truck,
 * every other light goes red, and the little cars back up block by
 * block. Then the control room's wall of monitors goes dark and a
 * message comes up, one word to a screen.
 * A tribute to the traffic hack in the 2003 movie The Italian Job.
 * Everything is drawn and synthesized at run time; nothing is sampled
 * from the film. The street grid is made up and is not a real city.
 *
 * Usage: load it in <head> WITHOUT defer or async, so the page never
 * flashes before the intro appears.
 *
 *   <script src="gridlock.js"></script>
 *
 * Controls: ESC or a click ends it. Scrolling is blocked until then.
 *
 * Optional settings, as data attributes on the script tag (or as keys
 * of a window.GRIDLOCK_OPTIONS object defined before the script
 * loads, using the camelCase name, for example { city: "CHICAGO" }):
 *
 *   data-city="LOS ANGELES"  the name on the access box
 *   data-message="YOU'LL NEVER SHUT DOWN THE REAL NAPSTER"  the words
 *                          on the wall of monitors, one per screen
 *   data-start="auto"      "auto" starts at once. Browsers block sound
 *                          until the visitor interacts, so an auto
 *                          start is usually silent. "gate" waits on a
 *                          PRESS ANY KEY line first, which lets the
 *                          sound be heard.
 *   data-autoplay="true"   "false" does nothing on load; call
 *                          Gridlock.play() yourself.
 *   data-sound="true"      data ticks, signal beeps, and a thump for each word
 *   data-key-sound="true"  any key except ESC pressed during the show
 *                          switches the sound on, since browsers allow
 *                          sound only after the visitor interacts.
 *                          "false" leaves key presses alone
 *   data-volume="0.5"      0 to 1
 *   data-speed="1"         time multiplier for the whole show
 *   data-once="session"    run only once per browser session
 *
 * Script API: Gridlock.play(options), Gridlock.stop().
 * A "gridlock:done" event fires on document when the intro ends.
 */
(function () {
	'use strict';
	if (window.Gridlock) { return; }

	var scriptTag = document.currentScript;
	var STOP = {};
	var ONCE_KEY = 'gridlock:seen';

	var cfg, root, hint, running = false, phase = '';
	var pending = [], timers = [], actx = null, gateResolve = null;

	function num(v, d) { v = parseFloat(v); return isNaN(v) ? d : v; }

	function readConfig(over) {
		var ds = scriptTag ? scriptTag.dataset : {};
		var win = window.GRIDLOCK_OPTIONS || {};
		function o(key, def) {
			if (over && over[key] !== undefined) { return over[key]; }
			if (win[key] !== undefined) { return win[key]; }
			return ds[key] !== undefined ? ds[key] : def;
		}
		var c = {
			start: String(o('start', 'auto')),
			autoplay: String(o('autoplay', 'true')) !== 'false',
			sound: String(o('sound', 'true')) !== 'false',
			keySound: String(o('keySound', 'true')) !== 'false',
			volume: Math.min(1, Math.max(0, num(o('volume', 0.5), 0.5))),
			speed: Math.max(0.1, num(o('speed', 1), 1)),
			once: String(o('once', ''))
		};
		c.city = String(o('city', 'LOS ANGELES')).toUpperCase();
		c.message = String(o('message', 'YOU\'LL NEVER SHUT DOWN THE REAL NAPSTER')).toUpperCase().split(/\s+/).filter(Boolean).slice(0, 14);
		if (!c.message.length) { c.message = ['GRIDLOCK']; }
		return c;
	}

	/* ---------- timing ---------- */

	function wait(ms) {
		return new Promise(function (res, rej) {
			var p = { rej: rej };
			p.id = setTimeout(function () { pending.splice(pending.indexOf(p), 1); res(); }, ms / cfg.speed);
			pending.push(p);
		});
	}

	function cancelAll() {
		pending.splice(0).forEach(function (p) { clearTimeout(p.id); p.rej(STOP); });
		timers.splice(0).forEach(clearInterval);
	}

	// Holds the show until the visitor presses a key or taps, which also lets the browser play sound.
	async function gate(text) {
		phase = 'gate';
		hint.textContent = text;
		await new Promise(function (res, rej) { gateResolve = res; pending.push({ rej: rej, id: 0 }); });
		try {
			actx = actx || new (window.AudioContext || window.webkitAudioContext)();
			if (actx.state === 'suspended') { actx.resume(); }
		} catch (e) { /* no sound */ }
		phase = 'show';
	}

	/* ---------- sound ---------- */

	function audio() {
		if (!cfg.sound) { return null; }
		try {
			actx = actx || new (window.AudioContext || window.webkitAudioContext)();
			return actx.state === 'running' ? actx : null;
		} catch (e) { return null; }
	}

	function noise(dur, freq, vol, q) {
		var a = audio();
		if (!a) { return; }
		var n = Math.floor(a.sampleRate * dur), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
		for (var i = 0; i < n; i++) { d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3); }
		var src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
		f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q || 1.2;
		g.gain.value = vol * cfg.volume;
		src.buffer = buf; src.connect(f); f.connect(g); g.connect(a.destination); src.start();
	}

	function tone(freq, dur, vol, type, freqEnd) {
		var a = audio();
		if (!a) { return; }
		var o = a.createOscillator(), g = a.createGain(), t = a.currentTime;
		o.type = type || 'square';
		o.frequency.setValueAtTime(freq, t);
		if (freqEnd) { o.frequency.exponentialRampToValueAtTime(freqEnd, t + dur); }
		g.gain.setValueAtTime(vol * cfg.volume, t);
		g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
		o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
	}

	function click() { noise(0.025, 2200 + Math.random() * 1200, 0.22); }

	/* ---------- screen ---------- */

	function el(tag, css, text) {
		var e = document.createElement(tag);
		e.style.cssText = css;
		if (text) { e.textContent = text; }
		return e;
	}

	function overlay(css) {
		root = el('div', 'position:fixed;left:0;top:0;width:100%;height:100%;z-index:2147483647;overflow:hidden;opacity:1;' +
			'transition:opacity .5s;cursor:default;-webkit-user-select:none;user-select:none;' + css);
		root.setAttribute('aria-hidden', 'true');
		hint = el('div', 'position:absolute;left:0;right:0;bottom:1.6%;text-align:center;font-size:0.75em;opacity:.55;letter-spacing:.12em;');
		root.appendChild(hint);
		document.documentElement.appendChild(root);
	}

	var MONO = 'Consolas,"Lucida Console","Courier New",monospace';
	var SANS = '"Arial Narrow","Helvetica Neue",Arial,sans-serif';
	var AMBER = '217,138,43', NX = 17, NY = 11;
	var AT = { box: 1.0, zoom: 2.8, login: 4.4, hack: 8.6, wall: 16.4 }, END = 22.5;
	// the district the red box picks out, in street numbers
	var R = { i0: 5, i1: 11, j0: 3, j1: 7 };
	var ROUTE = [[5, 6], [6, 6], [7, 6], [7, 5], [8, 5], [9, 5], [9, 4], [10, 4], [11, 4]];

	var xs, ys, minor, cars, lights, logLines, view, truck, stopped;

	var canvas, ctx, W, H, raf = 0, T = 0, last = 0, fired = {};

	function rnd(n) { return Math.floor(Math.random() * n); }
	function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
	function ease(v) { v = clamp(v); return v * v * (3 - 2 * v); }
	function once(name, fn) { if (!fired[name]) { fired[name] = true; fn(); } }

	function stage(css) {
		overlay(css);
		hint.style.zIndex = '1';
		canvas = document.createElement('canvas');
		canvas.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;';
		root.insertBefore(canvas, hint);
		var dpr = Math.min(2, window.devicePixelRatio || 1);
		W = window.innerWidth;
		H = window.innerHeight;
		canvas.width = Math.round(W * dpr);
		canvas.height = Math.round(H * dpr);
		ctx = canvas.getContext('2d');
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		T = 0;
		last = 0;
		fired = {};
	}

	function text(str, x, y, size, color, align, font, weight) {
		ctx.font = (weight || 700) + ' ' + size + 'px ' + (font || MONO);
		ctx.textAlign = align || 'left';
		ctx.fillStyle = color;
		ctx.fillText(str, x, y);
	}

	function frame(ts) {
		if (!running) { return; }
		raf = requestAnimationFrame(frame);
		var dt = last ? Math.min(0.1, (ts - last) / 1000) * cfg.speed : 0;
		last = ts;
		T += dt;
		draw(dt);
		if (T >= END) { finish(); }
	}

	async function run() {
		draw(0);
		if (cfg.start === 'gate') { await gate('PRESS ANY KEY'); }
		phase = 'show';
		hint.textContent = skipText();
		raf = requestAnimationFrame(frame);
	}

	function build() {
		stage('background:#070503;color:rgb(' + AMBER + ');font:700 12px/1.3 ' + MONO + ';');
		var i, j;
		xs = [];
		ys = [];
		for (i = 0; i < NX; i++) { xs.push((i + 0.5 + (Math.random() - 0.5) * 0.3) / NX); }
		for (j = 0; j < NY; j++) { ys.push((j + 0.5 + (Math.random() - 0.5) * 0.3) / NY); }
		minor = [];
		for (i = 0; i < 90; i++) {
			var a = rnd(NX - 1), b = rnd(NY - 1), f = 0.25 + Math.random() * 0.5;
			minor.push(rnd(2) ? [xs[a] + (xs[a + 1] - xs[a]) * f, ys[b], xs[a] + (xs[a + 1] - xs[a]) * f, ys[b + 1]]
				: [xs[a], ys[b] + (ys[b + 1] - ys[b]) * f, xs[a + 1], ys[b] + (ys[b + 1] - ys[b]) * f]);
		}
		lights = [];
		for (i = 0; i < NX; i++) {
			lights.push([]);
			for (j = 0; j < NY; j++) { lights[i].push({ axis: rnd(2) ? 'h' : 'v', at: Math.random() * 3, lock: '' }); }
		}
		cars = [];
		for (i = 0; i < 240; i++) {
			var h = rnd(2) === 0;
			cars.push({ h: h, s: h ? R.j0 + rnd(R.j1 - R.j0 + 1) : R.i0 + rnd(R.i1 - R.i0 + 1), p: Math.random(), d: rnd(2) ? 1 : -1,
				v: 0.045 + Math.random() * 0.03, stop: false });
		}
		logLines = [];
		truck = 0;
		stopped = 0;
	}

	function log(s) { logLines.push(s); if (logLines.length > 9) { logLines.shift(); } }

	// map coordinates (0 to 1) to the screen, through the current view
	function px(x) { return (x - view.x) * view.s + W / 2; }
	function py(y) { return (y - view.y) * view.s * (H / W) * 0.8 + H / 2; }

	function isRoute(i, j) {
		for (var k = 0; k < ROUTE.length; k++) { if (ROUTE[k][0] === i && ROUTE[k][1] === j) { return k; } }
		return -1;
	}

	function updateLights(dt) {
		var hackT = T - AT.hack;
		for (var i = 0; i < NX; i++) {
			for (var j = 0; j < NY; j++) {
				var l = lights[i][j], k = isRoute(i, j);
				if (hackT > 0) {
					if (k >= 0 && hackT > k * 0.22) {
						if (l.lock !== 'go') {
							l.lock = 'go';
							var next = ROUTE[Math.min(k + 1, ROUTE.length - 1)];
							l.axis = next[1] === ROUTE[k][1] ? 'h' : 'v';
							tone(1320, 0.06, 0.08, 'sine');
						}
					} else if (k < 0 && hackT > 2.6 + ((i * 7 + j * 3) % 10) * 0.12) {
						l.lock = 'stop';
					}
				} else {
					l.at -= dt;
					if (l.at < 0) { l.at = 2.4 + Math.random() * 1.2; l.axis = l.axis === 'h' ? 'v' : 'h'; }
				}
			}
		}
	}

	function updateCars(dt) {
		stopped = 0;
		for (var n = 0; n < cars.length; n++) {
			var c = cars[n], line = c.h ? xs : ys, lo = c.h ? R.i0 : R.j0, hi = c.h ? R.i1 : R.j1, hold = false;
			for (var k = lo; k <= hi; k++) {
				var gap = (line[k] - c.p) * c.d;
				if (gap > 0.001 && gap < 0.012) {
					var l = c.h ? lights[k][c.s] : lights[c.s][k];
					if (l.lock === 'stop' || (l.axis === 'h') !== c.h) { hold = true; }
				}
			}
			if (!hold) {
				for (var m = 0; m < cars.length; m++) {
					var o = cars[m];
					if (o !== c && o.h === c.h && o.s === c.s && o.d === c.d) {
						var ahead = (o.p - c.p) * c.d;
						if (ahead > 0 && ahead < 0.0075) { hold = true; break; }
					}
				}
			}
			c.stop = hold;
			if (hold) { stopped++; } else { c.p += c.v * c.d * dt; }
			if (c.p > 1.02) { c.p = -0.02; } else if (c.p < -0.02) { c.p = 1.02; }
		}
	}

	function drawMap(zoom) {
		var i, j, a = 0.35 + 0.3 * zoom;
		ctx.lineWidth = 1;
		ctx.strokeStyle = 'rgba(' + AMBER + ',' + (a * 0.55) + ')';
		ctx.beginPath();
		for (i = 0; i < minor.length; i++) { ctx.moveTo(px(minor[i][0]), py(minor[i][1])); ctx.lineTo(px(minor[i][2]), py(minor[i][3])); }
		ctx.stroke();
		ctx.strokeStyle = 'rgba(' + AMBER + ',' + a + ')';
		ctx.lineWidth = 1 + zoom;
		ctx.beginPath();
		for (i = 0; i < NX; i++) { ctx.moveTo(px(xs[i]), py(-0.1)); ctx.lineTo(px(xs[i]), py(1.1)); }
		for (j = 0; j < NY; j++) { ctx.moveTo(px(-0.1), py(ys[j])); ctx.lineTo(px(1.1), py(ys[j])); }
		ctx.stroke();
		// a freeway and a boulevard cut across the grid
		ctx.strokeStyle = 'rgba(255,190,110,' + (a + 0.15) + ')';
		ctx.lineWidth = 2 + zoom * 2;
		ctx.beginPath();
		ctx.moveTo(px(-0.1), py(0.16));
		ctx.bezierCurveTo(px(0.3), py(0.05), px(0.5), py(0.42), px(1.1), py(0.3));
		ctx.moveTo(px(0.08), py(1.1));
		ctx.lineTo(px(0.62), py(-0.1));
		ctx.stroke();
	}

	function drawSignals() {
		var u = Math.max(4, W / 220);
		for (var i = R.i0; i <= R.i1; i++) {
			for (var j = R.j0; j <= R.j1; j++) {
				var l = lights[i][j], x = px(xs[i]), y = py(ys[j]);
				if (l.lock === 'go') {
					ctx.strokeStyle = '#42ff66';
					ctx.lineWidth = 2;
					ctx.beginPath();
					ctx.arc(x, y, u * 1.5, 0, 6.283);
					ctx.moveTo(x - u * 2.4, y); ctx.lineTo(x + u * 2.4, y);
					ctx.moveTo(x, y - u * 2.4); ctx.lineTo(x, y + u * 2.4);
					ctx.stroke();
				} else if (l.lock === 'stop') {
					ctx.fillStyle = '#ff3b30';
					ctx.fillRect(x - u * 0.8, y - u * 0.8, u * 1.6, u * 1.6);
				} else {
					ctx.fillStyle = '#42ff66';
					if (l.axis === 'h') { ctx.fillRect(x - u * 1.4, y - u * 0.35, u * 2.8, u * 0.7); } else { ctx.fillRect(x - u * 0.35, y - u * 1.4, u * 0.7, u * 2.8); }
				}
			}
		}
	}

	function drawRoute() {
		var t = T - AT.hack;
		if (t < 0) { return; }
		var n = Math.min(ROUTE.length - 1, t / 0.22);
		ctx.strokeStyle = 'rgba(66,255,102,.8)';
		ctx.lineWidth = Math.max(3, W / 320);
		ctx.beginPath();
		ctx.moveTo(px(xs[ROUTE[0][0]] - 0.12), py(ys[ROUTE[0][1]]));
		for (var k = 0; k <= Math.floor(n); k++) { ctx.lineTo(px(xs[ROUTE[k][0]]), py(ys[ROUTE[k][1]])); }
		if (n >= ROUTE.length - 1) { ctx.lineTo(px(xs[ROUTE[ROUTE.length - 1][0]] + 0.12), py(ys[ROUTE[ROUTE.length - 1][1]])); }
		ctx.stroke();

		// the truck
		var pts = [[xs[ROUTE[0][0]] - 0.12, ys[ROUTE[0][1]]]];
		ROUTE.forEach(function (r) { pts.push([xs[r[0]], ys[r[1]]]); });
		pts.push([xs[ROUTE[ROUTE.length - 1][0]] + 0.12, ys[ROUTE[ROUTE.length - 1][1]]]);
		truck = clamp((t - 2.2) / 5.2) * (pts.length - 1);
		var s = Math.min(pts.length - 2, Math.floor(truck)), f = truck - s;
		var tx = px(pts[s][0] + (pts[s + 1][0] - pts[s][0]) * f), ty = py(pts[s][1] + (pts[s + 1][1] - pts[s][1]) * f), w = Math.max(6, W / 150);
		ctx.fillStyle = '#fff';
		ctx.fillRect(tx - w, ty - w * 0.6, w * 2, w * 1.2);
		ctx.strokeStyle = '#42ff66';
		ctx.lineWidth = 1.5;
		ctx.strokeRect(tx - w * 1.8, ty - w * 1.4, w * 3.6, w * 2.8);
		ctx.textBaseline = 'bottom';
		text('ARMORED 128', tx + w * 2.2, ty - w * 0.6, Math.max(9, W / 110), '#42ff66', 'left', MONO);
	}

	function drawPanels(u) {
		var i;
		ctx.textBaseline = 'top';
		ctx.fillStyle = 'rgba(7,5,3,.78)';
		ctx.fillRect(0, 0, u * 23, H);
		ctx.fillRect(0, 0, W, u * 2.6);
		text('//TRAFFIC_CONTROL/[SYS_DIRECT]/[SIGNAL OVERRIDE]', u * 24, u * 0.7, u * 1.05, 'rgba(' + AMBER + ',.9)', 'left', MONO);
		text('SIGNAL NET', W - u, u * 0.5, u * 1.5, 'rgba(' + AMBER + ',.5)', 'right', SANS);
		var codes = ['WT', 'HG', 'AA', 'CH', 'DX', 'GJ', 'B1', 'AC', 'WT', 'HG', 'AA', 'CS'];
		for (i = 0; i < codes.length; i++) {
			var on = (i * 5 + Math.floor(T * 2)) % 7 < 2;
			text(codes[i], u, u * (4 + i * 1.5), u, 'rgba(' + AMBER + ',.6)', 'left', MONO);
			text(i % 3 === 2 ? 'ACTIVE' : '0(5' + (40 + i * 3) + ')' + (100 + (i * 37) % 300), u * 4, u * (4 + i * 1.5), u, on ? '#42ff66' : 'rgba(' + AMBER + ',.85)', 'left', MONO);
		}
		for (i = 0; i < logLines.length; i++) {
			text('> ' + logLines[i], u, u * (24 + i * 1.5), u, i === logLines.length - 1 ? '#fff' : 'rgba(' + AMBER + ',.85)', 'left', MONO);
		}
		if (T > AT.hack) {
			text('VEHICLES STOPPED', u, H - u * 7.5, u, 'rgba(' + AMBER + ',.7)', 'left', MONO);
			text(String(stopped), u, H - u * 6, u * 3.4, stopped > 120 ? '#ff3b30' : '#ffd9a0', 'left', MONO);
		}
	}

	function drawLogin(u) {
		var t = T - AT.login;
		if (t < 0 || t > 3.8) { return; }
		var w = u * 34, h = u * 15, x = W / 2 - w / 2 + u * 8, y = H / 2 - h / 2;
		ctx.fillStyle = 'rgba(7,5,3,.94)';
		ctx.fillRect(x, y, w, h);
		ctx.strokeStyle = 'rgb(' + AMBER + ')';
		ctx.lineWidth = 1.5;
		ctx.strokeRect(x, y, w, h);
		ctx.fillStyle = 'rgb(' + AMBER + ')';
		ctx.fillRect(x, y, w * 0.3, u * 0.5);
		ctx.textBaseline = 'top';
		text(cfg.city, x + w / 2, y + u * 1.5, u * 1.25, '#ffd9a0', 'center', MONO);
		text('TRAFFIC SIGNAL CONTROL', x + w / 2, y + u * 3.2, u * 1.25, '#ffd9a0', 'center', MONO);
		text('OPERATIONS CENTER', x + w / 2, y + u * 4.9, u * 1.25, '#ffd9a0', 'center', MONO);
		text('ENTER ACCESS CODE', x + u * 2, y + u * 8, u * 1.15, 'rgba(' + AMBER + ',.9)', 'left', MONO);
		var typed = Math.min(8, Math.floor((t - 0.6) / 0.14));
		if (typed > 0) {
			text('********'.slice(0, typed), x + u * 17, y + u * 8, u * 1.15, '#fff', 'left', MONO);
			if (typed > (fired.typed || 0)) { fired.typed = typed; click(); }
		}
		if (t > 2.1) {
			text('//ACCESS GRANTED [CODE 6A4]', x + u * 2, y + u * 11, u * 1.25, Math.floor(t * 6) % 2 || t > 2.9 ? '#42ff66' : 'rgba(66,255,102,.3)', 'left', MONO);
			once('granted', function () { tone(880, 0.25, 0.14, 'sine'); log('access granted'); });
		}
	}

	function drawWall(u) {
		var t = T - AT.wall, words = cfg.message, perRow = words.length > 8 ? Math.ceil(words.length / 2) : words.length;
		var rows = Math.ceil(words.length / perRow), mw = W * 0.94 / perRow, mh = Math.min(mw * 0.72, H * 0.3);
		ctx.fillStyle = '#020305';
		ctx.fillRect(0, 0, W, H);
		for (var n = 0; n < words.length; n++) {
			var r = Math.floor(n / perRow), c = n % perRow;
			var x = W * 0.03 + c * mw + mw * 0.05, y = H / 2 - rows * mh / 2 + r * mh + mh * 0.06, w = mw * 0.9, h = mh * 0.88;
			var lit = t > 0.7 + n * 0.34;
			ctx.fillStyle = lit ? '#0b1d3a' : '#060a12';
			ctx.fillRect(x, y, w, h);
			ctx.strokeStyle = '#27303c';
			ctx.lineWidth = Math.max(2, u * 0.35);
			ctx.strokeRect(x, y, w, h);
			if (lit) {
				once('w' + n, function () { noise(0.12, 180, 0.9, 0.7); tone(90, 0.12, 0.25, 'sine', 50); });
				var size = Math.min(h * 0.42, w * 1.5 / Math.max(3, words[n].length));
				ctx.textBaseline = 'middle';
				ctx.shadowColor = '#9cc8ff';
				ctx.shadowBlur = u * 1.2;
				text(words[n], x + w / 2, y + h / 2, size, '#f2f7ff', 'center', SANS);
				ctx.shadowBlur = 0;
			}
		}
		// the room under the monitors
		ctx.fillStyle = 'rgba(40,80,150,' + (0.1 + 0.08 * clamp(t / 3)) + ')';
		ctx.fillRect(0, H * 0.8, W, H * 0.2);
	}

	function draw(dt) {
		var u = Math.max(8, Math.min(W / 120, H / 62));
		if (T >= AT.wall) { drawWall(u); return; }
		var z = ease((T - AT.zoom) / 1.5);
		var cx = (xs[R.i0] + xs[R.i1]) / 2, cy = (ys[R.j0] + ys[R.j1]) / 2;
		view = { x: 0.5 + (cx - 0.05 - 0.5) * z, y: 0.5 + (cy - 0.5) * z, s: W * (0.98 + 1.25 * z) };
		updateLights(dt);
		updateCars(dt);

		ctx.fillStyle = '#070503';
		ctx.fillRect(0, 0, W, H);
		drawMap(z);
		var t = T - AT.box;
		if (t > 0 && z < 1) {
			var k = ease(t / 1.1), x0 = px(xs[R.i0] - 0.02), y0 = py(ys[R.j0] - 0.03), x1 = px(xs[R.i1] + 0.02), y1 = py(ys[R.j1] + 0.03);
			ctx.strokeStyle = 'rgba(255,59,48,' + (1 - z) + ')';
			ctx.lineWidth = 2;
			ctx.strokeRect(x0, y0, (x1 - x0) * k, (y1 - y0) * k);
			once('box', function () { tone(520, 0.1, 0.1, 'sine'); });
		}
		if (z > 0.4) {
			ctx.globalAlpha = clamp((z - 0.4) * 2.5);
			ctx.fillStyle = '#ffd9a0';
			var cs = Math.max(3, W / 380);
			for (var n = 0; n < cars.length; n++) {
				var c = cars[n];
				ctx.fillStyle = c.stop && T > AT.hack + 3 ? '#ff7a5c' : '#ffe6bd';
				if (c.h) { ctx.fillRect(px(c.p) - cs, py(ys[c.s]) + c.d * cs * 1.3 - cs / 2, cs * 2, cs); } else { ctx.fillRect(px(xs[c.s]) - c.d * cs * 1.3 - cs / 2, py(c.p) - cs, cs, cs * 2); }
			}
			drawRoute();
			drawSignals();
			drawPanels(u);
			ctx.globalAlpha = 1;
		}
		drawLogin(u);
		if (T > AT.login + 3.9) { once('l1', function () { log('manual_activation'); }); }
		if (T > AT.hack - 0.4) { once('l2', function () { log('request_VLT_code'); log('route 7E-3N locked'); }); }
		if (T > AT.hack + 2.6) { once('l3', function () { log('all signals: hold red'); tone(196, 0.5, 0.14, 'sawtooth'); }); }
		if (T > AT.hack + 5) { once('l4', function () { log('gridlock: sectors 5-11'); }); }
		if (Math.floor(T * 7) % 2 === 0 && T > AT.zoom && T < AT.wall) { once('k' + Math.floor(T * 7), function () { noise(0.012, 3000, 0.035); }); }
		// cut to black just before the wall
		var cut = clamp((T - (AT.wall - 0.35)) / 0.3);
		if (cut > 0) { ctx.fillStyle = 'rgba(2,3,5,' + cut + ')'; ctx.fillRect(0, 0, W, H); }
	}

	function openGate() {
		if (gateResolve) { var r = gateResolve; gateResolve = null; r(); }
	}

	// A key press is the interaction browsers wait for before they allow
	// sound, so any key except ESC switches the sound on mid-show.
	function unlock() {
		if (!cfg.sound || !cfg.keySound) { return; }
		try {
			actx = actx || new (window.AudioContext || window.webkitAudioContext)();
			if (actx.state === 'suspended') { actx.resume(); }
		} catch (e) { /* no sound */ }
		if (hint && hint.textContent.indexOf('FOR SOUND') > 0) { hint.textContent = 'ESC TO SKIP'; }
	}

	function skipText() {
		return cfg.sound && cfg.keySound && !(actx && actx.state === 'running') ? 'ESC TO SKIP - ANY OTHER KEY FOR SOUND' : 'ESC TO SKIP';
	}

	function onKey(e) {
		if (!running || e.ctrlKey || e.metaKey || e.altKey || /^F\d+$/.test(e.key)) { return; }
		e.preventDefault();
		e.stopPropagation();
		if (e.key === 'Escape') { finish(); } else if (phase === 'gate') { openGate(); } else { unlock(); }
	}

	function onPointer(e) {
		if (!running) { return; }
		e.preventDefault();
		if (phase === 'gate') { openGate(); } else { finish(); }
	}

	function block(e) { if (running) { e.preventDefault(); } }

	function finish() {
		if (!running) { return; }
		running = false;
		phase = '';
		cancelAll();
		window.removeEventListener('keydown', onKey, true);
		window.removeEventListener('wheel', block, { passive: false, capture: true });
		window.removeEventListener('touchmove', block, { passive: false, capture: true });
		var gone = root;
		gone.style.opacity = '0';
		gone.style.pointerEvents = 'none';
		setTimeout(function () { if (gone.parentNode) { gone.parentNode.removeChild(gone); } }, 550);
		document.dispatchEvent(new CustomEvent('gridlock:done'));
	}

	function play(over) {
		if (running) { return false; }
		cfg = readConfig(over);
		running = true;
		gateResolve = null;
		build();
		window.addEventListener('keydown', onKey, true);
		window.addEventListener('wheel', block, { passive: false, capture: true });
		window.addEventListener('touchmove', block, { passive: false, capture: true });
		root.addEventListener('pointerdown', onPointer);
		try { sessionStorage.setItem(ONCE_KEY, '1'); } catch (e) { /* storage unavailable */ }
		run().catch(function (e) { if (e !== STOP) { finish(); throw e; } });
		return true;
	}

	window.Gridlock = { play: play, stop: finish };

	(function boot() {
		var c = readConfig();
		var seen = false;
		try { seen = sessionStorage.getItem(ONCE_KEY) === '1'; } catch (e) { /* storage unavailable */ }
		if (c.autoplay && !(c.once === 'session' && seen)) { play(); }
	}());
}());
