/*
 * digitize.js
 *
 * A full-viewport page intro: a dusty workstation wakes up on a black
 * screen with pale cyan windows. Somebody finds out who they are
 * logged in as, gets in through a back door, lists the last commands
 * the machine ran, and runs the final one again. A dialog asks
 * "Aperture Clear?", the answer is yes, and the screen goes white.
 * A tribute to the scene under the arcade in the 2010 movie Tron:
 * Legacy. Everything is drawn and synthesized at run time; nothing is
 * sampled from the film. The commands are props and do nothing.
 *
 * Usage: load it in <head> WITHOUT defer or async, so the page never
 * flashes before the black screen appears.
 *
 *   <script src="digitize.js"></script>
 *
 * Controls: ESC or a click ends it. Scrolling is blocked until then.
 *
 * The intro ends on one bright flash. Visitors who ask their system
 * for reduced motion get a plain fade instead.
 *
 * Optional settings, as data attributes on the script tag (or as keys
 * of a window.DIGITIZE_OPTIONS object defined before the script loads,
 * using the camelCase name, for example { user: "sam" }):
 *
 *   data-user="flynn"      the answer to whoami
 *   data-color="#bdf6ff"   text and window color
 *   data-start="auto"      "auto" starts at once. Browsers block sound
 *                          until the visitor interacts, so an auto
 *                          start is usually silent. "gate" waits on a
 *                          PRESS ANY KEY line first, which lets the
 *                          sound be heard.
 *   data-autoplay="true"   "false" does nothing on load; call
 *                          Digitize.play() yourself.
 *   data-sound="true"      key ticks, and the laser charging up
 *   data-key-sound="true"  any key except ESC pressed during the show
 *                          switches the sound on, since browsers allow
 *                          sound only after the visitor interacts.
 *                          "false" leaves key presses alone
 *   data-volume="0.5"      0 to 1
 *   data-speed="1"         time multiplier for the whole show
 *   data-once="session"    run only once per browser session
 *
 * Script API: Digitize.play(options), Digitize.stop().
 * A "digitize:done" event fires on document when the intro ends.
 */
