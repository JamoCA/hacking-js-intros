/*
 * femtocell.js
 *
 * A full-viewport page intro in two screens. First a bare root shell
 * on a small embedded box: somebody types, slowly and not very well,
 * the commands that bring two wireless interfaces up and start a
 * rogue cell. Then a dark desktop on the other end, where a
 * "Connection Established" notice slides in and a terminal pulls
 * file after file off the target over sftp.
 * A tribute to the femtocell scene in the television series
 * Mr. Robot. Everything is drawn and synthesized at run time; nothing
 * is sampled from the show. The commands are props and do nothing.
 *
 * Usage: load it in <head> WITHOUT defer or async, so the page never
 * flashes before the intro appears.
 *
 *   <script src="femtocell.js"></script>
 *
 * Controls: ESC or a click ends it. Scrolling is blocked until then.
 *
 * Optional settings, as data attributes on the script tag (or as keys
 * of a window.FEMTOCELL_OPTIONS object defined before the script
 * loads, using the camelCase name, for example { host: "example.com" }):
 *
 *   data-host="l4713116.e-corp-usa.com"  the machine the files come
 *                          from
 *   data-ssid="E Corp Guest"  the wireless network in the notice
 *   data-files="7"         how many files are fetched, 1 to 12
 *   data-start="auto"      "auto" starts at once. Browsers block sound
 *                          until the visitor interacts, so an auto
 *                          start is usually silent. "gate" waits on a
 *                          PRESS ANY KEY line first, which lets the
 *                          sound be heard.
 *   data-autoplay="true"   "false" does nothing on load; call
 *                          Femtocell.play() yourself.
 *   data-sound="true"      key ticks and a notification chime
 *   data-key-sound="true"  any key except ESC pressed during the show
 *                          switches the sound on, since browsers allow
 *                          sound only after the visitor interacts.
 *                          "false" leaves key presses alone
 *   data-volume="0.5"      0 to 1
 *   data-speed="1"         time multiplier for the whole show
 *   data-once="session"    run only once per browser session
 *
 * Script API: Femtocell.play(options), Femtocell.stop().
 * A "femtocell:done" event fires on document when the intro ends.
 */
