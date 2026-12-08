/*
 * jolly-roger.js
 *
 * A full-viewport page intro: the screen of a mid-1990s laptop. In a
 * blue compiler window a few lines are typed, a file is loaded and
 * run, and a bar creeps across while the upload goes through. Then
 * the screen cuts to black and a skull and crossbones in an eight
 * sided frame laughs at whoever is on the other end.
 * A tribute to the virus upload in the 1996 movie Independence Day.
 * Everything is drawn and synthesized at run time; nothing is sampled
 * from the film.
 *
 * Usage: load it in <head> WITHOUT defer or async, so the page never
 * flashes before the intro appears.
 *
 *   <script src="jolly-roger.js"></script>
 *
 * Controls: ESC or a click ends it. Scrolling is blocked until then.
 *
 * Optional settings, as data attributes on the script tag (or as keys
 * of a window.JOLLY_ROGER_OPTIONS object defined before the script
 * loads, using the camelCase name, for example { payload: "surprise" }):
 *
 *   data-payload="jolly roger"  the name of the file that is loaded
 *   data-target="MOTHERSHIP"  where the upload is going
 *   data-color="#bfe9ff"   the color of the skull
 *   data-start="auto"      "auto" starts at once. Browsers block sound
 *                          until the visitor interacts, so an auto
 *                          start is usually silent. "gate" waits on a
 *                          PRESS ANY KEY line first, which lets the
 *                          sound be heard.
 *   data-autoplay="true"   "false" does nothing on load; call
 *                          JollyRoger.play() yourself.
 *   data-sound="true"      key ticks, upload chatter, and a synthesized laugh
 *   data-key-sound="true"  any key except ESC pressed during the show
 *                          switches the sound on, since browsers allow
 *                          sound only after the visitor interacts.
 *                          "false" leaves key presses alone
 *   data-volume="0.5"      0 to 1
 *   data-speed="1"         time multiplier for the whole show
 *   data-once="session"    run only once per browser session
 *
 * Script API: JollyRoger.play(options), JollyRoger.stop().
 * A "jollyroger:done" event fires on document when the intro ends.
 */
