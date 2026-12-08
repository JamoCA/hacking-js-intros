/*
 * fire-sale.js
 *
 * A full-viewport page intro: a dark teal control board. A remote
 * connection is accepted, and three stages run one after another:
 * transportation, then finance and telecom, then utilities. In each
 * one the payloads are delivered system by system and then every
 * system is deactivated. On the map beside the list the grid sectors
 * turn from green to red, and in the last stage they go dark one by
 * one, until the board itself loses power.
 * A tribute to the three-stage fire sale in the 2007 movie Live Free
 * or Die Hard. Everything is drawn and synthesized at run time;
 * nothing is sampled from the film. The map is made up and is not a
 * real place, and the board does not use any agency's name or seal.
 *
 * Usage: load it in <head> WITHOUT defer or async, so the page never
 * flashes before the intro appears.
 *
 *   <script src="fire-sale.js"></script>
 *
 * Controls: ESC or a click ends it. Scrolling is blocked until then.
 *
 * Optional settings, as data attributes on the script tag (or as keys
 * of a window.FIRE_SALE_OPTIONS object defined before the script
 * loads, using the camelCase name, for example { region: "NORTH SECTOR" }):
 *
 *   data-title="FIRE SALE"  the name at the top of the board
 *   data-region="EASTERN SEABOARD"  the label on the map
 *   data-message="EVERYTHING MUST GO"  the line left on the dark
 *                          screen at the end; empty for none
 *   data-start="auto"      "auto" starts at once. Browsers block sound
 *                          until the visitor interacts, so an auto
 *                          start is usually silent. "gate" waits on a
 *                          PRESS ANY KEY line first, which lets the
 *                          sound be heard.
 *   data-autoplay="true"   "false" does nothing on load; call
 *                          FireSale.play() yourself.
 *   data-sound="true"      data ticks, a thud for each system that goes down, and the power failing
 *   data-key-sound="true"  any key except ESC pressed during the show
 *                          switches the sound on, since browsers allow
 *                          sound only after the visitor interacts.
 *                          "false" leaves key presses alone
 *   data-volume="0.5"      0 to 1
 *   data-speed="1"         time multiplier for the whole show
 *   data-once="session"    run only once per browser session
 *
 * Script API: FireSale.play(options), FireSale.stop().
 * A "firesale:done" event fires on document when the intro ends.
 */
