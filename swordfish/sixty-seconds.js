/*
 * sixty-seconds.js
 *
 * A full-viewport page intro: glowing blue type on black, and a clock
 * counting down from sixty. A compiler window fills with code, a wall
 * of account names is tried one after another, an address comes up,
 * passwords are refused, and with a second or two left the screen
 * turns green: ACCESS GRANTED.
 * A tribute to the sixty-second test in the 2001 movie Swordfish.
 * Everything is drawn and synthesized at run time; nothing is sampled
 * from the film. It is a light show: it does not talk to anything.
 *
 * Usage: load it in <head> WITHOUT defer or async, so the page never
 * flashes before the intro appears.
 *
 *   <script src="sixty-seconds.js"></script>
 *
 * Controls: ESC or a click ends it. Scrolling is blocked until then.
 *
 * Optional settings, as data attributes on the script tag (or as keys
 * of a window.SIXTY_SECONDS_OPTIONS object defined before the script
 * loads, using the camelCase name, for example { org: "MY SITE" }):
 *
 *   data-org="DEPARTMENT OF DEFENSE"  whose system it is
 *   data-result="ACCESS GRANTED"      the last line
 *   data-ip="213.225.312.5"  the address shown. The default is not a
 *                          real address: no part of one can be over
 *                          255.
 *   data-color="#2f8dff"   the color of the type
 *   data-start="auto"      "auto" starts at once. Browsers block sound
 *                          until the visitor interacts, so an auto
 *                          start is usually silent. "gate" waits on a
 *                          PRESS ANY KEY line first, which lets the
 *                          sound be heard.
 *   data-autoplay="true"   "false" does nothing on load; call
 *                          SixtySeconds.play() yourself.
 *   data-sound="true"      key ticks, a low pulse, buzzers, and a chime
 *   data-key-sound="true"  any key except ESC pressed during the show
 *                          switches the sound on, since browsers allow
 *                          sound only after the visitor interacts.
 *                          "false" leaves key presses alone
 *   data-volume="0.5"      0 to 1
 *   data-speed="1"         time multiplier for the whole show
 *   data-once="session"    run only once per browser session
 *
 * Script API: SixtySeconds.play(options), SixtySeconds.stop().
 * A "sixtyseconds:done" event fires on document when the intro ends.
 */
