/*
 * reloaded.js
 *
 * A full-viewport page intro: a mint-green terminal on black. A port
 * scan finds one open port, an exploit resets the root password, a
 * login box flashes ACCESS GRANTED, and the operator switches off a
 * city power grid node by node until an alert takes over and the
 * screen goes dark.
 * A tribute to the power station scene in the 2003 movie The Matrix
 * Reloaded. Everything is drawn and synthesized at run time; nothing
 * is sampled from the film. The on-screen wording follows the film,
 * including its typos ("scanneds", "Reseting").
 *
 * Usage: load it in <head> WITHOUT defer or async, so the page never
 * flashes before the black screen appears.
 *
 *   <script src="reloaded.js"></script>
 *
 * Controls: ESC or a click ends it. Scrolling is blocked until then.
 *
 * Optional settings, as data attributes on the script tag (or as keys
 * of a window.RELOADED_OPTIONS object defined before the script loads,
 * using the camelCase name, for example { speed: 2 }):
 *
 *   data-start="auto"      "auto" starts at once. Browsers block sound
 *                          until the visitor interacts, so an auto
 *                          start is usually silent. "gate" waits on a
 *                          PRESS ANY KEY line first, which lets the
 *                          key clicks and beeps be heard.
 *   data-autoplay="true"   "false" does nothing on load; call
 *                          Reloaded.play() yourself.
 *   data-sound="true"      key clicks, beeps, and the power-down
 *   data-key-sound="true"  any key except ESC pressed during the show
 *                          switches the sound on, since browsers allow
 *                          sound only after the visitor interacts.
 *                          "false" leaves key presses alone
 *   data-volume="0.5"      0 to 1
 *   data-speed="1"         time multiplier for the whole show
 *   data-color="#7dffc6"   text color
 *   data-host="10.2.2.2"   address shown in the commands
 *   data-password="Z10N0101"  password shown in the exploit
 *   data-first-node="21"   first grid node switched off
 *   data-last-node="48"    last grid node switched off
 *   data-once="session"    run only once per browser session
 *
 * Script API: Reloaded.play(options), Reloaded.stop().
 * A "reloaded:done" event fires on document when the intro ends.
 */