(function () {
	'use strict';
	if (window.Femtocell) { return; }

	var scriptTag = document.currentScript;
	var STOP = {};
	var ONCE_KEY = 'femtocell:seen';

	var cfg, root, hint, running = false, phase = '';
	var pending = [], timers = [], actx = null, gateResolve = null;

	function num(v, d) { v = parseFloat(v); return isNaN(v) ? d : v; }

	function readConfig(over) {
		var ds = scriptTag ? scriptTag.dataset : {};
		var win = window.FEMTOCELL_OPTIONS || {};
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
		c.host = String(o('host', 'l4713116.e-corp-usa.com'));
		c.ssid = String(o('ssid', 'E Corp Guest'));
		c.files = Math.min(12, Math.max(1, Math.round(num(o('files', 7), 7))));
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

	var shell, desk, term, toast, unit;

	function rnd(n) { return Math.floor(Math.random() * n); }

	function build() {
		unit = Math.min(window.innerWidth / 62, window.innerHeight / 30);
		overlay('background:#0a0a0f;color:#e4e4e4;font:400 ' + unit + 'px/1.45 Menlo,Consolas,"DejaVu Sans Mono","Courier New",monospace;');
		hint.style.zIndex = '5';
		shell = el('pre', 'position:absolute;left:3%;top:4%;right:3%;bottom:6%;margin:0;font:inherit;white-space:pre-wrap;overflow:hidden;' +
			'display:flex;flex-direction:column;justify-content:flex-end;');
		root.insertBefore(shell, hint);

		desk = el('div', 'position:absolute;left:0;top:0;right:0;bottom:0;display:none;font-size:0.74em;' +
			'background:radial-gradient(ellipse at 70% 60%,#1b3142,#0b151d 75%);');
		var bar = el('div', 'position:absolute;left:0;top:0;right:0;height:2em;line-height:2em;background:#0d1217;color:#c9d1d6;padding:0 1em;' +
			'font-family:"Segoe UI",Arial,sans-serif;', 'Applications     Places');
		bar.appendChild(el('span', 'position:absolute;left:0;right:0;text-align:center;', 'Thu July 3, 11:40 AM'));
		desk.appendChild(bar);
		[['Computer', 4.5], ['Filesystem', 10]].forEach(function (i) {
			var icon = el('div', 'position:absolute;left:1.5em;top:' + i[1] + 'em;width:6em;text-align:center;color:#c9d1d6;font-family:"Segoe UI",Arial,sans-serif;');
			icon.appendChild(el('div', 'width:2.6em;height:1.9em;margin:0 auto 0.4em;border:0.18em solid #8fa3ad;border-radius:0.2em;background:#2a4a5e;'));
			icon.appendChild(el('div', '', i[0]));
			desk.appendChild(icon);
		});
		var win = el('div', 'position:absolute;left:11%;top:9%;width:64%;bottom:9%;background:#050607;border:1px solid #6d777d;' +
			'box-shadow:0 1em 3em rgba(0,0,0,.6);display:flex;flex-direction:column;');
		win.appendChild(el('div', 'flex:0 0 auto;background:linear-gradient(#dfe3e6,#b9c0c5);color:#22282c;text-align:center;line-height:2em;' +
			'font-family:"Segoe UI",Arial,sans-serif;', 'root@kali: /media/001B-9E22'));
		win.appendChild(el('div', 'flex:0 0 auto;background:#e9ebec;color:#22282c;padding:0.2em 0.8em;font-family:"Segoe UI",Arial,sans-serif;',
			'File   Edit   View   Search   Terminal   Help'));
		term = el('pre', 'flex:1 1 auto;margin:0;padding:0.5em 0.8em;font:inherit;font-size:1.25em;line-height:1.3;color:#e4e4e4;overflow:hidden;white-space:pre;');
		win.appendChild(term);
		desk.appendChild(win);
		toast = el('div', 'position:absolute;right:1.5%;top:4em;width:25em;padding:0.9em 1.1em;background:rgba(14,20,25,.94);border:1px solid #33424c;' +
			'color:#e8eef1;font-family:"Segoe UI",Arial,sans-serif;font-size:1.2em;transform:translateX(120%);transition:transform .45s ease-out;');
		toast.appendChild(el('div', 'font-weight:700;margin-bottom:0.3em;', 'Connection Established'));
		toast.appendChild(el('div', 'opacity:.8;', 'You are now connected to the wireless network "' + cfg.ssid + '".'));
		desk.appendChild(toast);
		root.insertBefore(desk, hint);
	}

	function line(text, color) {
		var d = el('div', color ? 'color:' + color + ';' : '', text);
		shell.appendChild(d);
		while (shell.childNodes.length > 40) { shell.removeChild(shell.firstChild); }
		return d;
	}

	// Types a command at a prompt. A mistake is typed, noticed, and rubbed out.
	async function command(prompt, text, slip) {
		var row = line(prompt), cmd = el('span', '', ''), cur = el('span', 'display:inline-block;width:0.6em;height:1.1em;background:#e4e4e4;vertical-align:-0.2em;');
		row.appendChild(cmd);
		row.appendChild(cur);
		await wait(500 + rnd(500));
		if (slip) {
			var at = Math.floor(text.length * 0.6);
			await type(cmd, text.slice(0, at) + slip, 90, 230);
			await wait(520);
			for (var i = 0; i < slip.length; i++) { cmd.textContent = cmd.textContent.slice(0, -1); click(); await wait(130); }
			await type(cmd, text.slice(at), 90, 230);
		} else {
			await type(cmd, text, 80, 210);
		}
		await wait(420);
		noise(0.04, 1500, 0.3);
		row.removeChild(cur);
	}

	/* ---------- the show ---------- */

	async function run() {
		if (cfg.start === 'gate') { await gate('PRESS ANY KEY'); }
		phase = 'show';
		hint.textContent = skipText();
		var P = 'root@femto:~# ', i;

		['BusyBox v1.22.1 built-in shell (ash)', 'Enter \'help\' for a list of built-in commands.', '',
			' -----------------------------------------------------',
			'  FEMTO-OS  field build r4471', ' -----------------------------------------------------',
			'  * one part patience', '  * one part nerve', '  * no witnesses. stir. do not shake.',
			' -----------------------------------------------------'].forEach(function (s) { line(s); });
		await command(P, 'ifconfig wlan0 up');
		await command(P, 'ifconfig wlan1 up', 'q');
		await command(P, './enable_femtocell.sh');
		var steps = ['[+] interfaces: wlan0 up, wlan1 up', '[+] bridging wlan0 <-> wlan1', '[+] cell broadcast started on band 4',
			'[*] waiting for handsets ...', '[+] 1 handset attached', '[+] 3 handsets attached', '[+] tunnel open to collector'];
		for (i = 0; i < steps.length; i++) {
			await wait(i === 4 ? 1500 : 380);
			line(steps[i], steps[i].charAt(1) === '*' ? '#d8c35a' : '#7fdc8a');
			noise(0.02, 2800, 0.08);
		}
		line(P).appendChild(el('span', 'display:inline-block;width:0.6em;height:1.1em;background:#e4e4e4;vertical-align:-0.2em;'));
		await wait(1300);

		// the other end
		shell.style.display = 'none';
		desk.style.display = 'block';
		var K = 'root@kali:/media/001B-9E22# ';
		term.textContent = K;
		await wait(700);
		toast.style.transform = 'translateX(0)';
		tone(784, 0.12, 0.12, 'sine');
		tone(1175, 0.3, 0.1, 'sine');
		await wait(900);
		await type(term, 'sftp root@' + cfg.host, 35, 80);
		term.textContent += '\nroot@' + cfg.host + '\'s password: ';
		await wait(1100);
		term.textContent += '\nConnected to ' + cfg.host + '.\nsftp> ';
		await wait(400);
		await type(term, 'cd /collected', 35, 80);
		term.textContent += '\nsftp> ';
		await wait(300);
		await type(term, 'mget ./*', 35, 80);
		toast.style.transform = 'translateX(120%)';
		for (i = 0; i < cfg.files; i++) {
			var name = 'droid-' + (1000 + rnd(8999)) + '-20150706', size = 36000 + rnd(22000), base = term.textContent +
				'\nFetching /collected/' + name + ' to /' + name + '\n/collected/' + name + '  ';
			for (var pct = 0; pct <= 100; pct += 12 + rnd(22)) {
				var p = Math.min(100, pct);
				term.textContent = base + (p < 100 ? ' ' : '') + p + '%  ' + Math.round(size * p / 100) + 'KB  ' + (11 + rnd(3)) + '.' + rnd(10) + 'MB/s  00:0' + (3 - Math.floor(p / 34));
				noise(0.015, 3400, 0.05);
				await wait(110);
			}
			term.textContent = base + '100%  ' + size + 'KB  ' + (12 + rnd(2)) + '.' + rnd(10) + 'MB/s  00:03';
		}
		term.textContent += '\nsftp> ';
		await wait(1600);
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
		document.dispatchEvent(new CustomEvent('femtocell:done'));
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

	window.Femtocell = { play: play, stop: finish };

	(function boot() {
		var c = readConfig();
		var seen = false;
		try { seen = sessionStorage.getItem(ONCE_KEY) === '1'; } catch (e) { /* storage unavailable */ }
		if (c.autoplay && !(c.once === 'session' && seen)) { play(); }
	}());
}());
