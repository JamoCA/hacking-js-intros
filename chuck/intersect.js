/*
 * intersect.js
 *
 * A full-viewport page intro: a message arrives on a handheld with
 * one name on it. Opening it starts an old text adventure, which
 * wants one answer. The answer is right, and a wall of pictures
 * comes alive: skylines, maps, radar sweeps, documents, blueprints,
 * changing faster and faster while a bar reads UPLOADING. Then
 * everything goes white.
 * A tribute to the Intersect in the television series Chuck.
 * Everything is drawn and synthesized at run time; nothing is sampled
 * from the show.
 *
 * The pictures come from one image, archive.jpg, which sits next to
 * this script: a grid of small pictures, shown one cell at a time with
 * a CSS background offset. The image was made by an image model.
 * Without it the script draws its own pictures, and either way you
 * can mix in yours.
 *
 * The picture wall changes quickly. Visitors whose system asks for
 * reduced motion get a slow, steady wall instead.
 *
 * Usage: load it in <head> WITHOUT defer or async, so the page never
 * flashes before the intro appears.
 *
 *   <script src="intersect.js"></script>
 *
 * Controls: ESC or a click ends it. Scrolling is blocked until then.
 *
 * Optional settings, as data attributes on the script tag (or as keys
 * of a window.INTERSECT_OPTIONS object defined before the script
 * loads, using the camelCase name, for example { name: "SARAH" }):
 *
 *   data-name="CHUCK"      who the message is for
 *   data-from="BRYCE"      who sent it
 *   data-images=""         addresses of your own pictures to mix into
 *                          the wall, separated by | characters
 *   data-sheet="archive.jpg"  the picture sheet. The default is
 *                          archive.jpg in the same folder as this
 *                          script; "none" uses drawn pictures instead
 *   data-sheet-cols="6"    how many pictures across the sheet
 *   data-sheet-rows="4"    how many pictures down
 *   data-start="auto"      "auto" starts at once. Browsers block sound
 *                          until the visitor interacts, so an auto
 *                          start is usually silent. "gate" waits on a
 *                          PRESS ANY KEY line first, which lets the
 *                          sound be heard.
 *   data-autoplay="true"   "false" does nothing on load; call
 *                          Intersect.play() yourself.
 *   data-sound="true"      key ticks, a rising rush, and a thud for each picture
 *   data-key-sound="true"  any key except ESC pressed during the show
 *                          switches the sound on, since browsers allow
 *                          sound only after the visitor interacts.
 *                          "false" leaves key presses alone
 *   data-volume="0.5"      0 to 1
 *   data-speed="1"         time multiplier for the whole show
 *   data-once="session"    run only once per browser session
 *
 * Script API: Intersect.play(options), Intersect.stop().
 * A "intersect:done" event fires on document when the intro ends.
 */
