/*
 * crypto-smasher.js
 *
 * A full-viewport page intro in mid-1980s vector graphics. A decoder
 * panel comes up around a turning black cube covered in red marks.
 * The view dives down a blue hexagonal tunnel and is thrown back by
 * ACCESS DENIED in orange capitals. The second run goes deeper,
 * through red and lavender walls and a door of gold diamonds, to a
 * skull and crossbones behind three bars. The bars lift, the tunnel
 * turns to white wireframe, and it opens onto a red grid running to
 * the horizon.
 * A tribute to the mainframe break-in in the 1985 movie Weird
 * Science. Everything is drawn and synthesized at run time; nothing
 * is sampled from the film.
 *
 * The tunnels move quickly. Visitors whose system asks for reduced
 * motion get them at a quarter of the speed.
 *
 * Usage: load it in <head> WITHOUT defer or async, so the page never
 * flashes before the intro appears.
 *
 *   <script src="crypto-smasher.js"></script>
 *
 * Controls: ESC or a click ends it. Scrolling is blocked until then.
 *
 * Optional settings, as data attributes on the script tag (or as keys
 * of a window.CRYPTO_SMASHER_OPTIONS object defined before the script
 * loads, using the camelCase name, for example { message: "WELCOME" }):
 *
 *   data-title="CRYPTO-SMASHER V3.10"  the name on the decoder panel
 *   data-denied="ACCESS DENIED"  the two words that stop the first run
 *   data-message="ACCESS GRANTED"  the words over the grid at the end
 *   data-start="auto"      "auto" starts at once. Browsers block sound
 *                          until the visitor interacts, so an auto
 *                          start is usually silent. "gate" waits on a
 *                          PRESS ANY KEY line first, which lets the
 *                          sound be heard.
 *   data-autoplay="true"   "false" does nothing on load; call
 *                          CryptoSmasher.play() yourself.
 *   data-sound="true"      blips, a rising drone in the tunnels, a buzzer, and a chord at the end
 *   data-key-sound="true"  any key except ESC pressed during the show
 *                          switches the sound on, since browsers allow
 *                          sound only after the visitor interacts.
 *                          "false" leaves key presses alone
 *   data-volume="0.5"      0 to 1
 *   data-speed="1"         time multiplier for the whole show
 *   data-once="session"    run only once per browser session
 *
 * Script API: CryptoSmasher.play(options), CryptoSmasher.stop().
 * A "cryptosmasher:done" event fires on document when the intro ends.
 */
