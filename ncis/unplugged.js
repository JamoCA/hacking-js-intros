/*
 * unplugged.js
 *
 * A full-viewport page intro: a lab workstation on a quiet afternoon.
 * A red INTRUSION DETECTION window opens, warning boxes start to pile
 * up faster than anyone could close them, and the command line fills
 * with the output of two people typing on one keyboard at the same
 * time. None of it helps. Then the whole screen collapses to a white
 * line and goes black: somebody pulled the plug.
 * A tribute to the two-on-one-keyboard scene in the television series
 * NCIS. Everything is drawn and synthesized at run time; nothing is
 * sampled from the show. No agency name or seal is used.
 *
 * The warning boxes arrive quickly, up to eight a second. Visitors
 * whose system asks for reduced motion get them at a steady two a
 * second.
 *
 * Usage: load it in <head> WITHOUT defer or async, so the page never
 * flashes before the intro appears.
 *
 *   <script src="unplugged.js"></script>
 *
 * Controls: ESC or a click ends it. Scrolling is blocked until then.
 *
 * Optional settings, as data attributes on the script tag (or as keys
 * of a window.UNPLUGGED_OPTIONS object defined before the script
 * loads, using the camelCase name, for example { lab: "QA LAB" }):
 *
 *   data-lab="FORENSICS LAB"  the name on the workstation
 *   data-popups="34"       how many warning boxes pile up (8 to 80)
 *   data-message="(somebody pulled the plug)"  the line on the black
 *                          screen at the end; empty for none
 *   data-start="auto"      "auto" starts at once. Browsers block sound
 *                          until the visitor interacts, so an auto
 *                          start is usually silent. "gate" waits on a
 *                          PRESS ANY KEY line first, which lets the
 *                          sound be heard.
 *   data-autoplay="true"   "false" does nothing on load; call
 *                          Unplugged.play() yourself.
 *   data-sound="true"      frantic key clatter, a beep for each popup, and the power going off
 *   data-key-sound="true"  any key except ESC pressed during the show
 *                          switches the sound on, since browsers allow
 *                          sound only after the visitor interacts.
 *                          "false" leaves key presses alone
 *   data-volume="0.5"      0 to 1
 *   data-speed="1"         time multiplier for the whole show
 *   data-once="session"    run only once per browser session
 *
 * Script API: Unplugged.play(options), Unplugged.stop().
 * A "unplugged:done" event fires on document when the intro ends.
 */