(function () {
	'use strict';
	if (window.Intersect) { return; }

	var scriptTag = document.currentScript;
	var STOP = {};
	var ONCE_KEY = 'intersect:seen';

	var cfg, root, hint, running = false, phase = '';
	var pending = [], timers = [], actx = null, gateResolve = null;

	function num(v, d) { v = parseFloat(v); return isNaN(v) ? d : v; }

	function readConfig(over) {
		var ds = scriptTag ? scriptTag.dataset : {};
		var win = window.INTERSECT_OPTIONS || {};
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
		c.name = String(o('name', 'CHUCK')).toUpperCase().slice(0, 14);
		c.from = String(o('from', 'BRYCE')).toUpperCase().slice(0, 14);
		var raw = o('images', '');
		c.images = (Array.isArray(raw) ? raw : String(raw).split('|')).map(function (s) { return String(s).trim(); }).filter(Boolean).slice(0, 24);
		var beside = '';
		try { beside = new URL('archive.jpg', scriptTag.src).href; } catch (e) {}
		c.sheet = String(o('sheet', beside)).trim();
		if (/^(none|off|false)$/i.test(c.sheet)) { c.sheet = ''; }
		c.sheetCols = Math.max(1, Math.round(num(o('sheetCols', 6), 6)));
		c.sheetRows = Math.max(1, Math.round(num(o('sheetRows', 4), 4)));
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
	var AT = { game: 3.4, wall: 10.2, white: 19.4 }, END = 20.8;
	var GAME = [[0, 'WEST OF THE VAULT'], [0.5, 'You are in a dark cave. A troll bars the way north.'], [1.0, 'A rusty knife lies at your feet.'],
		[1.6, '>take knife'], [2.5, 'Taken.'], [3.0, '>attack troll with knife'], [4.6, 'The troll gives way. The vault is open.'], [5.4, 'ACTIVATING ...']];
	var PAL = [['#0a1626', '#7fb6e8', '#e8f3ff'], ['#1a140c', '#c9a46a', '#fff1d6'], ['#07140d', '#59d98a', '#e2ffe9'], ['#111316', '#aab3bd', '#ffffff'],
		['#170a12', '#d9728f', '#ffe6ee']];
	var TW = 240, TH = 150;

	var sheet, pool, extras, wall, popEl, cells, cols, rows, pop, calm;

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

	function paint(kind, seed) {
		var c = document.createElement('canvas'), g = c.getContext('2d'), p = PAL[seed % PAL.length], i, x, y;
		c.width = TW;
		c.height = TH;
		g.fillStyle = p[0];
		g.fillRect(0, 0, TW, TH);
		g.strokeStyle = p[1];
		g.fillStyle = p[1];
		g.lineWidth = 2;
		if (kind === 0) {            // a horizon
			var sky = g.createLinearGradient(0, 0, 0, TH);
			sky.addColorStop(0, p[0]); sky.addColorStop(0.7, p[1]);
			g.fillStyle = sky; g.fillRect(0, 0, TW, TH);
			g.fillStyle = p[2]; g.beginPath(); g.arc(40 + rnd(160), 50 + rnd(30), 14, 0, 6.283); g.fill();
			g.fillStyle = p[0]; g.beginPath(); g.moveTo(0, TH);
			for (x = 0; x <= TW; x += 20) { g.lineTo(x, 80 + rnd(45)); }
			g.lineTo(TW, TH); g.fill();
		} else if (kind === 1) {     // a skyline
			for (x = 0; x < TW; x += 14 + rnd(14)) {
				var bh = 30 + rnd(95), bw = 12 + rnd(12);
				g.globalAlpha = 0.5 + Math.random() * 0.4; g.fillRect(x, TH - bh, bw, bh);
				g.globalAlpha = 1; g.fillStyle = p[2];
				for (y = TH - bh + 5; y < TH - 6; y += 9) { if (rnd(2)) { g.fillRect(x + 3 + rnd(bw - 7), y, 3, 3); } }
				g.fillStyle = p[1];
			}
		} else if (kind === 2) {     // a radar sweep
			for (i = 1; i <= 4; i++) { g.globalAlpha = 0.6; g.beginPath(); g.arc(TW / 2, TH / 2, i * 16, 0, 6.283); g.stroke(); }
			g.beginPath(); g.moveTo(10, TH / 2); g.lineTo(TW - 10, TH / 2); g.moveTo(TW / 2, 6); g.lineTo(TW / 2, TH - 6); g.stroke();
			var ang = Math.random() * 6.283; g.globalAlpha = 0.35; g.beginPath(); g.moveTo(TW / 2, TH / 2); g.arc(TW / 2, TH / 2, 64, ang, ang + 0.7); g.fill();
			g.globalAlpha = 1; g.fillStyle = p[2];
			for (i = 0; i < 5; i++) { g.fillRect(TW / 2 - 55 + rnd(110), TH / 2 - 55 + rnd(110), 4, 4); }
		} else if (kind === 3) {     // a street map with a route
			g.globalAlpha = 0.45; g.lineWidth = 1;
			for (x = 8 + rnd(10); x < TW; x += 16 + rnd(14)) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + rnd(20) - 10, TH); g.stroke(); }
			for (y = 8 + rnd(10); y < TH; y += 14 + rnd(12)) { g.beginPath(); g.moveTo(0, y); g.lineTo(TW, y + rnd(20) - 10); g.stroke(); }
			g.globalAlpha = 1; g.strokeStyle = p[2]; g.lineWidth = 3; g.beginPath(); g.moveTo(10, 20 + rnd(100));
			for (x = 50; x < TW; x += 45) { g.lineTo(x, 20 + rnd(110)); }
			g.stroke();
			g.fillStyle = '#ff5346'; g.beginPath(); g.arc(TW - 40, 30 + rnd(90), 6, 0, 6.283); g.fill();
		} else if (kind === 4) {     // a document
			g.fillStyle = p[2]; g.globalAlpha = 0.92; g.fillRect(36, 8, TW - 72, TH - 16);
			g.globalAlpha = 1; g.fillStyle = p[0]; g.fillRect(48, 18, 70, 9);
			g.globalAlpha = 0.6;
			for (y = 36; y < TH - 22; y += 9) { g.fillRect(48, y, 60 + rnd(86), 3); }
			g.globalAlpha = 0.85; g.strokeStyle = '#d83a2e'; g.lineWidth = 3; g.save(); g.translate(150, 105); g.rotate(-0.25); g.strokeRect(-32, -11, 64, 22); g.restore();
		} else if (kind === 5) {     // a waveform
			g.globalAlpha = 0.4; g.lineWidth = 1; g.beginPath(); g.moveTo(0, TH / 2); g.lineTo(TW, TH / 2); g.stroke();
			g.globalAlpha = 1; g.strokeStyle = p[2]; g.lineWidth = 2; g.beginPath();
			var f1 = 0.05 + Math.random() * 0.1, f2 = 0.2 + Math.random() * 0.3;
			for (x = 0; x <= TW; x += 2) { y = TH / 2 + Math.sin(x * f1) * 28 * Math.sin(x * 0.013 + 1) + Math.sin(x * f2) * 12; if (x) { g.lineTo(x, y); } else { g.moveTo(x, y); } }
			g.stroke();
		} else if (kind === 6) {     // an orbit
			g.fillStyle = p[2];
			for (i = 0; i < 40; i++) { g.globalAlpha = Math.random(); g.fillRect(rnd(TW), rnd(TH), 1.5, 1.5); }
			g.globalAlpha = 0.85; g.fillStyle = p[1]; g.beginPath(); g.arc(TW / 2, TH + 60, 120, 0, 6.283); g.fill();
			g.globalAlpha = 1; g.strokeStyle = p[2]; g.lineWidth = 1.5; g.beginPath(); g.ellipse(TW / 2, TH / 2 + 10, 105, 34, -0.3, 0, 6.283); g.stroke();
			g.fillStyle = p[2]; g.fillRect(TW / 2 + 70, 30, 7, 7);
		} else if (kind === 7) {     // a chart
			g.globalAlpha = 0.5; g.lineWidth = 1; g.strokeRect(20, 14, TW - 40, TH - 30);
			g.globalAlpha = 1;
			for (i = 0; i < 11; i++) { var hh = 14 + rnd(95); g.fillStyle = i === 7 ? '#ff5346' : p[1]; g.fillRect(30 + i * 17, TH - 16 - hh, 11, hh); }
		} else if (kind === 8) {     // a subject, with brackets round the head
			g.globalAlpha = 0.25; g.fillRect(0, 0, TW, TH);
			g.globalAlpha = 1; g.fillStyle = p[0];
			g.beginPath(); g.arc(TW / 2, 58, 26, 0, 6.283); g.fill();
			g.beginPath(); g.ellipse(TW / 2, TH + 18, 62, 62, 0, 0, 6.283); g.fill();
			g.strokeStyle = p[2]; g.lineWidth = 2; g.beginPath();
			[[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (s) {
				g.moveTo(TW / 2 + s[0] * 40, 58 + s[1] * 26); g.lineTo(TW / 2 + s[0] * 40, 58 + s[1] * 40); g.lineTo(TW / 2 + s[0] * 26, 58 + s[1] * 40);
			});
			g.stroke();
			g.fillStyle = p[2];
			for (x = 10; x < 60; x += 3 + rnd(4)) { g.fillRect(x, TH - 22, 1 + rnd(3), 14); }
		} else {                     // a blueprint
			g.globalAlpha = 0.3; g.lineWidth = 1;
			for (x = 0; x < TW; x += 12) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, TH); g.stroke(); }
			for (y = 0; y < TH; y += 12) { g.beginPath(); g.moveTo(0, y); g.lineTo(TW, y); g.stroke(); }
			g.globalAlpha = 1; g.strokeStyle = p[2]; g.lineWidth = 2;
			g.strokeRect(30 + rnd(30), 24 + rnd(20), 90 + rnd(50), 60 + rnd(30));
			g.beginPath(); g.arc(150 + rnd(40), 70 + rnd(30), 22 + rnd(16), 0, 6.283); g.stroke();
			g.beginPath(); g.moveTo(20, TH - 14); g.lineTo(TW - 20, TH - 14); g.moveTo(20, TH - 19); g.lineTo(20, TH - 9); g.moveTo(TW - 20, TH - 19); g.lineTo(TW - 20, TH - 9); g.stroke();
		}
		return c;
	}

	function cssUrl(src) {
		return 'url("' + String(src).replace(/["\\\n\r]/g, function (ch) { return encodeURIComponent(ch); }) + '")';
	}

	// the stand-in sheet, used when the picture sheet is missing: the same
	// kind of grid, drawn here and handed to CSS as a data address
	function drawnSheet() {
		var c = document.createElement('canvas'), g = c.getContext('2d');
		c.width = TW * 6;
		c.height = TH * 4;
		for (var i = 0; i < 24; i++) { g.drawImage(paint(i % 10, i + rnd(5)), (i % 6) * TW, Math.floor(i / 6) * TH); }
		return { url: c.toDataURL('image/png'), cols: 6, rows: 4, aspect: TW / TH };
	}

	function build() {
		stage('background:#000;color:#9fb4c8;font:700 12px/1.3 ' + MONO + ';');
		calm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
		var mine = root;
		sheet = null;
		pool = null;
		extras = [];
		wall = null;
		// fetch the picture sheet now so it is ready when the wall starts
		if (cfg.sheet) {
			var pic = new Image();
			pic.onload = function () {
				if (root === mine && !pool && pic.width && pic.height) {
					sheet = { url: cfg.sheet, cols: cfg.sheetCols, rows: cfg.sheetRows, aspect: (pic.width / cfg.sheetCols) / (pic.height / cfg.sheetRows) };
				}
			};
			pic.src = cfg.sheet;
		}
		// the visitor's own pictures take the place of some cells as they load
		cfg.images.forEach(function (src, n) {
			var img = new Image();
			img.onload = function () {
				if (root !== mine) { return; }
				extras[n] = src;
				if (pool) { pool[n % pool.length] = { src: src }; }
			};
			img.src = src;
		});
		cols = Math.max(4, Math.round(W / 190));
		rows = Math.max(3, Math.round(H / 125));
		cells = [];
		pop = { at: -9, cell: 0, t: 0 };
	}

	// Put picture n in a box of w by h pixels. The whole sheet is the box's
	// background, scaled so that one cell covers the box, then offset so
	// the wanted cell is the one in view.
	function show(node, n, w, h) {
		var p = pool[n], s = node.style;
		if (p.src) {
			s.backgroundImage = cssUrl(p.src);
			s.backgroundSize = 'cover';
			s.backgroundPosition = 'center';
			return;
		}
		var ch = Math.max(w / sheet.aspect, h), cw = ch * sheet.aspect;
		s.backgroundImage = sheet.css;
		s.backgroundSize = (cw * sheet.cols) + 'px ' + (ch * sheet.rows) + 'px';
		s.backgroundPosition = (-p.col * cw - (cw - w) / 2) + 'px ' + (-p.row * ch - (ch - h) / 2) + 'px';
	}

	// a picture for cell i that none of the cells around it is showing
	function pick(i) {
		var n, tries = 0, clash;
		do {
			n = rnd(pool.length);
			clash = false;
			for (var dy = -1; dy <= 1; dy++) {
				for (var dx = -1; dx <= 1; dx++) {
					var x = i % cols + dx, y = Math.floor(i / cols) + dy, other = cells[y * cols + x];
					if (x >= 0 && x < cols && other && other.t === n) { clash = true; }
				}
			}
		} while (clash && ++tries < 12);
		return n;
	}

	// the wall is a grid of boxes under the canvas; the canvas goes clear
	// and keeps drawing the upload box on top
	function startWall() {
		var i, cw = W / cols, ch = H / rows;
		if (!sheet) { sheet = drawnSheet(); }
		sheet.css = cssUrl(sheet.url);
		pool = [];
		for (i = 0; i < sheet.cols * sheet.rows; i++) { pool.push({ col: i % sheet.cols, row: Math.floor(i / sheet.cols) }); }
		extras.forEach(function (src, n) { pool[n % pool.length] = { src: src }; });
		wall = el('div', 'position:absolute;left:0;top:0;width:100%;height:100%;overflow:hidden;background:#000;');
		root.insertBefore(wall, canvas);
		for (i = 0; i < cols * rows; i++) {
			var c = { t: pick(i), next: Math.random() * 1.5, lit: 0 };
			c.node = el('div', 'position:absolute;left:' + ((i % cols) * cw + 2) + 'px;top:' + (Math.floor(i / cols) * ch + 2) + 'px;width:' + (cw - 4) +
				'px;height:' + (ch - 4) + 'px;background-repeat:no-repeat;');
			show(c.node, c.t, cw - 4, ch - 4);
			wall.appendChild(c.node);
			cells.push(c);
		}
		popEl = el('div', 'position:absolute;display:none;background-repeat:no-repeat;box-shadow:0 0 3em #000;');
		wall.appendChild(popEl);
	}

	function drawMessage(u) {
		var w = Math.min(W * 0.8, u * 46), h = w * 0.56, x = W / 2 - w / 2, y = H / 2 - h / 2, i;
		ctx.fillStyle = '#1a1d21';
		ctx.fillRect(x - u, y - u, w + u * 2, h + u * 2);
		ctx.fillStyle = '#05080c';
		ctx.fillRect(x, y, w, h);
		ctx.fillStyle = '#2b4f7a';
		ctx.fillRect(x, y, w, h * 0.09);
		for (i = 0; i < 7; i++) { ctx.fillStyle = i === 2 ? '#f0c040' : '#8fb3dc'; ctx.fillRect(x + u + i * u * 1.8, y + h * 0.025, u * 1.1, h * 0.04); }
		ctx.fillStyle = '#16304d';
		for (i = 0; i < 9; i++) { ctx.fillRect(x + w - u * 3.2, y + h * 0.14 + i * h * 0.09, u * 2.6, h * 0.06); ctx.fillRect(x + u * 0.6, y + h * 0.14 + i * h * 0.09, u * 2.6, h * 0.06); }
		ctx.textBaseline = 'middle';
		var t = T - 0.5;
		if (t > 0) {
			text('E-MAIL', x + u * 5, y + h * 0.24, u * 1.7, '#dfe9f5', 'left', SANS, 'italic 700');
			once('mail', function () { tone(1046, 0.1, 0.12, 'sine'); tone(1568, 0.25, 0.1, 'sine'); });
		}
		if (t > 0.6) {
			text('1 NEW MESSAGE FROM ' + cfg.from, x + u * 5, y + h * 0.34, u, '#8fb3dc', 'left', SANS);
		}
		if (t > 1.2) {
			var pulse = 0.6 + 0.4 * Math.sin(T * 7), bw = w * 0.5, bh = h * 0.26, bx = W / 2 - bw / 2, by = y + h * 0.46;
			ctx.fillStyle = 'rgba(190,30,30,' + (0.35 * pulse) + ')';
			ctx.fillRect(bx, by, bw, bh);
			ctx.strokeStyle = '#e8edf2';
			ctx.lineWidth = u * 0.25;
			ctx.strokeRect(bx, by, bw, bh);
			text(cfg.name, W / 2, by + bh / 2, Math.min(bh * 0.6, bw * 1.4 / cfg.name.length), '#ffffff', 'center', SANS, '900');
		}
		if (t > 2.3) { text('OPENING ...', W / 2, y + h * 0.84, u, Math.floor(T * 5) % 2 ? '#8fb3dc' : '#dfe9f5', 'center', SANS); }
	}

	function drawGame(u) {
		var t = T - AT.game, size = Math.max(13, u * 1.7), y = H * 0.16;
		ctx.fillStyle = '#000';
		ctx.fillRect(0, 0, W, H);
		ctx.textBaseline = 'top';
		for (var i = 0; i < GAME.length; i++) {
			var g = GAME[i], dt = t - g[0];
			if (dt < 0) { break; }
			var s = g[1];
			if (s.charAt(0) === '>') {
				var n = Math.min(s.length, 1 + Math.floor(dt / 0.055));
				if (n > (fired['g' + i] || 0)) { fired['g' + i] = n; click(); }
				s = s.slice(0, n) + (n < s.length || (i === GAME.length - 1) ? '_' : '');
			}
			text(s, W * 0.1, y + i * size * 1.6, size, i === 0 || i === GAME.length - 1 ? '#c8ffd4' : '#4fe07a', 'left', MONO);
		}
	}

	function drawWall(u, dt) {
		var t = T - AT.wall, span = AT.white - AT.wall, prog = clamp(t / span), rush = calm ? 0.1 : 0.4 + prog * prog * 3;
		var cw = W / cols, ch = H / rows, i;
		once('wall', startWall);
		ctx.clearRect(0, 0, W, H);
		for (i = 0; i < cells.length; i++) {
			var c = cells[i];
			c.next -= dt * rush;
			if (c.lit > 0) {
				c.lit = Math.max(0, c.lit - dt * 4);
				c.node.style.filter = c.lit > 0 ? 'brightness(' + (1 + c.lit * 0.8) + ')' : '';
			}
			if (c.next < 0) { c.next = 0.5 + Math.random() * 1.6; c.t = pick(i); c.lit = 1; show(c.node, c.t, cw - 4, ch - 4); }
		}
		// now and then one picture jumps forward, at most three times in any one second
		if (!calm && T - pop.at > Math.max(0.42, 1.1 - prog) && t > 0.6) {
			pop = { at: T, cell: rnd(cells.length), t: rnd(pool.length) };
			noise(0.09, 300 + prog * 900, 0.5, 0.8);
		}
		var age = (T - pop.at) / 0.34;
		if (age < 1) {
			var k = ease(age * 2.2), sx = (pop.cell % cols) * cw, sy = Math.floor(pop.cell / cols) * ch, side = Math.min(W * 0.5, H * 0.62);
			var pw = cw + (side - cw) * k, ph = ch + (side - ch) * k, ps = popEl.style;
			ps.display = 'block';
			ps.left = (sx + (W / 2 - side / 2 - sx) * k) + 'px';
			ps.top = (sy + (H * 0.42 - side / 2 - sy) * k) + 'px';
			ps.width = pw + 'px';
			ps.height = ph + 'px';
			ps.opacity = age > 0.75 ? (1 - age) * 4 : 1;
			show(popEl, pop.t, pw, ph);
		} else if (popEl.style.display !== 'none') {
			popEl.style.display = 'none';
		}

		// the upload box
		var bw = Math.min(W * 0.7, u * 30), bh = u * 8, bx = W / 2 - bw / 2, by = H * 0.8 - bh / 2;
		ctx.fillStyle = 'rgba(3,12,6,.9)';
		ctx.fillRect(bx, by, bw, bh);
		ctx.strokeStyle = 'rgba(80,220,120,.35)';
		ctx.lineWidth = 1;
		ctx.beginPath();
		for (var gx = bx; gx <= bx + bw + 1; gx += bw / 12) { ctx.moveTo(gx, by); ctx.lineTo(gx, by + bh); }
		for (var gy = by; gy <= by + bh + 1; gy += bh / 4) { ctx.moveTo(bx, gy); ctx.lineTo(bx + bw, gy); }
		ctx.stroke();
		ctx.strokeStyle = '#7dffa3';
		ctx.lineWidth = 2;
		ctx.strokeRect(bx, by, bw, bh);
		ctx.textBaseline = 'middle';
		text('INTERSECT', W / 2, by + bh * 0.24, u * 1.5, '#e6ffec', 'center', SANS);
		text('UPLOADING' + '...'.slice(0, 1 + Math.floor(T * 3) % 3), W / 2, by + bh * 0.5, u * 1.2, '#7dffa3', 'center', SANS);
		ctx.strokeRect(bx + bw * 0.12, by + bh * 0.68, bw * 0.76, bh * 0.16);
		ctx.fillStyle = '#7dffa3';
		ctx.fillRect(bx + bw * 0.12 + 3, by + bh * 0.68 + 3, (bw * 0.76 - 6) * prog, bh * 0.16 - 6);
		once('rush', function () { tone(80, span, 0.1, 'sawtooth', 640); });

		var white = ease((t - span + 1.6) / 1.6);
		if (white > 0) { ctx.fillStyle = 'rgba(255,255,255,' + white + ')'; ctx.fillRect(0, 0, W, H); }
	}

	function draw(dt) {
		var u = Math.max(8, Math.min(W / 90, H / 50));
		if (T < AT.game) {
			ctx.fillStyle = '#0b0d10';
			ctx.fillRect(0, 0, W, H);
			drawMessage(u);
		} else if (T < AT.wall) {
			drawGame(u);
		} else if (T < AT.white) {
			drawWall(u, dt);
		} else {
			ctx.fillStyle = '#fff';
			ctx.fillRect(0, 0, W, H);
			hint.textContent = '';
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
		document.dispatchEvent(new CustomEvent('intersect:done'));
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

	window.Intersect = { play: play, stop: finish };

	(function boot() {
		var c = readConfig();
		var seen = false;
		try { seen = sessionStorage.getItem(ONCE_KEY) === '1'; } catch (e) { /* storage unavailable */ }
		if (c.autoplay && !(c.once === 'session' && seen)) { play(); }
	}());
}());