(function () {
	'use strict';
	if (window.JollyRoger) { return; }

	var scriptTag = document.currentScript;
	var STOP = {};
	var ONCE_KEY = 'jollyroger:seen';

	var cfg, root, hint, running = false, phase = '';
	var pending = [], timers = [], actx = null, gateResolve = null;

	function num(v, d) { v = parseFloat(v); return isNaN(v) ? d : v; }

	function readConfig(over) {
		var ds = scriptTag ? scriptTag.dataset : {};
		var win = window.JOLLY_ROGER_OPTIONS || {};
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
		c.payload = String(o('payload', 'jolly roger')).slice(0, 24);
		c.target = String(o('target', 'MOTHERSHIP')).toUpperCase().slice(0, 20);
		c.color = String(o('color', '#bfe9ff'));
		if (!/^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(c.color)) { c.color = '#bfe9ff'; }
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
	var SANS = '"Segoe UI",Tahoma,Arial,sans-serif';
	var AT = { upload: 7.4, skull: 13.6 }, END = 20.6;
	var LINES, bits, bitsAt, calm;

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
		stage('background:#000;color:#bcd;font:700 12px/1.3 ' + MONO + ';');
		calm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
		LINES = [[0.7, '{', 0], [1.0, '  {', 0], [1.3, '    link:host at 08:24/core', 1], [2.9, '    {', 0], [3.2, '      load "' + cfg.payload + '"', 1],
			[5.0, '      LOADED', 0], [5.6, '      exe', 1]];
		bits = [];
		bitsAt = -1;
	}

	function frameWin(x, y, w, h, title, u) {
		ctx.fillStyle = '#000';
		ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
		ctx.fillStyle = '#dfe2e8';
		ctx.fillRect(x, y, w, h);
		ctx.fillStyle = '#b9bdc7';
		ctx.fillRect(x, y, w, u * 1.5);
		ctx.strokeStyle = '#6d727d';
		ctx.lineWidth = 1;
		ctx.beginPath();
		for (var i = 0; i < 3; i++) { ctx.moveTo(x + u * 0.4, y + u * (0.4 + i * 0.35)); ctx.lineTo(x + w - u * 0.4, y + u * (0.4 + i * 0.35)); }
		ctx.stroke();
		if (title) {
			ctx.font = '700 ' + (u * 0.8) + 'px ' + SANS;
			var tw = ctx.measureText(title).width + u;
			ctx.fillStyle = '#b9bdc7';
			ctx.fillRect(x + w / 2 - tw / 2, y, tw, u * 1.5);
			text(title, x + w / 2, y + u * 0.8, u * 0.8, '#22252b', 'center', SANS);
		}
	}

	function octagon(cx, cy, r) {
		ctx.beginPath();
		for (var i = 0; i < 8; i++) {
			var a = 0.3927 + i * 0.7854;
			if (i) { ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.78); } else { ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.78); }
		}
		ctx.closePath();
	}

	function drawLaptop(u) {
		var i, t = T, m = u * 1.2;
		ctx.fillStyle = '#8f95a3';
		ctx.fillRect(0, 0, W, H);
		ctx.fillStyle = '#e6e8ec';
		ctx.fillRect(0, 0, W, u * 1.6);
		ctx.textBaseline = 'middle';
		text('File   Edit   Compile   Link   Transmit   Window', m, u * 0.85, u * 0.85, '#22252b', 'left', SANS);

		// left: the payload's icon and a level bar
		var lx = m, ly = u * 3, lw = W * 0.17, lh = H * 0.5;
		frameWin(lx, ly, lw, lh, '', u);
		ctx.fillStyle = '#000';
		ctx.fillRect(lx + u * 0.5, ly + u * 2, lw - u, lh * 0.52);
		var icx = lx + lw / 2, icy = ly + u * 2 + lh * 0.26, ir = Math.min(lw * 0.3, lh * 0.2);
		if (t > 5) {
			octagon(icx, icy, ir);
			ctx.strokeStyle = '#8fd8ff';
			ctx.lineWidth = Math.max(1.5, ir * 0.07);
			ctx.stroke();
			skull(ctx, icx, icy - ir * 0.06, ir * 0.72, '#8fd8ff', '#000', 0);
		}
		var lvl = ctx.createLinearGradient(0, ly + lh * 0.7, 0, ly + lh * 0.82);
		lvl.addColorStop(0, '#0d2aa8'); lvl.addColorStop(0.5, '#7fb6ff'); lvl.addColorStop(1, '#0d2aa8');
		ctx.fillStyle = '#000';
		ctx.fillRect(lx + u * 0.5, ly + lh * 0.68, lw - u, lh * 0.16);
		ctx.fillStyle = lvl;
		ctx.fillRect(lx + u * 0.5, ly + lh * 0.7, (lw - u) * (0.35 + 0.3 * Math.sin(T * 2.3) + 0.3 * clamp((t - AT.upload) / 6)), lh * 0.12);

		// below it: a strip of signal
		var sy = ly + lh + u * 1.5, sh = H - sy - u * 2;
		ctx.fillStyle = '#000';
		ctx.fillRect(lx, sy, lw, sh);
		ctx.fillStyle = '#35c8e8';
		for (i = 0; i < 46; i++) {
			var bh = sh * (0.2 + 0.8 * Math.abs(Math.sin(i * 12.9898 + Math.floor(T * 9) * 3.7)));
			ctx.fillRect(lx + i * lw / 46, sy + sh - bh, Math.max(1, lw / 92), bh);
		}

		// middle: the compiler
		var cx = lx + lw + m, cw = W * 0.56, cy = u * 3, ch = H - cy - u * 2;
		frameWin(cx, cy, cw, ch, 'Compiler Execution: 08-045        Arguments selected: 127452', u);
		ctx.fillStyle = '#1431c4';
		ctx.fillRect(cx + u * 0.4, cy + u * 1.9, cw - u * 2, ch - u * 2.3);
		ctx.fillStyle = '#c9ccd4';
		ctx.fillRect(cx + cw - u * 1.4, cy + u * 1.9, u, ch - u * 2.3);
		var size = Math.max(11, u * 1.15);
		for (i = 0; i < LINES.length; i++) {
			var L = LINES[i], dt = t - L[0];
			if (dt < 0) { break; }
			var s = L[1];
			if (L[2]) {
				var lead = s.length - s.replace(/^ +/, '').length, n = Math.min(s.length, lead + 1 + Math.floor(dt / 0.07));
				if (n > (fired['l' + i] || 0)) { fired['l' + i] = n; click(); }
				s = s.slice(0, n);
			}
			text(s, cx + u * 2, cy + u * 4 + i * size * 1.7, size, i === 5 ? '#ffffff' : '#a8d4ff', 'left', MONO);
		}
		if (t > 5) { once('loaded', function () { tone(880, 0.12, 0.14, 'square'); tone(1320, 0.2, 0.1, 'square'); }); }

		// right: the bits going past
		var rx = cx + cw + m, rw = W - rx - m, rh = H * 0.62;
		frameWin(rx, cy, rw, rh, '', u);
		ctx.fillStyle = '#fff';
		ctx.fillRect(rx + u * 0.4, cy + u * 1.9, rw - u * 0.8, rh - u * 2.3);
		var step = Math.floor(T * (t > AT.upload ? 14 : 5));
		if (step !== bitsAt) {
			bitsAt = step;
			var row = '';
			for (i = 0; i < 40; i++) { row += rnd(2); if (i % 3 === 2) { row += ' '; } }
			bits.push(row);
			if (bits.length > 60) { bits.shift(); }
		}
		var bs = Math.max(9, u * 0.8), rowsFit = Math.floor((rh - u * 2.8) / (bs * 1.25));
		ctx.save();
		ctx.beginPath();
		ctx.rect(rx + u * 0.4, cy + u * 1.9, rw - u * 0.8, rh - u * 2.3);
		ctx.clip();
		bits.slice(-rowsFit).forEach(function (r, k) { text(r, rx + u * 0.8, cy + u * 2.7 + k * bs * 1.25, bs, '#111', 'left', MONO); });
		ctx.restore();
		frameWin(rx, cy + rh + u * 1.5, rw, H - cy - rh - u * 3.5, '', u);

		// the upload box
		if (t > AT.upload) {
			var p = clamp((t - AT.upload - 0.5) / (AT.skull - AT.upload - 1.6)), bw = Math.min(W * 0.6, u * 44), bhh = u * 11, bx = W / 2 - bw / 2, by = H / 2 - bhh / 2;
			ctx.fillStyle = 'rgba(0,0,0,.35)';
			ctx.fillRect(bx + u * 0.5, by + u * 0.5, bw, bhh);
			frameWin(bx, by, bw, bhh, 'Transmit', u);
			text(p < 1 ? 'UPLOADING VIRUS TO ' + cfg.target : 'UPLOAD COMPLETE', W / 2, by + u * 3.6, Math.min(u * 1.6, bw * 1.5 / (19 + cfg.target.length)),
				p < 1 || Math.floor(T * 5) % 2 ? '#111' : '#b01818', 'center', SANS);
			ctx.fillStyle = '#fff';
			ctx.fillRect(bx + u * 2, by + u * 5.4, bw - u * 4, u * 2.2);
			ctx.strokeStyle = '#111';
			ctx.lineWidth = 2;
			ctx.strokeRect(bx + u * 2, by + u * 5.4, bw - u * 4, u * 2.2);
			var segs = 30, lit = Math.floor(p * segs), sw = (bw - u * 4 - 6) / segs;
			ctx.fillStyle = '#1431c4';
			for (i = 0; i < lit; i++) { ctx.fillRect(bx + u * 2 + 4 + i * sw, by + u * 5.4 + 4, sw - 2, u * 2.2 - 8); }
			text(Math.floor(p * 100) + '%', W / 2, by + u * 9, u * 1.2, '#111', 'center', MONO);
			if (lit !== fired.seg) { fired.seg = lit; noise(0.03, 1200 + lit * 60, 0.12); }
			if (p >= 1) { once('done', function () { tone(660, 0.1, 0.14, 'square'); tone(990, 0.3, 0.12, 'square'); }); }
		}
	}

	function drawSkull(u) {
		var t = T - AT.skull, cx = W / 2, cy = H / 2, r = Math.min(W * 0.36, H * 0.46), on = ease(t / 0.35), i;
		ctx.fillStyle = '#000';
		ctx.fillRect(0, 0, W, H);
		if (on <= 0) { return; }
		// the jaw works in bursts, like a laugh
		var rate = calm ? 1.5 : 4.4, lt = t - 0.9, laughing = lt > 0 && lt < 5.2 && (lt % 1.9) < 1.45;
		var jaw = laughing ? Math.max(0, Math.sin(lt * rate * 6.283)) : 0;
		var beat = Math.floor(lt * rate);
		if (laughing && beat !== fired.ha) {
			fired.ha = beat;
			tone(230 - (beat % 8) * 9, 0.15, 0.2, 'sawtooth', 130);
			noise(0.1, 700, 0.18, 0.9);
		}
		ctx.save();
		ctx.translate(cx, cy);
		ctx.scale(1, on);
		ctx.translate(-cx, -cy);
		ctx.globalAlpha = 0.86 + 0.14 * Math.sin(T * 40);
		ctx.shadowColor = cfg.color;
		ctx.shadowBlur = r * 0.12;
		octagon(cx, cy, r);
		ctx.strokeStyle = cfg.color;
		ctx.lineWidth = r * 0.05;
		ctx.stroke();
		skull(ctx, cx, cy - r * 0.08 - jaw * r * 0.02, r * 0.74, cfg.color, '#000', jaw);
		ctx.restore();
		ctx.globalAlpha = 1;
		ctx.shadowBlur = 0;
		// the lines of the tube
		ctx.fillStyle = 'rgba(0,0,0,.28)';
		for (i = 0; i < H; i += 4) { ctx.fillRect(0, i, W, 1.5); }
		once('cut', function () { noise(0.2, 200, 0.6, 0.6); });
	}

	function draw(dt) {
		var u = Math.max(8, Math.min(W / 80, H / 45));
		ctx.globalAlpha = 1;
		if (T < AT.skull) { drawLaptop(u); } else { drawSkull(u); hint.style.color = '#567'; }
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
		document.dispatchEvent(new CustomEvent('jollyroger:done'));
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

	window.JollyRoger = { play: play, stop: finish };

	(function boot() {
		var c = readConfig();
		var seen = false;
		try { seen = sessionStorage.getItem(ONCE_KEY) === '1'; } catch (e) { /* storage unavailable */ }
		if (c.autoplay && !(c.once === 'session' && seen)) { play(); }
	}());
}());
