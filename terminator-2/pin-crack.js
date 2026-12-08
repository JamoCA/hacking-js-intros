/*
 * pin-crack.js
 *
 * A full-viewport page intro: the 40-column LCD of an early-1990s
 * palmtop computer. A program banner asks for a key press, the screen
 * fills with churning digits, the block of digits narrows column by
 * column, and the survivors settle one at a time into a PIN.
 * A tribute to the cash machine scene in the 1991 movie Terminator 2:
 * Judgment Day. Everything is drawn and synthesized at run time;
 * nothing is sampled from the film. It is a light show: it does not
 * talk to anything or work anything out.
 *
 * Usage: load it in <head> WITHOUT defer or async, so the page never
 * flashes before the intro appears.
 *
 *   <script src="pin-crack.js"></script>
 *
 * Controls: ESC or a click ends it. Scrolling is blocked until then.
 *
 * Optional settings, as data attributes on the script tag (or as keys
 * of a window.PIN_CRACK_OPTIONS object defined before the script
 * loads, using the camelCase name, for example { pin: "1234" }):
 *
 *   data-pin="9003"        the number it arrives at, 3 to 8 digits
 *   data-ink="#232c5a"     color of the LCD characters
 *   data-glass="#929d88"   color of the LCD background
 *   data-start="gate"      "gate" waits for the key press the screen asks
 *                          for, which also lets the browser play the
 *                          sound. "auto" carries on by itself after a
 *                          moment and is usually silent.
 *   data-autoplay="true"   "false" does nothing on load; call
 *                          PinCrack.play() yourself.
 *   data-sound="true"      ticking while it works, and a beep at the end
 *   data-key-sound="true"  any key except ESC pressed during the show
 *                          switches the sound on, since browsers allow
 *                          sound only after the visitor interacts.
 *                          "false" leaves key presses alone
 *   data-volume="0.5"      0 to 1
 *   data-speed="1"         time multiplier for the whole show
 *   data-once="session"    run only once per browser session
 *
 * Script API: PinCrack.play(options), PinCrack.stop().
 * A "pincrack:done" event fires on document when the intro ends.
 */