(function () {
	'use strict';
	if (window.FireSale) { return; }

	var scriptTag = document.currentScript;
	var STOP = {};
	var ONCE_KEY = 'firesale:seen';

	var cfg, root, hint, running = false, phase = '';
	var pending = [], timers = [], actx = null, gateResolve = null;

	function num(v, d) { v = parseFloat(v); return isNaN(v) ? d : v; }

	function readConfig(over) {
		var ds = scriptTag ? scriptTag.dataset : {};
		var win = window.FIRE_SALE_OPTIONS || {};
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
		c.title = String(o('title', 'FIRE SALE')).toUpperCase().slice(0, 24);
		c.region = String(o('region', 'EASTERN SEABOARD')).toUpperCase().slice(0, 28);
		c.message = String(o('message', 'EVERYTHING MUST GO')).toUpperCase().slice(0, 40);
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
	var SANS = '"Segoe UI","Helvetica Neue",Arial,sans-serif';
	var AT = { s: [2.4, 8.4, 14.4], dark: 20.8, msg: 22 }, END = 25.6;
	var STAGES = [['TRANSPORTATION', ['Traffic signals', 'Rail switching', 'Air traffic control', 'Transit dispatch']],
		['FINANCE AND TELECOM', ['Securities exchange', 'Bank clearing', 'Cellular network', 'Broadcast uplinks']],
		['UTILITIES', ['Power grid', 'Natural gas', 'Water supply', 'Reactor control']]];
	var LINE = '#1d6f86', INK = '#8fd8e8', DIM = '#3d8496', GREEN = '#2fbf8f', RED = '#d8483c';
	var sectors;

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

	// the map: a grid of points pushed out of line, with the cells round
	// the edge left out so it reads as a coast and not as a chart
	function build() {
		stage('background:#02090d;color:#8fd8e8;font:700 12px/1.3 ' + MONO + ';');
		var GX = 11, GY = 8, pts = [], x, y;
		for (y = 0; y <= GY; y++) {
			for (x = 0; x <= GX; x++) { pts.push([(x + (Math.random() - 0.5) * 0.62) / GX, (y + (Math.random() - 0.5) * 0.62) / GY]); }
		}
		sectors = [];
		for (y = 0; y < GY; y++) {
			for (x = 0; x < GX; x++) {
				var dx = (x + 0.5) / GX - 0.5, dy = (y + 0.5) / GY - 0.5;
				if (dx * dx * 3.2 + dy * dy * 3.4 + Math.sin(x * 1.7 + y * 2.3) * 0.1 > 0.86 || (dx > 0.2 && dy > 0.12 && (x + y) % 3 === 0)) { continue; }
				var i = y * (GX + 1) + x;
				sectors.push({ p: [pts[i], pts[i + 1], pts[i + GX + 2], pts[i + GX + 1]], cx: (x + 0.5) / GX, cy: (y + 0.5) / GY, r: Math.random() });
			}
		}
		// a third of the sectors turn red in each stage, and all of them go dark from west to east at the end
		sectors.forEach(function (s, n) {
			var st = n % 3, order = s.r;
			s.red = AT.s[st] + 4.3 + order * 1.5;
			s.dark = AT.s[2] + 4.6 + s.cx * 1.5 + order * 0.25;
			s.id = (st + 1) + '' + ('0' + (n % 97)).slice(-2);
		});
	}

	function panel(x, y, w, h, label, u) {
		ctx.fillStyle = 'rgba(6,26,34,.85)';
		ctx.fillRect(x, y, w, h);
		ctx.strokeStyle = LINE;
		ctx.lineWidth = 1;
		ctx.strokeRect(x + 0.5, y + 0.5, w, h);
		ctx.fillStyle = LINE;
		ctx.fillRect(x, y, w, u * 1.5);
		ctx.textBaseline = 'middle';
		text(label, x + u * 0.6, y + u * 0.8, u * 0.8, '#02090d', 'left', SANS);
	}

	function drawBoard(u) {
		var i, k, m = u * 1.2, top = u * 4.2, mapW = W * 0.5 - m * 1.5, mapH = H - top - u * 7, down = 0, dark = 0;
		ctx.fillStyle = '#02090d';
		ctx.fillRect(0, 0, W, H);
		// a faint grid behind everything
		ctx.strokeStyle = 'rgba(29,111,134,.16)';
		ctx.lineWidth = 1;
		ctx.beginPath();
		for (i = 0; i < W; i += u * 3) { ctx.moveTo(i, 0); ctx.lineTo(i, H); }
		for (i = 0; i < H; i += u * 3) { ctx.moveTo(0, i); ctx.lineTo(W, i); }
		ctx.stroke();
		ctx.textBaseline = 'middle';
		text(cfg.title, m, u * 2.1, u * 2, INK, 'left', SANS, '300');
		text('REMOTE CONNECTION  ' + (T < 1.6 ? 'NEGOTIATING' : 'OPEN') + '    NODE 10.252.27.112', W - m, u * 2.1, u * 0.85, DIM, 'right', MONO);

		// the map
		panel(m, top, mapW, mapH, 'GRID SECTORS - ' + cfg.region, u);
		var ox = m + mapW * 0.05, oy = top + u * 2.4, sw = mapW * 0.9, sh = mapH - u * 5;
		sectors.forEach(function (s) {
			var isDark = T > s.dark, isRed = T > s.red;
			if (isDark) { dark++; } else if (isRed) { down++; }
			ctx.beginPath();
			s.p.forEach(function (p, n) { if (n) { ctx.lineTo(ox + p[0] * sw, oy + p[1] * sh); } else { ctx.moveTo(ox + p[0] * sw, oy + p[1] * sh); } });
			ctx.closePath();
			var flash = isRed && T - s.red < 0.3 ? 1 - (T - s.red) / 0.3 : 0;
			ctx.fillStyle = isDark ? '#04161d' : isRed ? RED : GREEN;
			ctx.globalAlpha = isDark ? 1 : 0.72 + flash * 0.28;
			ctx.fill();
			ctx.globalAlpha = 1;
			ctx.strokeStyle = isDark ? '#0c2f3a' : '#02090d';
			ctx.lineWidth = Math.max(1, u * 0.12);
			ctx.stroke();
			if (!isDark && sw / 11 > u * 2.6) { text(s.id, ox + s.cx * sw, oy + s.cy * sh, u * 0.7, '#02090d', 'center', MONO); }
		});
		var live = sectors.length - down - dark;
		text('ONLINE ' + live, m + u * 0.8, top + mapH - u * 0.9, u * 0.9, GREEN, 'left', MONO);
		text('DOWN ' + down, m + u * 9, top + mapH - u * 0.9, u * 0.9, RED, 'left', MONO);
		text('DARK ' + dark, m + u * 16, top + mapH - u * 0.9, u * 0.9, DIM, 'left', MONO);
		if (down + dark !== fired.down) { fired.down = down + dark; noise(0.02, 500 + rnd(300), 0.08); }

		// the three stages
		var lx = W * 0.5 + m * 0.5, lw = W - lx - m, gh = (mapH - u * 1.2) / 3, pct = 0;
		for (i = 0; i < 3; i++) {
			var gy = top + i * (gh + u * 0.6), t = T - AT.s[i], rowH = (gh - u * 2) / 4;
			panel(lx, gy, lw, gh, 'STAGE ' + (i + 1) + ' - ' + STAGES[i][0], u);
			if (t > 0) { once('st' + i, function () { tone(520 + i * 130, 0.2, 0.14, 'square'); }); }
			for (k = 0; k < 4; k++) {
				var ry = gy + u * 1.9 + k * rowH + rowH / 2, rt = t - k * 0.5, off = t - 4.3 - k * 0.3, sx = lx + lw * 0.56, bw = lw * 0.4, bh = Math.min(rowH * 0.74, u * 1.9);
				text(STAGES[i][1][k], lx + u * 0.8, ry, Math.min(u * 1.05, rowH * 0.6), rt > 0 ? INK : DIM, 'left', SANS);
				if (off > 0) {
					ctx.fillStyle = RED;
					ctx.fillRect(sx, ry - bh / 2, bw, bh);
					text('Deactivated', sx + bw / 2, ry, Math.min(u * 1.05, bh * 0.7), '#2a0604', 'center', SANS);
					(function (key) { once(key, function () { noise(0.16, 160, 0.6, 0.7); }); }('off' + i + k));
					pct += 1;
				} else if (rt > 1.6) {
					ctx.strokeStyle = INK;
					ctx.lineWidth = 1;
					ctx.strokeRect(sx + 0.5, ry - bh / 2 + 0.5, bw, bh);
					text('Delivered', sx + bw / 2, ry, Math.min(u * 1.05, bh * 0.7), INK, 'center', SANS);
					(function (key) { once(key, function () { tone(1200, 0.05, 0.1, 'square'); }); }('del' + i + k));
					pct += 0.6;
				} else if (rt > 0) {
					ctx.strokeStyle = LINE;
					ctx.lineWidth = 1;
					ctx.strokeRect(sx + 0.5, ry - bh / 2 + 0.5, bw, bh);
					ctx.fillStyle = LINE;
					ctx.fillRect(sx + 3, ry - bh / 2 + 3, (bw - 6) * rt / 1.6, bh - 6);
					pct += 0.6 * rt / 1.6;
				} else {
					text('Standing by', sx + bw / 2, ry, Math.min(u * 0.9, bh * 0.6), '#27596a', 'center', SANS);
				}
			}
		}

		// the transfer bar along the bottom
		var by = H - u * 5.4, p = pct / 12;
		ctx.strokeStyle = LINE;
		ctx.strokeRect(m + 0.5, by + 0.5, W - m * 2, u * 2);
		ctx.fillStyle = LINE;
		ctx.fillRect(m + 3, by + 3, (W - m * 2 - 6) * p, u * 2 - 6);
		text(Math.floor(p * 100) + '% Transferred', W - m - u * 0.8, by + u, u * 1.1, INK, 'right', SANS);

		// the way in
		if (T < AT.s[0]) {
			var aw = Math.min(W * 0.6, u * 34), ah = u * 8, ax = W / 2 - aw / 2, ay = H / 2 - ah / 2;
			ctx.fillStyle = 'rgba(2,9,13,.9)';
			ctx.fillRect(0, top - u * 0.5, W, H);
			panel(ax, ay, aw, ah, 'REMOTE CONNECTION', u);
			var word = T < 1.1 ? 'AUTHENTICATING' + '...'.slice(0, 1 + Math.floor(T * 4) % 3) : 'ACCESS GRANTED';
			text(word, W / 2, ay + ah * 0.6, u * 2.2, T < 1.1 ? INK : GREEN, 'center', MONO);
			if (T > 1.1) { once('in', function () { tone(880, 0.1, 0.14, 'square'); tone(1320, 0.25, 0.12, 'square'); }); }
		}
	}

	function draw(dt) {
		var u = Math.max(8, Math.min(W / 84, H / 46));
		ctx.globalAlpha = 1;
		if (T < AT.dark) {
			drawBoard(u);
			return;
		}
		var t = T - AT.dark;
		once('dark', function () { tone(180, 1.1, 0.22, 'sawtooth', 28); noise(0.4, 90, 0.8, 0.5); });
		if (t < 0.7) {
			// the board stutters and goes out
			drawBoard(u);
			ctx.fillStyle = 'rgba(0,0,0,' + (Math.floor(t * 14) % 2 ? 0.9 : 0.35 + t) + ')';
			ctx.fillRect(0, 0, W, H);
			return;
		}
		ctx.fillStyle = '#000';
		ctx.fillRect(0, 0, W, H);
		hint.style.opacity = '0.3';
		if (cfg.message && T > AT.msg) {
			var n = Math.min(cfg.message.length, Math.floor((T - AT.msg) / 0.06));
			if (n !== fired.msg) { fired.msg = n; click(); }
			ctx.textBaseline = 'middle';
			text(cfg.message.slice(0, n) + (Math.floor(T * 3) % 2 ? '_' : ' '), W / 2, H / 2, Math.min(u * 2.6, W * 1.4 / cfg.message.length), '#2f8fa6', 'center', MONO);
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
		document.dispatchEvent(new CustomEvent('firesale:done'));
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

	window.FireSale = { play: play, stop: finish };

	(function boot() {
		var c = readConfig();
		var seen = false;
		try { seen = sessionStorage.getItem(ONCE_KEY) === '1'; } catch (e) { /* storage unavailable */ }
		if (c.autoplay && !(c.once === 'session' && seen)) { play(); }
	}());
}());