(function () {
	'use strict';
	if (window.Digitize) { return; }

	var scriptTag = document.currentScript;
	var STOP = {};
	var ONCE_KEY = 'digitize:seen';

	var cfg, root, hint, running = false, phase = '';
	var pending = [], timers = [], actx = null, gateResolve = null;

	function num(v, d) { v = parseFloat(v); return isNaN(v) ? d : v; }

	function readConfig(over) {
		var ds = scriptTag ? scriptTag.dataset : {};
		var win = window.DIGITIZE_OPTIONS || {};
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
		c.user = String(o('user', 'flynn'));
		c.color = String(o('color', '#bdf6ff'));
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

	var HISTORY = ['cd /opt/LLL/controller/laser/', 'vi LLLSDLaserControl.c', 'make', 'make install', './sanity_check',
		'./configure -o test.cfg', 'vi test.cfg', 'vi ~/last_will_and_testament.txt', 'cat /proc/meminfo', 'ps -a -x -u',
		'kill -9 2207', 'kill 2208', 'ps -a -x -u', 'touch /opt/LLL/run/ok', 'LLLSDLaserControl -ok 1'];
	var PROCS = ['Xorg', 'scsi_eh_0', 'hald-addon', 'init', 'kthreadd', 'migration', 'ksoftirqd', 'watchdog', 'events', 'khelper'];
	var pre, cursor, side, dialog, flash, lines, current;

	function windowBox(css, title) {
		var c = cfg.color;
		var w = el('div', 'position:absolute;background:rgba(0,8,10,.92);border:0.12em solid ' + c + ';' +
			'box-shadow:0 0 0.7em rgba(120,230,255,.55);display:flex;flex-direction:column;' + css);
		w.appendChild(el('div', 'background:' + c + ';color:#04161a;text-shadow:none;font-size:0.7em;padding:0.1em 0.8em;' +
			'white-space:pre;overflow:hidden;', title));
		return w;
	}

	function build() {
		var c = cfg.color, narrow = window.innerWidth < 760;
		var size = Math.max(10, Math.min(window.innerWidth * (narrow ? 0.9 : 0.56) / 52 / 0.6, window.innerHeight * 0.84 / 30 / 1.3));
		overlay('background:#000;color:' + c + ';font:700 ' + size + 'px/1.3 "Lucida Console","Cascadia Mono",Consolas,Menlo,monospace;' +
			'text-shadow:0 0 0.5em rgba(120,230,255,.8);');
		if (!narrow) {
			var sw = windowBox('left:2%;top:9%;width:36%;height:52%;opacity:.6;', ' ');
			side = el('pre', 'flex:1;margin:0;padding:0.4em 0.6em;overflow:hidden;font:inherit;font-size:0.72em;white-space:pre;');
			sw.appendChild(side);
			root.appendChild(sw);
		}
		var tw = windowBox('top:5%;bottom:9%;right:3%;left:' + (narrow ? '3%' : '36%') + ';', 'File    Edit    View    Terminal    Tabs    Help');
		pre = el('pre', 'flex:1;margin:0;padding:0.5em 0.9em;overflow:hidden;font:inherit;white-space:pre;');
		tw.appendChild(pre);
		root.appendChild(tw);
		cursor = el('span', 'display:inline-block;width:0.6em;height:1em;vertical-align:text-bottom;background:' + c + ';' +
			'box-shadow:0 0 0.5em ' + c + ';');
		dialog = el('div', 'position:absolute;display:none;left:50%;top:60%;transform:translate(-50%,-50%);background:#e9e6b8;' +
			'color:#3a3a22;text-shadow:none;border:0.14em solid #fffbe0;box-shadow:0 0 1.2em rgba(255,250,200,.6);' +
			'padding:0.9em 2.2em 0.8em;text-align:center;white-space:pre;');
		root.appendChild(dialog);
		flash = el('div', 'position:absolute;left:0;top:0;width:100%;height:100%;background:#eaffff;opacity:0;pointer-events:none;');
		root.appendChild(flash);
	}

	function sideTick() {
		if (!side) { return; }
		function n(max, len) { return ('        ' + Math.floor(Math.random() * max)).slice(-len); }
		var out = ['Mem: ' + n(2000000, 8) + 'k used, ' + n(300000, 7) + 'k free', 'Swap:' + n(400000, 8) + 'k used, ' + n(4000000, 7) + 'k free', '',
			'  PID  VIRT  RES  SHR S %CPU %MEM     TIME+ COMMAND'];
		for (var i = 0; i < PROCS.length; i++) {
			out.push(n(4000, 5) + n(4000, 6) + n(900, 5) + n(900, 5) + ' S ' + n(9, 4) + ' ' + (Math.random() * 8).toFixed(1) + '   ' +
				n(9, 1) + ':' + ('0' + n(59, 2).trim()).slice(-2) + '.' + ('0' + n(99, 2).trim()).slice(-2) + ' ' + PROCS[i]);
		}
		side.textContent = out.join('\n');
	}

	function render() {
		var rows = Math.max(4, Math.floor(pre.clientHeight / (parseFloat(getComputedStyle(pre).lineHeight) || 16)));
		if (lines.length > rows - 1) { lines.splice(0, lines.length - (rows - 1)); }
		pre.textContent = lines.concat([current]).join('\n');
		pre.appendChild(cursor);
	}

	function print(text) { lines.push(current + (text || '')); current = ''; render(); }

	async function command(prompt, text, cps) {
		current = prompt;
		render();
		await wait(650);
		for (var i = 0; i < text.length; i++) {
			current += text.charAt(i);
			render();
			click();
			await wait(1000 / (cps || 12) * (0.5 + Math.random()));
		}
		await wait(380);
		print();
	}

	/* ---------- the show ---------- */

	async function run() {
		lines = [];
		current = '';
		render();
		sideTick();
		timers.push(setInterval(sideTick, 900));
		timers.push(setInterval(function () {
			cursor.style.visibility = cursor.style.visibility === 'hidden' ? 'visible' : 'hidden';
		}, 420));
		if (cfg.start === 'gate') { await gate('PRESS ANY KEY'); }
		phase = 'show';
		hint.textContent = skipText();

		await command('$ ', 'whoami');
		print(cfg.user);
		await command('$ ', 'uname -a');
		print('SolarOS 4.0.1 Generic_50203-02 sun4m i386');
		print('Unknown.Unknown');
		await command('$ ', 'login -n root');
		await wait(500);
		print('Login incorrect');
		await command('login: ', 'backdoor', 7);
		await wait(400);
		print('No home directory specified in password file!');
		await wait(250);
		print('Logging in with home=/');
		await command('# ', 'bin/history');
		for (var i = 0; i < HISTORY.length; i++) {
			print('  ' + (488 + i) + '  ' + HISTORY[i]);
			await wait(70);
		}
		await wait(900);
		await command('# ', 'bin/LLLSDLaserControl -ok 1', 9);

		await wait(500);
		var yes = el('span', 'padding:0 0.3em;', '< Yes >'), no = el('span', 'padding:0 0.3em;', '< No >');
		dialog.appendChild(el('div', 'margin-bottom:0.7em;', 'Aperture Clear?'));
		dialog.appendChild(yes);
		dialog.appendChild(document.createTextNode('        '));
		dialog.appendChild(no);
		dialog.style.display = 'block';
		tone(660, 0.1, 0.1);
		await wait(1500);
		yes.style.background = '#3a3a22';
		yes.style.color = '#e9e6b8';
		click();
		await wait(450);
		dialog.style.display = 'none';
		hint.textContent = '';

		tone(90, 1.5, 0.25, 'sawtooth', 2400);
		await wait(900);
		if (!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
			flash.style.transition = 'opacity ' + (0.55 / cfg.speed) + 's ease-in';
			flash.style.opacity = '1';
			noise(0.9, 900, 0.6, 0.4);
			await wait(900);
		}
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
		document.dispatchEvent(new CustomEvent('digitize:done'));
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

	window.Digitize = { play: play, stop: finish };

	(function boot() {
		var c = readConfig();
		var seen = false;
		try { seen = sessionStorage.getItem(ONCE_KEY) === '1'; } catch (e) { /* storage unavailable */ }
		if (c.autoplay && !(c.once === 'session' && seen)) { play(); }
	}());
}());