(function () {
	'use strict';
	if (window.PinCrack) { return; }

	var scriptTag = document.currentScript;
	var STOP = {};
	var ONCE_KEY = 'pincrack:seen';

	var cfg, root, hint, running = false, phase = '';
	var pending = [], timers = [], actx = null, gateResolve = null;

	function num(v, d) { v = parseFloat(v); return isNaN(v) ? d : v; }

	function readConfig(over) {
		var ds = scriptTag ? scriptTag.dataset : {};
		var win = window.PIN_CRACK_OPTIONS || {};
		function o(key, def) {
			if (over && over[key] !== undefined) { return over[key]; }
			if (win[key] !== undefined) { return win[key]; }
			return ds[key] !== undefined ? ds[key] : def;
		}
		var c = {
			start: String(o('start', 'gate')),
			autoplay: String(o('autoplay', 'true')) !== 'false',
			sound: String(o('sound', 'true')) !== 'false',
			keySound: String(o('keySound', 'true')) !== 'false',
			volume: Math.min(1, Math.max(0, num(o('volume', 0.5), 0.5))),
			speed: Math.max(0.1, num(o('speed', 1), 1)),
			once: String(o('once', ''))
		};
		c.pin = String(o('pin', '9003')).replace(/\D/g, '');
		if (c.pin.length < 3 || c.pin.length > 8) { c.pin = '9003'; }
		c.ink = String(o('ink', '#232c5a'));
		c.glass = String(o('glass', '#929d88'));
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

	var COLS = 40, ROWS = 8;
	var BANNER = [
		'PPPPP    IIIIIII    N    N',
		'P   PP      I       NN   N IDENTIFICATION',
		'P   PP      I       N N  N',
		'PPPPP       I       N  N N    PROGRAM',
		'P           I       N   NN',
		'P        IIIIIII    N    N'
	];
	var lcd, cursor, rows;

	function build() {
		var size = Math.max(9, Math.min(window.innerWidth * 0.82 / COLS / 0.6, window.innerHeight * 0.6 / ROWS / 1.3));
		overlay('background:#1b1d21;color:#8d949c;font:700 ' + size + 'px/1.3 "Lucida Console","Cascadia Mono",Consolas,Menlo,monospace;');
		var bezel = el('div', 'position:absolute;left:50%;top:46%;transform:translate(-50%,-50%);background:#0b0c0e;' +
			'padding:1.1em 1.5em;border-radius:0.5em;box-shadow:0 0 0 0.35em #3a3e45,0 1.2em 3em rgba(0,0,0,.7);');
		lcd = el('pre', 'margin:0;width:' + COLS + 'ch;height:' + (ROWS * 1.3) + 'em;overflow:hidden;white-space:pre;font:inherit;' +
			'padding:0.5em 0.8em;color:' + cfg.ink + ';background:linear-gradient(' + cfg.glass + ',' + cfg.glass + ');' +
			'box-shadow:inset 0 0.3em 1em rgba(0,0,0,.28);text-shadow:0.08em 0.08em 0 rgba(0,0,0,.16);');
		bezel.appendChild(lcd);
		root.appendChild(bezel);
		cursor = el('span', 'display:inline-block;width:0.6em;height:1em;vertical-align:text-bottom;background:' + cfg.ink + ';');
	}

	function show(withCursor) {
		lcd.textContent = rows.slice(-ROWS).join('\n');
		if (withCursor) { lcd.appendChild(cursor); }
	}

	function digits(width, locked) {
		var s = cfg.pin.slice(0, locked);
		while (s.length < width) { s += Math.floor(Math.random() * 10); }
		return s;
	}

	function churn(width, locked) {
		rows = [];
		for (var r = 0; r < ROWS; r++) { rows.push(digits(width, locked)); }
		show(false);
		tone(1900 + Math.random() * 900, 0.012, 0.03);
	}

	/* ---------- the show ---------- */

	async function run() {
		var i, len = cfg.pin.length;
		rows = BANNER.concat(['', 'Strike a key when ready ...']);
		show(true);
		timers.push(setInterval(function () {
			cursor.style.visibility = cursor.style.visibility === 'hidden' ? 'visible' : 'hidden';
		}, 450));
		if (cfg.start === 'auto') { await wait(1800); } else { await gate(''); }
		phase = 'show';
		hint.textContent = skipText();
		click();

		// the banner scrolls away under a ruler line and the first rows of digits
		rows.push('1234567890123456789012345678901234567890');
		show(false);
		await wait(260);
		for (i = 0; i < ROWS; i++) {
			rows.push(digits(COLS, 0));
			show(false);
			tone(2200, 0.012, 0.03);
			await wait(95);
		}
		// every digit changing at once
		for (i = 0; i < 26; i++) { churn(COLS, 0); await wait(70); }
		// the block narrows from the right
		for (var w = COLS - 1; w >= len; w--) { churn(w, 0); await wait(45 + (COLS - w) * 2.2); }
		// the digits that are left settle from left to right
		for (var k = 1; k <= len; k++) {
			for (i = 0; i < 7; i++) { churn(len, k - 1); await wait(70); }
			churn(len, k);
			tone(880, 0.07, 0.08);
			await wait(160);
		}

		await wait(500);
		rows = [cfg.pin, cfg.pin, cfg.pin, cfg.pin, '', 'PIN IDENTIFICATION NUMBER: ' + cfg.pin, 'a>'];
		show(true);
		tone(1320, 0.25, 0.1);
		hint.textContent = '';
		await wait(2800);
		finish();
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
		document.dispatchEvent(new CustomEvent('pincrack:done'));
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

	window.PinCrack = { play: play, stop: finish };

	(function boot() {
		var c = readConfig();
		var seen = false;
		try { seen = sessionStorage.getItem(ONCE_KEY) === '1'; } catch (e) { /* storage unavailable */ }
		if (c.autoplay && !(c.once === 'session' && seen)) { play(); }
	}());
}());