(function () {
	'use strict';
	if (window.Reloaded) { return; }

	var scriptTag = document.currentScript;
	var STOP = {};
	var ONCE_KEY = 'reloaded:seen';

	var cfg, root, frame, pre, cursor, hint, box;
	var lines, current, running = false, phase = '';
	var pending = [], timers = [], actx = null, gateResolve = null;

	function num(v, d) { v = parseFloat(v); return isNaN(v) ? d : v; }

	function readConfig(over) {
		var ds = scriptTag ? scriptTag.dataset : {};
		var win = window.RELOADED_OPTIONS || {};
		function o(key, def) {
			if (over && over[key] !== undefined) { return over[key]; }
			if (win[key] !== undefined) { return win[key]; }
			return ds[key] !== undefined ? ds[key] : def;
		}
		var first = Math.round(num(o('firstNode', 21), 21));
		return {
			start: String(o('start', 'auto')),
			autoplay: String(o('autoplay', 'true')) !== 'false',
			sound: String(o('sound', 'true')) !== 'false',
			keySound: String(o('keySound', 'true')) !== 'false',
			volume: Math.min(1, Math.max(0, num(o('volume', 0.5), 0.5))),
			speed: Math.max(0.1, num(o('speed', 1), 1)),
			color: String(o('color', '#7dffc6')),
			host: String(o('host', '10.2.2.2')),
			password: String(o('password', 'Z10N0101')),
			firstNode: first,
			lastNode: Math.max(first, Math.round(num(o('lastNode', 48), 48))),
			once: String(o('once', ''))
		};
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

	/* ---------- sound ---------- */

	function audio() {
		if (!cfg.sound) { return null; }
		try {
			actx = actx || new (window.AudioContext || window.webkitAudioContext)();
			return actx.state === 'running' ? actx : null;
		} catch (e) { return null; }
	}

	function unlock() {
		try {
			actx = actx || new (window.AudioContext || window.webkitAudioContext)();
			if (actx.state === 'suspended') { actx.resume(); }
		} catch (e) { /* no sound */ }
	}

	function click() {
		var a = audio();
		if (!a) { return; }
		var n = Math.floor(a.sampleRate * 0.025), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
		for (var i = 0; i < n; i++) { d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3); }
		var src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
		f.type = 'bandpass'; f.frequency.value = 2200 + Math.random() * 1200; f.Q.value = 1.2;
		g.gain.value = 0.22 * cfg.volume;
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

	/* ---------- screen ---------- */

	function el(tag, css, text) {
		var e = document.createElement(tag);
		e.style.cssText = css;
		if (text) { e.textContent = text; }
		return e;
	}

	function build() {
		var c = cfg.color;
		var size = Math.max(9, Math.min(window.innerWidth * 0.9 / 72 / 0.6, window.innerHeight * 0.86 / 30 / 1.3));
		root = el('div', 'position:fixed;left:0;top:0;width:100%;height:100%;z-index:2147483647;overflow:hidden;background:#000;' +
			'opacity:1;transition:opacity .5s;cursor:default;-webkit-user-select:none;user-select:none;color:' + c + ';' +
			'font:700 ' + size + 'px/1.3 "Lucida Console","Cascadia Mono",Consolas,Menlo,monospace;' +
			'text-shadow:0 0 0.45em ' + c + ';');
		root.setAttribute('aria-hidden', 'true');
		frame = el('div', 'position:absolute;left:4%;right:4%;top:5%;bottom:7%;border:0.16em solid ' + c + ';border-right:0;' +
			'box-shadow:0 0 0.6em ' + c + ',inset 0 0 0.6em rgba(125,255,198,.25);transition:opacity .25s,transform .35s;');
		frame.appendChild(el('div', 'position:absolute;top:-0.75em;left:50%;transform:translateX(-50%);background:#000;' +
			'padding:0 0.6em;font-size:0.8em;', '[mobile]'));
		pre = el('pre', 'position:absolute;left:1.2em;right:0.5em;top:0.9em;bottom:0.6em;margin:0;overflow:hidden;font:inherit;white-space:pre;');
		frame.appendChild(pre);
		box = el('div', 'position:absolute;display:none;left:50%;top:46%;transform:translate(-50%,-50%);background:#000;' +
			'border:0.14em solid #9fd8ff;color:#9fd8ff;text-shadow:0 0 0.45em #59b8ff;box-shadow:0 0 0.8em #59b8ff;' +
			'text-align:center;white-space:pre;');
		frame.appendChild(box);
		root.appendChild(frame);
		cursor = el('span', 'display:inline-block;width:0.6em;height:1em;vertical-align:text-bottom;background:' + c + ';' +
			'box-shadow:0 0 0.45em ' + c + ';');
		hint = el('div', 'position:absolute;left:0;right:0;bottom:1.6%;text-align:center;font-size:0.75em;opacity:.55;letter-spacing:.12em;');
		root.appendChild(hint);
		document.documentElement.appendChild(root);
	}

	function render() {
		var rows = Math.max(4, Math.floor(pre.clientHeight / (parseFloat(getComputedStyle(pre).lineHeight) || 16)));
		if (lines.length > rows - 1) { lines.splice(0, lines.length - (rows - 1)); }
		pre.textContent = lines.concat([current]).join('\n');
		pre.appendChild(cursor);
	}

	function print(text) { lines.push(current + (text || '')); current = ''; render(); }

	async function out(list, gap) {
		for (var i = 0; i < list.length; i++) { print(list[i]); await wait(gap); }
	}

	async function type(text, cps) {
		for (var i = 0; i < text.length; i++) {
			current += text.charAt(i);
			render();
			click();
			await wait(1000 / cps * (0.5 + Math.random()));
		}
	}

	async function command(prompt, text) {
		current = prompt;
		render();
		await wait(600);
		await type(text, 14);
		await wait(350);
		print();
	}

	function showBox(title, body, big) {
		box.textContent = '';
		box.appendChild(el('div', 'border-bottom:0.14em solid #9fd8ff;padding:0.1em 1.2em;font-size:' + (big ? '1.3em' : '0.85em') + ';', title));
		var b = el('div', 'padding:' + (big ? '0.7em 1.4em' : '0.5em 1.2em') + ';font-size:' + (big ? '1.5em' : '1em') + ';letter-spacing:.12em;', body);
		box.appendChild(b);
		box.style.display = 'block';
		return b;
	}

	/* ---------- the show ---------- */

	async function run() {
		var h = cfg.host, pw = cfg.password, i;
		lines = [];
		current = '';
		render();
		timers.push(setInterval(function () {
			cursor.style.visibility = cursor.style.visibility === 'hidden' ? 'visible' : 'hidden';
		}, 420));

		if (cfg.start === 'gate') {
			phase = 'gate';
			hint.textContent = 'PRESS ANY KEY';
			await new Promise(function (res, rej) { gateResolve = res; pending.push({ rej: rej, id: 0 }); });
			unlock();
		}
		phase = 'show';
		hint.textContent = skipText();

		await command('# ', 'nmap -v -sS -O ' + h);
		print();
		await out(['Starting nmap V. 2.54BETA25'], 900);
		await out([
			'Insufficient responses for TCP sequencing (3), OS detection may be less',
			'accurate',
			'Interesting ports on ' + h + ':',
			'(The 1539 ports scanned but not shown below are in state: closed)',
			'Port       State       Service',
			'22/tcp     open        ssh',
			'',
			'No exact OS matches for host',
			'',
			'Nmap run completed -- 1 IP address (1 host up) scanneds'
		], 90);

		await command('# ', 'sshnuke ' + h + ' -rootpw="' + pw + '"');
		current = 'Connecting to ' + h + ':ssh ... ';
		render();
		await wait(700);
		print('successful.');
		current = 'Attempting to exploit SSHv1 CRC32 ... ';
		render();
		await wait(1100);
		print('successful.');
		await out(['Reseting root password to "' + pw + '".', 'System open: Access Level <9>'], 260);

		await command('# ', 'ssh ' + h + ' -l root');
		current = 'root@' + h + '\'s password: ';
		render();
		await wait(400);
		var field = showBox('enter password', new Array(pw.length + 1).join('-'));
		await wait(500);
		for (i = 1; i <= pw.length; i++) {
			field.textContent = new Array(i + 1).join('*') + new Array(pw.length - i + 1).join('-');
			click();
			await wait(110);
		}
		await wait(350);
		showBox('RTF CONTROL', 'ACCESS GRANTED', true);
		tone(880, 0.12, 0.12);
		await wait(1500);
		box.style.display = 'none';
		print();
		print();

		await command('RRF-CONTROL> ', 'disable grid nodes ' + cfg.firstNode + ' - ' + cfg.lastNode);
		var count = cfg.lastNode - cfg.firstNode + 1;
		print('Warning: Disabling nodes ' + cfg.firstNode + '-' + cfg.lastNode + ' will disconnect sector 11 (' + (count - 1) + ' nodes)');
		print();
		current = '         ARE YOU SURE? (y/n) ';
		render();
		await wait(1100);
		await type('y', 5);
		await wait(500);
		print();
		print();
		for (i = cfg.firstNode; i <= cfg.lastNode; i++) {
			print('Grid Node ' + i + ' offline...');
			tone(1400, 0.03, 0.05);
			await wait(Math.max(45, 260 - (i - cfg.firstNode) * 22));
		}
		await wait(300);

		var alertBody = showBox('ALERT', 'ERROR : EMERGENCY SYSTEM FAILURE');
		box.style.borderColor = '#fff';
		for (i = 0; i < 6; i++) {
			alertBody.style.background = i % 2 ? 'transparent' : '#9fd8ff';
			alertBody.style.color = i % 2 ? '#9fd8ff' : '#000';
			tone(620, 0.16, 0.12);
			await wait(330);
		}

		// power down: the picture collapses to a line, then nothing
		tone(180, 0.9, 0.2, 'sawtooth', 28);
		frame.style.transform = 'scaleY(0.004)';
		await wait(380);
		frame.style.opacity = '0';
		hint.textContent = '';
		await wait(700);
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
		document.dispatchEvent(new CustomEvent('reloaded:done'));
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

	window.Reloaded = { play: play, stop: finish };

	(function boot() {
		var c = readConfig();
		var seen = false;
		try { seen = sessionStorage.getItem(ONCE_KEY) === '1'; } catch (e) { /* storage unavailable */ }
		if (c.autoplay && !(c.once === 'session' && seen)) { play(); }
	}());
}());