(function () {
	'use strict';
	if (window.CryptoSmasher) { return; }

	var scriptTag = document.currentScript;
	var STOP = {};
	var ONCE_KEY = 'cryptosmasher:seen';

	var cfg, root, hint, running = false, phase = '';
	var pending = [], timers = [], actx = null, gateResolve = null;

	function num(v, d) { v = parseFloat(v); return isNaN(v) ? d : v; }

	function readConfig(over) {
		var ds = scriptTag ? scriptTag.dataset : {};
		var win = window.CRYPTO_SMASHER_OPTIONS || {};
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
		c.title = String(o('title', 'CRYPTO-SMASHER V3.10')).toUpperCase().slice(0, 26);
		c.denied = String(o('denied', 'ACCESS DENIED')).toUpperCase().slice(0, 24);
		c.message = String(o('message', 'ACCESS GRANTED')).toUpperCase().slice(0, 24);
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
	var SANS = '"Arial Black","Segoe UI",Arial,sans-serif';
	var AT = { tunnel: 6, denied: 9.2, retry: 12.6, skull: 16, web: 20, grid: 23.4 }, END = 28;
	var FACES = [[0, 1, 2, 3], [5, 4, 7, 6], [4, 0, 3, 7], [1, 5, 6, 2], [4, 5, 1, 0], [3, 2, 6, 7]];
	var marks, jit, blocks, calm;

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

	function rr(g, x, y, w, h, r) {
		g.beginPath();
		g.moveTo(x + r, y);
		g.arcTo(x + w, y, x + w, y + h, r);
		g.arcTo(x + w, y + h, x, y + h, r);
		g.arcTo(x, y + h, x, y, r);
		g.arcTo(x, y, x + w, y, r);
		g.closePath();
	}

	// A skull and crossbones built from simple shapes. s is roughly the
	// height of the skull, jaw (0 to 1) drops the lower jaw, and eye, if
	// given, puts a lit dot in each socket.
	function skull(g, cx, cy, s, bone, dark, jaw, eye) {
		var i;
		g.fillStyle = bone;
		[0.5, -0.5].forEach(function (a) {
			g.save();
			g.translate(cx, cy + s * 0.12);
			g.rotate(a);
			g.fillRect(-s * 0.95, -s * 0.07, s * 1.9, s * 0.14);
			[-1, 1].forEach(function (e) {
				g.beginPath();
				g.arc(e * s * 0.95, -s * 0.09, s * 0.11, 0, 6.283);
				g.arc(e * s * 0.95, s * 0.09, s * 0.11, 0, 6.283);
				g.fill();
			});
			g.restore();
		});
		// a dark backing so the bones do not show through the open mouth
		g.fillStyle = dark;
		var jy = cy + s * 0.3 + jaw * s * 0.13;
		g.fillRect(cx - s * 0.2, cy + s * 0.1, s * 0.4, jy + s * 0.1 - cy - s * 0.1);
		// the lower jaw, then the rest of the skull over it
		g.fillStyle = bone;
		rr(g, cx - s * 0.23, jy, s * 0.46, s * 0.2, s * 0.08);
		g.fill();
		g.beginPath();
		g.ellipse(cx, cy - s * 0.08, s * 0.42, s * 0.4, 0, 0, 6.283);
		g.fill();
		rr(g, cx - s * 0.27, cy + s * 0.08, s * 0.54, s * 0.28, s * 0.06);
		g.fill();
		g.fillStyle = dark;
		[-1, 1].forEach(function (e) {
			g.beginPath();
			g.ellipse(cx + e * s * 0.17, cy + s * 0.01, s * 0.115, s * 0.09, e * 0.35, 0, 6.283);
			g.fill();
		});
		g.beginPath();
		g.moveTo(cx, cy + s * 0.1);
		g.lineTo(cx - s * 0.055, cy + s * 0.23);
		g.lineTo(cx + s * 0.055, cy + s * 0.23);
		g.fill();
		g.strokeStyle = dark;
		g.lineWidth = Math.max(1, s * 0.018);
		g.beginPath();
		for (i = -3; i <= 3; i++) {
			g.moveTo(cx + i * s * 0.065, cy + s * 0.27);
			g.lineTo(cx + i * s * 0.065, cy + s * 0.36);
			g.moveTo(cx + i * s * 0.058, jy);
			g.lineTo(cx + i * s * 0.058, jy + s * 0.09);
		}
		g.moveTo(cx - s * 0.06, cy - s * 0.47);
		g.lineTo(cx - s * 0.02, cy - s * 0.36);
		g.lineTo(cx - s * 0.08, cy - s * 0.3);
		g.stroke();
		if (eye) {
			g.fillStyle = eye;
			[-1, 1].forEach(function (e) { g.beginPath(); g.arc(cx + e * s * 0.17, cy + s * 0.01, s * 0.04, 0, 6.283); g.fill(); });
		}
	}

	function build() {
		stage('background:#000;color:#aab4ff;font:700 12px/1.3 ' + MONO + ';');
		calm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
		var i, k;
		marks = [];
		for (i = 0; i < 6; i++) {
			marks.push([]);
			for (k = 0; k < 16; k++) { marks[i].push([0.08 + Math.random() * 0.8, 0.08 + Math.random() * 0.84, 0.03 + Math.random() * 0.1, rnd(2)]); }
		}
		jit = [];
		for (i = 0; i < 7; i++) { jit.push(0.8 + Math.random() * 0.4); }
		blocks = [];
		for (i = 0; i < 9; i++) { blocks.push([Math.random() * 6.283, Math.random(), i % 2 ? '#39a8ff' : '#e0182a', 0.5 + Math.random()]); }
	}

	// time inside the moving parts, slowed for visitors who ask for less motion
	function flow() { return T * (calm ? 0.25 : 1); }

	function ring(n, cx, cy, r, rot, radii) {
		ctx.beginPath();
		for (var i = 0; i < n; i++) {
			var a = rot + i / n * 6.283, q = r * (radii ? radii[i % radii.length] : 1);
			if (i) { ctx.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); } else { ctx.moveTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); }
		}
		ctx.closePath();
	}

	// rings of one shape, each 1.6 times the size of the one inside it, all
	// growing: the view of someone falling down a tunnel
	function tunnel(speed, sides, colors, lineColor, twist, radii) {
		var cx = W / 2, cy = H / 2, p = flow() * speed, f = p % 1, base = Math.min(W, H) * 0.012, turn = Math.floor(p), k, i;
		for (k = 13; k >= 0; k--) {
			var r = base * Math.pow(1.6, k + f), rot = twist * (k - turn) + 0.5236;
			ring(sides, cx, cy, r, rot, radii);
			if (colors) {
				var idx = ((k - turn) % colors.length + colors.length) % colors.length;
				ctx.fillStyle = colors[idx];
				ctx.fill();
			}
			if (lineColor) {
				ctx.strokeStyle = lineColor;
				ctx.lineWidth = Math.max(1, r * 0.006);
				ctx.stroke();
				if (k > 0) {
					var r2 = r / 1.6, rot2 = twist * (k - 1 - turn) + 0.5236;
					ctx.beginPath();
					for (i = 0; i < sides; i++) {
						var a = rot + i / sides * 6.283, a2 = rot2 + i / sides * 6.283, q = radii ? radii[i % radii.length] : 1;
						ctx.moveTo(cx + Math.cos(a) * r * q, cy + Math.sin(a) * r * q);
						ctx.lineTo(cx + Math.cos(a2) * r2 * q, cy + Math.sin(a2) * r2 * q);
					}
					ctx.stroke();
				}
			}
		}
	}

	// the largest size, up to maxSize, at which str is no wider than maxW
	function fit(str, maxW, maxSize) {
		ctx.font = '900 100px ' + SANS;
		return Math.min(maxSize, maxW * 100 / Math.max(1, ctx.measureText(str).width));
	}

	function box(x, y, w, h) {
		ctx.fillStyle = '#05060c';
		ctx.fillRect(x, y, w, h);
		ctx.strokeStyle = '#f2f4ff';
		ctx.lineWidth = Math.max(2, w * 0.012);
		ctx.strokeRect(x, y, w, h);
	}

	function drawPanel(u) {
		var h = Math.min(H * 0.9, W * 0.7), w = h * 1.22, x = W / 2 - w / 2, y = H / 2 - h / 2, i, k, t = T;
		ctx.fillStyle = '#000';
		ctx.fillRect(0, 0, W, H);
		ctx.fillStyle = '#8f97cf';
		ctx.fillRect(x, y, w, h);
		ctx.strokeStyle = '#1c1f3d';
		ctx.lineWidth = Math.max(1, w * 0.004);
		ctx.beginPath();
		for (i = 1; i < 10; i++) { ctx.moveTo(x + w * i / 10, y); ctx.lineTo(x + w * i / 10, y + h); }
		for (i = 1; i < 8; i++) { ctx.moveTo(x, y + h * i / 8); ctx.lineTo(x + w, y + h * i / 8); }
		ctx.stroke();
		ctx.strokeStyle = '#f2f4ff';
		ctx.lineWidth = Math.max(2, w * 0.008);
		ctx.strokeRect(x, y, w, h);
		var fs = w * 0.034;
		ctx.textBaseline = 'middle';
		if (t > 0.3) {
			box(x + w * 0.01, y + h * 0.015, w * 0.98, h * 0.105);
			text(cfg.title, W / 2, y + h * 0.07, Math.min(w * 0.062, w * 1.3 / cfg.title.length), '#f2f4ff', 'center', MONO);
			once('p1', function () { tone(660, 0.08, 0.12); });
		}
		if (t > 0.8) {
			box(x + w * 0.01, y + h * 0.19, w * 0.31, h * 0.11);
			text('ENTRY MODE', x + w * 0.025, y + h * 0.225, fs, '#f2f4ff', 'left', MONO);
			text('SEARCH', x + w * 0.025, y + h * 0.268, fs, '#f2f4ff', 'left', MONO);
			text('ACTIVE', x + w * 0.165, y + h * 0.268, fs, Math.floor(T * 3) % 2 ? '#6d7399' : '#f2f4ff', 'left', MONO);
			once('p2', function () { tone(700, 0.08, 0.12); });
		}
		if (t > 1.2) {
			box(x + w * 0.01, y + h * 0.62, w * 0.31, h * 0.11);
			text('MEMORY SECTOR', x + w * 0.025, y + h * 0.655, fs, '#f2f4ff', 'left', MONO);
			text('SELECTOR', x + w * 0.025, y + h * 0.698, fs, '#f2f4ff', 'left', MONO);
			once('p3', function () { tone(740, 0.08, 0.12); });
		}
		if (t > 1.6) {
			box(x + w * 0.72, y + h * 0.19, w * 0.27, h * 0.18);
			text('DECODE PATH:', x + w * 0.735, y + h * 0.225, fs, '#f2f4ff', 'left', MONO);
			var bits = '';
			for (i = 0; i < 4; i++) { bits += (Math.floor(T * (2 + i)) + i) % 2; }
			text(bits, x + w * 0.965, y + h * 0.31, fs * 2, '#ff7a2a', 'right', MONO);
			once('p4', function () { tone(780, 0.08, 0.12); });
		}
		if (t > 2) {
			box(x + w * 0.72, y + h * 0.62, w * 0.27, h * 0.2);
			text('MBYTE MEMORY', x + w * 0.735, y + h * 0.655, fs, '#f2f4ff', 'left', MONO);
			text('ON LINE:', x + w * 0.735, y + h * 0.698, fs, '#f2f4ff', 'left', MONO);
			text(String(Math.floor(Math.pow(Math.max(0, t - 2), 2.2) * 420)), x + w * 0.965, y + h * 0.77, fs * 2, '#ff7a2a', 'right', MONO);
			once('p5', function () { tone(820, 0.08, 0.12); });
		}
		if (t > 2.4) {
			box(x + w * 0.16, y + h * 0.915, w * 0.68, h * 0.065);
			text('ENCODE COMMAND: PX-3,N,3,3,6', W / 2, y + h * 0.95, fs, '#f2f4ff', 'center', MONO);
			once('p6', function () { tone(880, 0.12, 0.12); });
		}

		// the cube: eight corners turned about two axes and drawn flat
		var a = flow() * 0.9, b = flow() * 0.6 + 0.6, s = h * 0.2 * ease(t / 1.2), cx = W / 2 - w * 0.02, cy = y + h * 0.53, P = [];
		for (i = 0; i < 8; i++) {
			var px = i & 1 ? 1 : -1, py = i & 2 ? 1 : -1, pz = i & 4 ? 1 : -1;
			if (i === 2 || i === 3 || i === 6 || i === 7) { px = -px; }      // keep each face's corners in order
			var x1 = px * Math.cos(a) - pz * Math.sin(a), z1 = px * Math.sin(a) + pz * Math.cos(a);
			var y1 = py * Math.cos(b) - z1 * Math.sin(b);
			P.push([cx + x1 * s, cy + y1 * s]);
		}
		for (i = 0; i < 6; i++) {
			var q = FACES[i].map(function (n) { return P[n]; });
			var area = (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]);
			if (area <= 0) { continue; }
			ctx.beginPath();
			ctx.moveTo(q[0][0], q[0][1]);
			for (k = 1; k < 4; k++) { ctx.lineTo(q[k][0], q[k][1]); }
			ctx.closePath();
			ctx.fillStyle = '#05060c';
			ctx.fill();
			ctx.strokeStyle = '#35c8ff';
			ctx.lineWidth = Math.max(1.5, w * 0.004);
			ctx.stroke();
			ctx.strokeStyle = '#ff3a2a';
			ctx.lineWidth = Math.max(1.5, w * 0.005);
			ctx.beginPath();
			marks[i].forEach(function (m, n) {
				if ((n + Math.floor(T * 5)) % 5 === 0) { return; }
				var u1 = m[0], v1 = m[1], u2 = m[3] ? u1 : Math.min(0.95, u1 + m[2]), v2 = m[3] ? Math.min(0.95, v1 + m[2]) : v1;
				[[u1, v1], [u2, v2]].forEach(function (uv, e) {
					var X = (q[0][0] * (1 - uv[0]) + q[1][0] * uv[0]) * (1 - uv[1]) + (q[3][0] * (1 - uv[0]) + q[2][0] * uv[0]) * uv[1];
					var Y = (q[0][1] * (1 - uv[0]) + q[1][1] * uv[0]) * (1 - uv[1]) + (q[3][1] * (1 - uv[0]) + q[2][1] * uv[0]) * uv[1];
					if (e) { ctx.lineTo(X, Y); } else { ctx.moveTo(X, Y); }
				});
			});
			ctx.stroke();
		}
		if (Math.floor(T * 9) !== fired.tick && t > 2.6) { fired.tick = Math.floor(T * 9); noise(0.012, 3200, 0.05); }
	}

	function drawDenied(u) {
		var words = cfg.denied.split(' '), t = T - AT.denied, shown = Math.floor(t / 0.11);
		var first = words.shift(), rest = words.join(' '), size = fit(first.length > rest.length ? first : rest, W * 0.8, H * 0.26);
		ctx.textBaseline = 'middle';
		[[first, H / 2 - size * 0.55, 0], [rest, H / 2 + size * 0.55, first.length]].forEach(function (row) {
			var s = row[0].slice(0, Math.max(0, shown - row[2]));
			if (!s) { return; }
			ctx.font = '900 ' + size + 'px ' + SANS;
			var x = W / 2 - ctx.measureText(row[0]).width / 2;
			text(s, x + size * 0.035, row[1] + size * 0.035, size, '#c2241a', 'left', SANS, '900');
			text(s, x, row[1], size, '#ff8a1e', 'left', SANS, '900');
		});
		if (shown !== fired.den && shown <= cfg.denied.length) { fired.den = shown; tone(160, 0.1, 0.22, 'sawtooth'); }
	}

	function drawRetry(u) {
		var t = (T - AT.retry) / (AT.skull - AT.retry), cx = W / 2, cy = H / 2, k;
		tunnel(1.5, 6, ['#b80c1c', '#e9e6ff', '#6f5fd0', '#8d1020', '#cfc8ff'], '#2a1c6a', 0.06);
		// a door of gold diamonds coming up the tunnel
		var r = Math.min(W, H) * 0.02 * Math.pow(70, calm ? t * 0.6 : t);
		ctx.save();
		ring(6, cx, cy, r, 0.5236);
		ctx.clip();
		for (k = 9; k >= 0; k--) {
			ctx.fillStyle = k % 2 ? '#0c0a06' : '#d8a21c';
			ctx.beginPath();
			ctx.moveTo(cx, cy - r * k / 8); ctx.lineTo(cx + r * k / 8, cy); ctx.lineTo(cx, cy + r * k / 8); ctx.lineTo(cx - r * k / 8, cy);
			ctx.fill();
		}
		ctx.restore();
		ring(6, cx, cy, r, 0.5236);
		ctx.strokeStyle = '#e9e6ff';
		ctx.lineWidth = Math.max(2, r * 0.04);
		ctx.stroke();
		once('retry', function () { tone(70, AT.skull - AT.retry, 0.12, 'sawtooth', 520); });
	}

	function drawSkull(u) {
		var t = T - AT.skull, span = AT.web - AT.skull, cx = W / 2, cy = H / 2, k, size = Math.min(W, H);
		ctx.fillStyle = '#000';
		ctx.fillRect(0, 0, W, H);
		ctx.strokeStyle = '#d0101e';
		ctx.lineWidth = Math.max(1.5, size * 0.004);
		for (k = 0; k < 22; k++) {
			var q = size * 0.06 * Math.pow(1.17, k);
			ctx.save();
			ctx.translate(cx, cy);
			ctx.rotate(k * 0.11 + flow() * 0.5);
			ctx.strokeRect(-q, -q * 0.7, q * 2, q * 1.4);
			ctx.restore();
		}
		var grow = ease(t / 0.5) * (1 - ease((t - span + 0.5) / 0.5));
		if (grow > 0.01) { skull(ctx, cx, cy - size * 0.02, size * 0.5 * grow, '#aab2ee', '#07060f', 0.25, '#ff9a2a'); }
		// three bars drop across it, hold, and lift away
		var shut = ease((t - 1) / 0.35) * (1 - ease((t - 2.5) / 0.4));
		if (shut > 0) {
			for (k = -1; k <= 1; k++) {
				var by = cy + k * size * 0.15, bw = W * shut;
				var g = ctx.createLinearGradient(0, by - size * 0.022, 0, by + size * 0.022);
				g.addColorStop(0, '#d9dcff'); g.addColorStop(0.5, '#7f86e0'); g.addColorStop(1, '#3d3f9a');
				ctx.fillStyle = g;
				ctx.fillRect(k === 0 ? W - bw : 0, by - size * 0.022, bw, size * 0.044);
			}
		}
		once('skull', function () { tone(110, 0.9, 0.2, 'sawtooth', 55); });
		if (t > 1) { once('bars', function () { noise(0.2, 300, 0.7, 0.7); }); }
		if (t > 2.5) { once('lift', function () { tone(330, 0.5, 0.14, 'triangle', 990); }); }
	}

	function drawWeb(u) {
		var cx = W / 2, cy = H / 2, base = Math.min(W, H) * 0.012;
		ctx.fillStyle = '#000';
		ctx.fillRect(0, 0, W, H);
		tunnel(1.7, 7, null, '#f4f1e8', 0.09, jit);
		blocks.forEach(function (b) {
			var z = (flow() * 0.5 * b[3] + b[1]) % 1, r = base * Math.pow(1.6, z * 13), s = r * 0.22;
			ctx.save();
			ctx.translate(cx + Math.cos(b[0]) * r, cy + Math.sin(b[0]) * r);
			ctx.rotate(b[0] + 1.571);
			ctx.strokeStyle = b[2];
			ctx.lineWidth = Math.max(1.5, s * 0.06);
			ctx.strokeRect(-s, -s * 0.35, s * 2, s * 0.7);
			ctx.strokeRect(-s * 0.7, -s * 0.35 - s * 0.25, s * 1.4, s * 0.7);
			ctx.restore();
		});
		ring(6, cx, cy, base * 2.2, 0.5236);
		ctx.fillStyle = '#d0101e';
		ctx.fill();
		once('web', function () { tone(90, AT.grid - AT.web, 0.1, 'sawtooth', 700); });
	}

	function drawGrid(u) {
		var t = T - AT.grid, cy = H / 2, cx = W / 2, f = (flow() * 0.9) % 1, i;
		ctx.fillStyle = '#060004';
		ctx.fillRect(0, 0, W, H);
		ctx.strokeStyle = '#e0182a';
		ctx.lineWidth = Math.max(1, H * 0.0025);
		ctx.beginPath();
		for (i = -16; i <= 16; i++) {
			ctx.moveTo(cx + i * W * 0.012, cy); ctx.lineTo(cx + i * W * 0.4, H);
			ctx.moveTo(cx + i * W * 0.012, cy); ctx.lineTo(cx + i * W * 0.4, 0);
		}
		for (i = 0; i < 11; i++) {
			var d = Math.pow((i + f) / 11, 2.4) * H / 2;
			ctx.moveTo(0, cy + d); ctx.lineTo(W, cy + d);
			ctx.moveTo(0, cy - d); ctx.lineTo(W, cy - d);
		}
		ctx.stroke();
		var g = ctx.createLinearGradient(0, cy - H * 0.09, 0, cy + H * 0.09);
		g.addColorStop(0, 'rgba(224,24,42,0)'); g.addColorStop(0.3, '#e0182a'); g.addColorStop(0.5, '#b56cff'); g.addColorStop(0.7, '#e0182a'); g.addColorStop(1, 'rgba(224,24,42,0)');
		ctx.fillStyle = g;
		ctx.fillRect(0, cy - H * 0.09, W, H * 0.18);
		// the words come up over the horizon
		var k = ease((t - 0.9) / 1.4);
		if (k > 0) {
			var size = fit(cfg.message, W * 0.86, H * 0.17) * k, y = cy - H * 0.2 * k;
			ctx.textBaseline = 'middle';
			for (i = 6; i >= 1; i--) { text(cfg.message, cx + i * size * 0.012, y + i * size * 0.012, size, '#2a2f8f', 'center', SANS, '900'); }
			text(cfg.message, cx, y, size, '#b9c2ff', 'center', SANS, '900');
			once('chord', function () { tone(262, 1.6, 0.12, 'triangle'); tone(330, 1.6, 0.1, 'triangle'); tone(392, 1.6, 0.1, 'triangle'); });
		}
	}

	function draw(dt) {
		var u = Math.max(8, Math.min(W / 80, H / 45));
		ctx.globalAlpha = 1;
		if (T < AT.tunnel) {
			drawPanel(u);
		} else if (T < AT.retry) {
			tunnel(T < AT.denied ? 1.3 : 0.25, 6, ['#1b2fd0', '#2a45f0', '#1626a8', '#3558ff'], '#ff5a3c', 0.05);
			once('dive', function () { tone(80, AT.denied - AT.tunnel, 0.12, 'sawtooth', 420); });
			if (T >= AT.denied) { drawDenied(u); }
		} else if (T < AT.skull) {
			drawRetry(u);
		} else if (T < AT.web) {
			drawSkull(u);
		} else if (T < AT.grid) {
			drawWeb(u);
		} else {
			drawGrid(u);
		}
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
		document.dispatchEvent(new CustomEvent('cryptosmasher:done'));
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

	window.CryptoSmasher = { play: play, stop: finish };

	(function boot() {
		var c = readConfig();
		var seen = false;
		try { seen = sessionStorage.getItem(ONCE_KEY) === '1'; } catch (e) { /* storage unavailable */ }
		if (c.autoplay && !(c.once === 'session' && seen)) { play(); }
	}());
}());
