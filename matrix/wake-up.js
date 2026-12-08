/*
 * wake-up.js
 *
 * A full-viewport page intro: a black screen, and green text that
 * types itself in the top left corner, one line at a time. The last
 * line appears all at once, somebody knocks twice, and the page is
 * there.
 * A tribute to the opening of the 1999 movie The Matrix. Everything
 * is drawn and synthesized at run time; nothing is sampled from the
 * film.
 *
 * Usage: load it in <head> WITHOUT defer or async, so the page never
 * flashes before the black screen appears.
 *
 *   <script src="wake-up.js"></script>
 *
 * Controls: ESC or a click ends it. Scrolling is blocked until then.
 *
 * Optional settings, as data attributes on the script tag (or as keys
 * of a window.WAKE_UP_OPTIONS object defined before the script loads,
 * using the camelCase name, for example { name: "Trinity" }):
 *
 *   data-name="Neo"        who the screen is talking to
 *   data-lines=""          your own lines, as a JSON array or a list
 *                          separated by | characters. The last line
 *                          appears all at once. {name} is replaced by
 *                          data-name.
 *   data-color="#7dffa3"   text color
 *   data-start="auto"      "auto" starts at once. Browsers block sound
 *                          until the visitor interacts, so an auto
 *                          start is usually silent. "gate" waits on a
 *                          PRESS ANY KEY line first, which lets the
 *                          sound be heard.
 *   data-autoplay="true"   "false" does nothing on load; call
 *                          WakeUp.play() yourself.
 *   data-sound="true"      key ticks and the knock at the end
 *   data-key-sound="true"  any key except ESC pressed during the show
 *                          switches the sound on, since browsers allow
 *                          sound only after the visitor interacts.
 *                          "false" leaves key presses alone
 *   data-volume="0.5"      0 to 1
 *   data-speed="1"         time multiplier for the whole show
 *   data-once="session"    run only once per browser session
 *
 * Script API: WakeUp.play(options), WakeUp.stop().
 * A "wakeup:done" event fires on document when the intro ends.
 */
(function () {
	'use strict';
	if (window.WakeUp) { return; }

	var scriptTag = document.currentScript;
	var STOP = {};
	var ONCE_KEY = 'wakeup:seen';

	var cfg, root, hint, running = false, phase = '';
	var pending = [], timers = [], actx = null, gateResolve = null;

	function num(v, d) { v = parseFloat(v); return isNaN(v) ? d : v; }

	function readConfig(over) {
		var ds = scriptTag ? scriptTag.dataset : {};
		var win = window.WAKE_UP_OPTIONS || {};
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
		c.name = String(o('name', 'Neo'));
		c.color = String(o('color', '#7dffa3'));
		var raw = o('lines', ''), list = null;
		if (Array.isArray(raw)) {
			list = raw;
		} else if (String(raw).trim()) {
			try { list = JSON.parse(raw); } catch (e) { list = String(raw).split('|'); }
		}
		if (!Array.isArray(list) || !list.length) {
			list = ['Wake up, {name}...', 'The Matrix has you...', 'Follow the white rabbit.', 'Knock, knock, {name}.'];
		}
		c.lines = list.map(function (s) { return String(s).replace(/\{name\}/g, c.name); });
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

	var text, cursor;

	function build() {
		var size = Math.max(15, Math.min(window.innerWidth / 42, window.innerHeight / 24));
		overlay('background:#000;color:' + cfg.color + ';font:700 ' + size + 'px/1.4 "Courier New",Courier,monospace;' +
			'text-shadow:0 0 0.5em ' + cfg.color + ';');
		var box = el('div', 'position:absolute;left:7%;top:11%;right:7%;white-space:pre-wrap;');
		text = el('span', '');
		cursor = el('span', 'display:inline-block;width:0.6em;height:1em;margin-left:0.1em;vertical-align:text-bottom;' +
			'background:' + cfg.color + ';box-shadow:0 0 0.5em ' + cfg.color + ';');
		box.appendChild(text);
		box.appendChild(cursor);
		root.appendChild(box);
	}

	/* ---------- the show ---------- */

	async function run() {
		timers.push(setInterval(function () {
			cursor.style.visibility = cursor.style.visibility === 'hidden' ? 'visible' : 'hidden';
		}, 380));
		if (cfg.start === 'gate') { await gate('PRESS ANY KEY'); }
		phase = 'show';
		hint.textContent = skipText();

		var n = cfg.lines.length;
		for (var i = 0; i < n; i++) {
			var line = cfg.lines[i], last = i === n - 1 && n > 1;
			text.textContent = '';
			await wait(i ? 700 : 1400);
			if (last) {
				text.textContent = line;
			} else {
				// the first line comes slowly and evenly, the others in uneven bursts
				for (var k = 0; k < line.length; k++) {
					text.textContent += line.charAt(k);
					if (line.charAt(k) !== ' ') { click(); }
					await wait(i === 0 ? 190 : 50 + Math.random() * 130);
				}
			}
			await wait(last ? 900 : 2300);
		}

		hint.textContent = '';
		for (var j = 0; j < 2; j++) {
			noise(0.16, 150, 1.4, 0.8);
			tone(70, 0.16, 0.5, 'sine', 40);
			await wait(330);
		}
		await wait(900);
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
		document.dispatchEvent(new CustomEvent('wakeup:done'));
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

	window.WakeUp = { play: play, stop: finish };

	(function boot() {
		var c = readConfig();
		var seen = false;
		try { seen = sessionStorage.getItem(ONCE_KEY) === '1'; } catch (e) { /* storage unavailable */ }
		if (c.autoplay && !(c.once === 'session' && seen)) { play(); }
	}());
}());