(function () {
	'use strict';
	if (window.SixtySeconds) { return; }

	var scriptTag = document.currentScript;
	var STOP = {};
	var ONCE_KEY = 'sixtyseconds:seen';

	var cfg, root, hint, running = false, phase = '';
	var pending = [], timers = [], actx = null, gateResolve = null;

	function num(v, d) { v = parseFloat(v); return isNaN(v) ? d : v; }

	function readConfig(over) {
		var ds = scriptTag ? scriptTag.dataset : {};
		var win = window.SIXTY_SECONDS_OPTIONS || {};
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
		c.org = String(o('org', 'DEPARTMENT OF DEFENSE')).toUpperCase();
		c.result = String(o('result', 'ACCESS GRANTED')).toUpperCase();
		c.ip = String(o('ip', '213.225.312.5'));
		c.color = String(o('color', '#2f8dff'));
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

	var CODE = ['LOOP PEEKCOPY(CHAR *COPYBUFFER)', 'CHAR SUPER[200]', 'INT BLOCKPORT = -1', 'INT GLOBAL.CHAR.PORT = 1', 'INT LASTBYTE = -1,LASTCHP = -1',
		'LOCK TOTALBYTES = 0;', 'CHARPTR = CH;', 'FILE = F;', 'CH = CHPARRAY;', 'IF (CH != NULL)', 'ENTERIF(TMP ARRAY BASE BYTE NULL'];
	var NAMES = ['SUPPORT', 'CUSTSUP', 'DATABASE', 'CATALOG', 'USER', 'GUEST', 'TOUR', 'SYSDIAG', 'SAVE', 'TAR', 'DEVICE', 'DEVADMIN', 'ANON', 'ANONYMOUS',
		'UUCP', 'NUUCP', 'RSM', 'RSMADM', 'RUSR', 'SALES', 'SAS', 'BACKUP', 'SAVEP', 'FIELD'];
	var SIDE = ['ADM', 'UUCP', 'BIN', 'SYS', '123', 'ADDUSER', 'ADMIN', 'ANON', 'ANONUUCP', 'ANONYMOUS', 'ASG', 'AUDIT', 'AUTH', 'BACHAPPL', 'BACKUP', 'BATCH',
		'BBH', 'BLAST', 'BUPSCHED', 'CBM', 'CBMTEST', 'CHECKFSYS', 'CONTROL', 'CRON', 'CSR', 'DAEMON', 'DBADMIN', 'DEMO', 'DIAG', 'DOSCALL'];

	var stage, clock, unit, t0, frozen = null, glow;

	function rnd(n) { return Math.floor(Math.random() * n); }

	function build() {
		unit = Math.min(window.innerWidth / 54, window.innerHeight / 30);
		glow = 'text-shadow:0 0 0.45em ' + cfg.color + ',0 0 1.2em ' + cfg.color + ';';
		overlay('background:radial-gradient(ellipse at 50% 55%,#03102c,#01030a 70%);color:' + cfg.color + ';text-transform:uppercase;letter-spacing:0.14em;' +
			'font:700 ' + unit + 'px/1.35 Bahnschrift,Eurostile,"Agency FB","Lucida Console",Consolas,monospace;' + glow);
		clock = el('div', 'position:absolute;right:4%;top:4%;font-size:2.6em;line-height:1;font-variant-numeric:tabular-nums;');
		root.insertBefore(clock, hint);
		root.insertBefore(el('div', 'position:absolute;right:4%;top:calc(4% + 3.2em);font-size:0.7em;opacity:.7;', 'SECONDS REMAINING'), hint);
		stage = el('div', 'position:absolute;left:0;top:0;right:0;bottom:0;');
		root.insertBefore(stage, hint);
		frozen = null;
	}

	function clear() { while (stage.firstChild) { stage.removeChild(stage.firstChild); } }

	function tick() {
		// the clock runs fast: sixty seconds go by in about fourteen
		var left = frozen !== null ? frozen : Math.max(0.61, 60 - (Date.now() - t0) / 1000 * cfg.speed * 4.3);
		clock.textContent = (left < 10 ? '0' : '') + left.toFixed(2);
		clock.style.color = left < 10 && frozen === null ? '#ff4a4a' : '';
		return left;
	}

	/* ---------- the show ---------- */

	async function run() {
		clock.textContent = '60.00';
		if (cfg.start === 'gate') { await gate('PRESS ANY KEY'); }
		phase = 'show';
		hint.textContent = skipText();
		t0 = Date.now();
		var beat = 0;
		timers.push(setInterval(function () {
			var left = tick();
			if (frozen === null && Math.floor(left) !== beat) { beat = Math.floor(left); tone(left < 10 ? 880 : 440, 0.05, 0.05, 'sine'); }
		}, 40));
		var i;

		// 1. the compiler window
		var win = el('div', 'position:absolute;left:14%;right:14%;top:20%;height:58%;border:1px solid ' + cfg.color + ';box-shadow:0 0 1.2em ' + cfg.color +
			',inset 0 0 1.2em rgba(47,141,255,.25);');
		win.appendChild(el('div', 'padding:0.25em 0.9em;border-bottom:1px solid ' + cfg.color + ';font-size:0.75em;', 'COMPILER'));
		var code = el('div', 'position:absolute;left:5%;top:16%;white-space:pre;font-size:0.9em;');
		var ips = el('div', 'position:absolute;right:5%;top:16%;white-space:pre;text-align:right;font-size:0.9em;');
		win.appendChild(code);
		win.appendChild(ips);
		stage.appendChild(win);
		await wait(500);
		for (i = 0; i < CODE.length; i++) {
			var row = el('div', '', '');
			code.appendChild(row);
			for (var k = 0; k < CODE[i].length; k += 3) {
				row.textContent = CODE[i].slice(0, k + 3);
				click();
				await wait(26);
			}
			if (i < 7) { ips.appendChild(el('div', '', (130 + rnd(120)) + '.' + rnd(256) + '.' + (256 + rnd(99)) + '.' + rnd(256))); }
			await wait(70);
		}
		await wait(500);

		// 2. account names, tried one after another
		clear();
		var side = el('div', 'position:absolute;left:3%;top:16%;bottom:6%;width:17%;overflow:hidden;font-size:0.72em;line-height:1.25;white-space:pre;' +
			'border-right:1px solid ' + cfg.color + ';');
		side.textContent = SIDE.join('\n');
		stage.appendChild(side);
		var cols = [];
		for (i = 0; i < 3; i++) {
			cols.push(el('div', 'position:absolute;left:' + (27 + i * 23) + '%;top:22%;font-size:1.45em;line-height:1.3;white-space:pre;'));
			stage.appendChild(cols[i]);
		}
		var block = el('span', 'display:inline-block;width:0.7em;height:1.05em;background:' + cfg.color + ';box-shadow:0 0 0.6em ' + cfg.color +
			';vertical-align:-0.15em;');
		for (i = 0; i < NAMES.length; i++) {
			var col = cols[Math.floor(i / 8)], cell = el('div', '', '');
			col.appendChild(cell);
			cell.appendChild(block);
			await wait(60);
			cell.textContent = NAMES[i];
			noise(0.02, 2600, 0.12);
			side.scrollTop = i * unit * 0.9;
			await wait(150 - i * 3);
		}
		await wait(500);

		// 3. the address, and the passwords it turns down
		clear();
		var ip = el('div', 'position:absolute;left:0;right:0;top:26%;text-align:center;font-size:5em;line-height:1;');
		stage.appendChild(ip);
		for (i = 1; i <= cfg.ip.length; i++) {
			ip.textContent = cfg.ip.slice(0, i);
			click();
			await wait(55);
		}
		var pass = el('div', 'position:absolute;left:0;right:0;top:52%;text-align:center;font-size:1.7em;');
		var verdict = el('div', 'position:absolute;left:0;right:0;top:64%;text-align:center;font-size:1.7em;color:#ff4a4a;text-shadow:0 0 0.5em #ff2020;');
		stage.appendChild(pass);
		stage.appendChild(verdict);
		for (i = 0; i < 5; i++) {
			verdict.textContent = '';
			for (var n = 0; n < 9 - i; n++) {
				var s = '';
				for (var c = 0; c < 10; c++) { s += 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#$%'.charAt(rnd(37)); }
				pass.textContent = 'PASSWORD: ' + s;
				noise(0.015, 3000, 0.08);
				await wait(45);
			}
			if (i === 4) { break; }
			verdict.textContent = 'ACCESS DENIED';
			tone(130, 0.22, 0.2, 'sawtooth');
			await wait(520 - i * 90);
		}

		// 4. in
		frozen = tick();
		clear();
		clock.style.color = '';
		var seal = el('div', 'position:absolute;left:50%;top:50%;width:19em;height:19em;margin:-9.5em 0 0 -9.5em;border-radius:50%;opacity:.4;' +
			'border:0.5em double ' + cfg.color + ';box-shadow:0 0 3em ' + cfg.color + ',inset 0 0 3em ' + cfg.color + ';');
		seal.appendChild(el('div', 'position:absolute;left:24%;top:24%;right:24%;bottom:24%;border-radius:50%;border:0.15em solid ' + cfg.color + ';'));
		stage.appendChild(seal);
		stage.appendChild(el('div', 'position:absolute;left:0;right:0;top:36%;text-align:center;font-size:1.5em;letter-spacing:0.3em;color:#bfe0ff;', cfg.org));
		var granted = el('div', 'position:absolute;left:0;right:0;top:45%;text-align:center;font-size:3.6em;line-height:1.1;letter-spacing:0.22em;color:#48ff5e;' +
			'text-shadow:0 0 0.4em #25e040,0 0 1.1em #25e040;', cfg.result);
		stage.appendChild(granted);
		tone(660, 0.5, 0.18, 'sine');
		tone(990, 0.9, 0.14, 'sine');
		for (i = 0; i < 4; i++) {
			granted.style.visibility = i % 2 ? 'hidden' : 'visible';
			await wait(120);
		}
		granted.style.visibility = 'visible';
		await wait(2600);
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
		document.dispatchEvent(new CustomEvent('sixtyseconds:done'));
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

	window.SixtySeconds = { play: play, stop: finish };

	(function boot() {
		var c = readConfig();
		var seen = false;
		try { seen = sessionStorage.getItem(ONCE_KEY) === '1'; } catch (e) { /* storage unavailable */ }
		if (c.autoplay && !(c.once === 'session' && seen)) { play(); }
	}());
}());