(function () {
	'use strict';
	if (window.Unplugged) { return; }

	var scriptTag = document.currentScript;
	var STOP = {};
	var ONCE_KEY = 'unplugged:seen';

	var cfg, root, hint, running = false, phase = '';
	var pending = [], timers = [], actx = null, gateResolve = null;

	function num(v, d) { v = parseFloat(v); return isNaN(v) ? d : v; }

	function readConfig(over) {
		var ds = scriptTag ? scriptTag.dataset : {};
		var win = window.UNPLUGGED_OPTIONS || {};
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
		c.lab = String(o('lab', 'FORENSICS LAB')).toUpperCase().slice(0, 28);
		c.popups = Math.min(80, Math.max(8, Math.round(num(o('popups', 34), 34))));
		c.message = String(o('message', '(somebody pulled the plug)')).slice(0, 60);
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

	async function type(node, str, lo, hi, quiet) {
		for (var i = 0; i < str.length; i++) {
			node.textContent += str.charAt(i);
			if (!quiet && str.charAt(i) !== ' ') { click(); }
			await wait(lo + Math.random() * (hi - lo));
		}
	}

	var desk, query, bars, alarm, layers, log, cmd, unit, line, phraseA, phraseB, at, turn, calm;
	var UI = '"Segoe UI",Tahoma,Arial,sans-serif';
	var MONO = 'Consolas,"Lucida Console","Courier New",monospace';
	var POPS = [['ACCESS VIOLATION', 'Unauthorized read at 0x00A4F2'], ['PORT REQUEST', 'Inbound on 31337 from unknown host'],
		['FIREWALL', 'Rule set has been overwritten'], ['WARNING', 'Buffer limit exceeded'], ['CONNECTION', 'Session taken over by remote user'],
		['ALERT', 'Case database is being copied'], ['ERROR', 'Trace route failed'], ['SECURITY', 'Credentials rejected'],
		['SYSTEM', 'Too many windows are open']];
	var A = ['isolate node 12', 'reroute the firewall', 'block port 31337', 'kill the connection', 'pull the access logs'];
	var B = ['trace source address', 'dump session table', 'close all sockets', 'lock the database', 'encrypt everything'];
	var REPLIES = ['?SYNTAX ERROR', 'COMMAND NOT RECOGNIZED', 'PERMISSION DENIED', 'TOO MANY KEYSTROKES', 'ONE USER AT A TIME PLEASE'];

	function rnd(n) { return Math.floor(Math.random() * n); }

	function win(css, title, barCss) {
		var w = el('div', 'position:absolute;background:#d6d3ce;border:2px solid;border-color:#fff #404040 #404040 #fff;' +
			'box-shadow:0.15em 0.2em 0.6em rgba(0,0,0,.5);display:flex;flex-direction:column;overflow:hidden;' + css);
		w.appendChild(el('div', 'flex:0 0 auto;padding:0 0.6em;color:#fff;font:700 0.72em/1.8 ' + UI + ';white-space:nowrap;' +
			(barCss || 'background:linear-gradient(90deg,#0a246a,#a6caf0);'), title));
		var body = el('div', 'flex:1 1 auto;position:relative;overflow:hidden;');
		w.appendChild(body);
		desk.appendChild(w);
		return body;
	}

	function build() {
		unit = Math.min(window.innerWidth / 72, window.innerHeight / 42);
		calm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
		overlay('background:#3a6ea5;color:#111;font:400 ' + unit + 'px/1.35 ' + UI + ';');
		hint.style.color = '#fff';
		hint.style.zIndex = '1';
		desk = el('div', 'position:absolute;left:0;top:0;width:100%;height:100%;');
		root.insertBefore(desk, hint);

		var b = win('left:3%;top:6%;width:46%;height:64%;', cfg.lab + ' - Case Database'), i;
		b.style.background = '#fff';
		b.appendChild(el('div', 'padding:0.6em 1em 0.2em;font:700 1.1em ' + UI + ';color:#0a246a;', 'Evidence search'));
		query = el('div', 'margin:0.2em 1em 0.8em;padding:0.3em 0.5em;border:1px solid #7f9db9;font:400 0.8em/1.4 ' + MONO + ';min-height:1.4em;', '');
		b.appendChild(query);
		for (i = 0; i < 11; i++) {
			var row = el('div', 'margin:0 1em 0.5em;display:flex;gap:0.6em;');
			row.appendChild(el('div', 'flex:0 0 ' + (4 + rnd(5)) + 'em;height:0.6em;background:#9aa7b8;'));
			row.appendChild(el('div', 'flex:0 0 ' + (8 + rnd(16)) + 'em;height:0.6em;background:#d5dbe3;'));
			b.appendChild(row);
		}

		b = win('left:42%;top:12%;width:44%;height:38%;', 'Network Monitor');
		b.style.background = '#000';
		bars = [];
		for (i = 0; i < 3; i++) {
			var bar = el('div', 'margin:0.9em 1em 0;height:1.3em;width:' + (30 + i * 15) + '%;background:#1c3fc4;border-bottom:2px solid #9fb4ff;transition:width .3s;');
			b.appendChild(bar);
			bars.push(bar);
		}
		b.appendChild(el('div', 'position:absolute;left:0;right:0;bottom:0.8em;padding:0.3em 1em;background:#3f7fd6;color:#e9f2ff;font-size:0.72em;',
			'NOTE: a full scan checks one port every 4 seconds.'));
		alarm = null;
		line = '';
		at = 0;
		turn = 0;
		phraseA = A[0];
		phraseB = B[0];
	}

	function out(text, color) {
		log.appendChild(el('div', color ? 'color:' + color + ';' : '', text));
		while (log.childNodes.length > 14) { log.removeChild(log.firstChild); }
	}

	// two people, one keyboard: the letters of two commands arrive in turn
	function keys() {
		var from = turn % 2 ? phraseB : phraseA, i = Math.floor(turn / 2);
		turn++;
		if (i < from.length) { line += from.charAt(i); click(); }
		if (Math.floor(turn / 2) >= Math.max(phraseA.length, phraseB.length)) {
			out('> ' + line);
			out(REPLIES[rnd(REPLIES.length)], '#ff6a5c');
			line = '';
			turn = 0;
			at++;
			phraseA = A[at % A.length];
			phraseB = B[(at * 2 + 1) % B.length];
		}
		cmd.textContent = '> ' + line + '_';
	}

	function popup(n) {
		var p = POPS[rnd(POPS.length)], red = n % 3 !== 1;
		var b = win('left:' + (2 + rnd(72)) + '%;top:' + (3 + rnd(70)) + '%;width:' + (13 + rnd(7)) + 'em;', p[0],
			red ? 'background:linear-gradient(90deg,#8e0f0f,#e0483c);' : '');
		b.appendChild(el('div', 'padding:0.6em 0.8em 0.3em;font-size:0.78em;', p[1]));
		b.appendChild(el('div', 'margin:0.2em auto 0.6em;width:4em;text-align:center;font-size:0.72em;border:2px solid;border-color:#fff #404040 #404040 #fff;', 'OK'));
		tone(red ? 880 : 660, 0.07, 0.1, 'square');
		layers.textContent = 'FIREWALL LAYERS BREACHED: ' + Math.min(7, 1 + Math.floor(n * 7 / cfg.popups)) + ' OF 7';
		bars.forEach(function (bar) { bar.style.width = (15 + rnd(80)) + '%'; });
	}

	/* ---------- the show ---------- */

	async function run() {
		if (cfg.start === 'gate') { await gate('PRESS ANY KEY'); }
		phase = 'show';
		hint.textContent = skipText();
		await wait(500);
		await type(query, 'SELECT * FROM evidence WHERE case_id = 4471', 26, 60);
		await wait(700);

		var b = win('left:27%;top:47%;width:52%;height:46%;border-color:#ff4a3c;', 'INTRUSION DETECTION: FIREWALL BREACH',
			'background:#d8261c;letter-spacing:0.08em;');
		b.style.cssText += 'background:#0a0a0a;color:#49e06a;font:400 0.72em/1.4 ' + MONO + ';display:flex;flex-direction:column;';
		layers = el('div', 'flex:0 0 auto;padding:0.4em 0.8em;color:#ff6a5c;font-weight:700;', 'FIREWALL LAYERS BREACHED: 1 OF 7');
		log = el('div', 'flex:1 1 auto;padding:0 0.8em;overflow:hidden;display:flex;flex-direction:column;justify-content:flex-end;');
		cmd = el('div', 'flex:0 0 auto;padding:0.3em 0.8em 0.5em;color:#d6ffe0;', '> _');
		b.appendChild(layers);
		b.appendChild(log);
		b.appendChild(cmd);
		tone(440, 0.5, 0.16, 'sawtooth', 220);
		out('inbound connection from unknown host');
		out('authentication bypassed', '#ff6a5c');
		await wait(900);

		timers.push(setInterval(keys, 42 / cfg.speed));
		for (var i = 0; i < cfg.popups; i++) {
			popup(i);
			if (i % 4 === 0) { out('port ' + (1024 + rnd(60000)) + ' opened from outside', '#ff6a5c'); }
			await wait(calm ? 500 : Math.max(120, 620 - i * 22));
		}
		await wait(900);

		// the plug comes out
		timers.splice(0).forEach(clearInterval);
		root.removeChild(desk);
		root.style.background = '#000';
		hint.textContent = '';
		var beam = el('div', 'position:absolute;left:0;top:50%;width:100%;height:0.2em;margin-top:-0.1em;background:#fff;box-shadow:0 0 1.2em #fff;' +
			'transition:transform .28s ease-in,opacity .5s .25s;');
		root.insertBefore(beam, hint);
		noise(0.3, 110, 0.9, 0.6);
		tone(240, 0.6, 0.2, 'sine', 30);
		await wait(60);
		beam.style.transform = 'scaleX(0.004)';
		beam.style.opacity = '0';
		await wait(1700);
		if (cfg.message) {
			var msg = el('div', 'position:absolute;left:0;right:0;top:50%;margin-top:-0.7em;text-align:center;color:#8a8f96;font:400 1.1em/1.4 ' + MONO + ';', '');
			root.insertBefore(msg, hint);
			await type(msg, cfg.message, 30, 60, true);
		}
		await wait(2200);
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
		document.dispatchEvent(new CustomEvent('unplugged:done'));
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

	window.Unplugged = { play: play, stop: finish };

	(function boot() {
		var c = readConfig();
		var seen = false;
		try { seen = sessionStorage.getItem(ONCE_KEY) === '1'; } catch (e) { /* storage unavailable */ }
		if (c.autoplay && !(c.once === 'session' && seen)) { play(); }
	}());
}());
