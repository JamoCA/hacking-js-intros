/*
 * gatekeeper.js
 *
 * A full-viewport page intro: a mid-1990s company web page loads in
 * strips, then a password prompt. The mouse pointer ignores the
 * password box, drifts to a tiny pi symbol in the corner of the page,
 * and clicks it with two keys held down. The back door opens: columns
 * of records pour past while a red UNAUTHORIZED ACCESS banner flashes.
 * A tribute to the pi symbol scene in the 1995 movie The Net.
 * Everything is drawn and synthesized at run time; nothing is sampled
 * from the film.
 *
 * Usage: load it in <head> WITHOUT defer or async, so the page never
 * flashes before the intro appears.
 *
 *   <script src="gatekeeper.js"></script>
 *
 * Controls: ESC or a click ends it. Scrolling is blocked until then.
 *
 * Optional settings, as data attributes on the script tag (or as keys
 * of a window.GATEKEEPER_OPTIONS object defined before the script
 * loads, using the camelCase name, for example { site: "Acme Power" }):
 *
 *   data-site="Houston Electric Utilities"  the name on the web page
 *   data-tagline="Internet Access Point"    the line under the name
 *   data-guard="Gatekeeper"  the security product named on the page
 *   data-alert="UNAUTHORIZED ACCESS"        the banner text
 *   data-start="auto"      "auto" starts at once. Browsers block sound
 *                          until the visitor interacts, so an auto
 *                          start is usually silent. "gate" waits on a
 *                          PRESS ANY KEY line first, which lets the
 *                          sound be heard.
 *   data-autoplay="true"   "false" does nothing on load; call
 *                          Gatekeeper.play() yourself.
 *   data-sound="true"      a click, a buzzer, and data chatter
 *   data-key-sound="true"  any key except ESC pressed during the show
 *                          switches the sound on, since browsers allow
 *                          sound only after the visitor interacts.
 *                          "false" leaves key presses alone
 *   data-volume="0.5"      0 to 1
 *   data-speed="1"         time multiplier for the whole show
 *   data-once="session"    run only once per browser session
 *
 * Script API: Gatekeeper.play(options), Gatekeeper.stop().
 * A "gatekeeper:done" event fires on document when the intro ends.
 */
(function () {
	'use strict';
	if (window.Gatekeeper) { return; }

	var scriptTag = document.currentScript;
	var STOP = {};
	var ONCE_KEY = 'gatekeeper:seen';

	var cfg, root, hint, running = false, phase = '';
	var pending = [], timers = [], actx = null, gateResolve = null;

	function num(v, d) { v = parseFloat(v); return isNaN(v) ? d : v; }

	function readConfig(over) {
		var ds = scriptTag ? scriptTag.dataset : {};
		var win = window.GATEKEEPER_OPTIONS || {};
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
		c.site = String(o('site', 'Houston Electric Utilities'));
		c.tagline = String(o('tagline', 'Internet Access Point'));
		c.guard = String(o('guard', 'Gatekeeper'));
		c.alert = String(o('alert', 'UNAUTHORIZED ACCESS')).toUpperCase();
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

	var pages, banner, pointer, pi, keys, dataBox, dataText, alertBox, unit;

	function rnd(n) { return Math.floor(Math.random() * n); }

	function build() {
		unit = Math.min(window.innerWidth / 60, window.innerHeight / 36);
		overlay('background:#b7b1dd;color:#1b2350;font:700 ' + unit + 'px/1.3 Arial,Helvetica,sans-serif;');
		hint.style.zIndex = '5';
		pages = el('div', 'position:absolute;left:0;top:0;width:100%;height:200%;transition:transform 1.1s ease-in-out;');

		// page one: the welcome banner
		banner = el('div', 'position:absolute;left:7%;right:7%;top:4%;height:25%;box-sizing:border-box;border:0.3em solid #f4f2fb;' +
			'outline:0.14em solid #0b1338;background:linear-gradient(#0b1338,#0b1338 68%,#1d44b4);display:flex;align-items:center;' +
			'clip-path:inset(0 0 100% 0);');
		var badge = el('div', 'flex:0 0 auto;width:7.5em;height:7.5em;margin:0 2em 0 2.4em;border-radius:50%;background:#c2331f;position:relative;');
		[[5.6, 2.2, 0], [5.6, 2.2, 60], [5.6, 2.2, 120]].forEach(function (r) {
			badge.appendChild(el('div', 'position:absolute;left:50%;top:50%;width:' + r[0] + 'em;height:' + r[1] + 'em;margin:-' + (r[1] / 2) + 'em 0 0 -' +
				(r[0] / 2) + 'em;border:0.16em solid #f2c230;border-radius:50%;box-sizing:border-box;transform:rotate(' + r[2] + 'deg);'));
		});
		badge.appendChild(el('div', 'position:absolute;left:50%;top:50%;width:1em;height:1em;margin:-0.5em 0 0 -0.5em;border-radius:50%;background:#f2c230;'));
		var words = el('div', 'flex:1 1 auto;min-width:0;');
		words.appendChild(el('div', 'font:italic 900 2em/1.2 Arial,Helvetica,sans-serif;color:#2fc4f4;', 'Welcome to'));
		words.appendChild(el('div', 'font:400 4.6em/1.05 Haettenschweiler,Impact,"Arial Narrow",sans-serif;color:#f6f4ff;white-space:nowrap;' +
			'transform:scaleY(1.25);transform-origin:left center;margin:0.12em 0;', cfg.site));
		words.appendChild(el('div', 'font:italic 900 2em/1.2 Arial,Helvetica,sans-serif;color:#2fc4f4;', cfg.tagline));
		banner.appendChild(badge);
		banner.appendChild(words);
		pages.appendChild(banner);
		pages.appendChild(el('div', 'position:absolute;right:8%;top:30.5%;font-size:1.05em;', 'Served by Dual T1'));
		pages.appendChild(el('div', 'position:absolute;left:8%;top:34%;font-size:1.25em;', 'Mainframe access for authorized users. Scroll down to sign in.'));

		// page two: the password prompt
		pages.appendChild(el('div', 'position:absolute;left:0;right:0;top:58%;text-align:center;font:italic 900 1.7em/1.2 Arial,Helvetica,sans-serif;',
			'Please Enter Your Password:'));
		pages.appendChild(el('div', 'position:absolute;left:14%;right:14%;top:62%;height:2.4em;background:#cdc8ea;' +
			'border:0.14em solid;border-color:#5a5890 #f3f1fb #f3f1fb #5a5890;'));
		var guard = el('div', 'position:absolute;left:0;right:0;top:86%;text-align:center;font-size:1.3em;');
		guard.appendChild(el('span', '', 'Protected by '));
		guard.appendChild(el('span', 'font:900 1.5em "Arial Rounded MT Bold","Arial Black",Arial,sans-serif;color:#4a66d8;margin:0 0.15em;' +
			'text-shadow:0.05em 0.05em 0 #f6f4ff,-0.05em -0.05em 0 #f6f4ff,0.05em -0.05em 0 #f6f4ff,-0.05em 0.05em 0 #f6f4ff,0.12em 0.12em 0 #1b2350;', cfg.guard));
		guard.appendChild(el('span', 'font-size:0.55em;vertical-align:1.6em;', 'TM'));
		guard.appendChild(el('span', '', ' Software'));
		pages.appendChild(guard);
		pi = el('div', 'position:absolute;right:2.2%;top:96.2%;font:400 1.5em/1 "Times New Roman",Times,serif;color:#55507e;padding:0.1em 0.2em;', String.fromCharCode(960));
		pages.appendChild(pi);
		root.insertBefore(pages, hint);

		keys = el('div', 'position:absolute;left:2.5%;bottom:5%;opacity:0;transition:opacity .3s;font:700 0.9em/1 Arial,Helvetica,sans-serif;');
		['CTRL', 'SHIFT'].forEach(function (k) {
			keys.appendChild(el('span', 'display:inline-block;margin-right:0.5em;padding:0.55em 0.9em;border-radius:0.3em;background:#f4f2fb;color:#1b2350;' +
				'box-shadow:0 0.22em 0 #55507e;', k));
		});
		root.insertBefore(keys, hint);

		pointer = el('div', 'position:absolute;left:50%;top:60%;width:1.3em;height:1.9em;opacity:0;z-index:3;' +
			'transition:left 1.5s cubic-bezier(.4,0,.2,1),top 1.5s cubic-bezier(.4,0,.2,1),opacity .3s;');
		pointer.innerHTML = '<svg viewBox="0 0 13 19" width="100%" height="100%"><path d="M1 1v14.5l3.6-3.3 2.5 5.4 2.1-1-2.5-5.2H12z" fill="#111" stroke="#fff" stroke-width="1"/></svg>';
		root.insertBefore(pointer, hint);

		dataBox = el('div', 'position:absolute;left:0;top:0;right:0;bottom:0;background:#06102c;display:none;z-index:2;');
		var frame = el('div', 'position:absolute;left:5%;right:5%;top:5%;bottom:6%;border:0.12em solid #b9d4e6;overflow:hidden;');
		dataText = el('pre', 'margin:0;padding:0.6em 1.4em;font:700 0.92em/1.25 "Courier New",Courier,monospace;color:#3fd0a8;white-space:pre;');
		frame.appendChild(dataText);
		dataBox.appendChild(frame);
		root.insertBefore(dataBox, hint);

		alertBox = el('div', 'position:absolute;left:0;top:0;right:0;bottom:0;background:#39445c;display:none;z-index:4;');
		var band = el('div', 'position:absolute;left:0;right:0;top:24%;height:52%;background:#e2271c;display:flex;align-items:center;justify-content:center;' +
			'text-align:center;color:#d9d3f2;font:900 5.4em/1.05 "Arial Black",Arial,Helvetica,sans-serif;letter-spacing:0.04em;');
		band.appendChild(el('div', 'transform:scaleX(1.18);max-width:80%;', cfg.alert));
		alertBox.appendChild(band);
		root.insertBefore(alertBox, hint);
	}

	function pad(s, n) { s = String(s); while (s.length < n) { s += ' '; } return s; }

	function record() {
		var names = ['ALVAREZ', 'BENNETT', 'CHO', 'DEVLIN', 'EAMES', 'FOSTER', 'GRANT', 'HOLT', 'IVERSON', 'JUNG', 'KLINE', 'LOMAX', 'MARSH', 'NOLAN', 'ORTIZ', 'PRICE'];
		return pad(100000 + rnd(899999), 10) + pad(names[rnd(names.length)], 12) + pad(['ACTIVE', 'CLOSED', 'HOLD', 'ACTIVE'][rnd(4)], 9) +
			pad(rnd(99999) + '.' + (10 + rnd(89)), 12) + pad(rnd(9999), 7) + pad('0x' + (4096 + rnd(61439)).toString(16).toUpperCase(), 9) +
			pad(rnd(999999), 9) + (rnd(5) ? '' : '  **');
	}

	function pour() {
		var rows = [], head = pad('ACCOUNT', 10) + pad('LAST', 12) + pad('STAT', 9) + pad('BALANCE', 12) + pad('UNIT', 7) + pad('KEY', 9) + 'REF\n' +
			new Array(74).join('-') + '\n';
		for (var i = 0; i < 40; i++) { rows.push(record()); }
		dataText.textContent = head + rows.join('\n');
		timers.push(setInterval(function () {
			rows.splice(0, 3);
			rows.push(record(), record(), record());
			dataText.textContent = head + rows.join('\n');
			if (alertBox.style.display === 'none') { noise(0.02, 3200 + rnd(1500), 0.07); }
		}, 60));
	}

	/* ---------- the show ---------- */

	async function run() {
		if (cfg.start === 'gate') { await gate('PRESS ANY KEY'); }
		phase = 'show';
		hint.textContent = skipText();

		// the page arrives the way pages did over a modem: in strips
		await wait(700);
		for (var i = 1; i <= 8; i++) {
			banner.style.clipPath = 'inset(0 0 ' + (100 - i * 12.5) + '% 0)';
			noise(0.03, 900, 0.08);
			await wait(150);
		}
		await wait(1900);
		pages.style.transform = 'translateY(-50%)';
		await wait(1900);

		// the pointer passes the password box and goes for the corner
		pointer.style.opacity = '1';
		await wait(600);
		var r = pi.getBoundingClientRect();
		pointer.style.left = (r.left + r.width * 0.3) + 'px';
		pointer.style.top = (r.top + r.height * 0.35) + 'px';
		await wait(1700);
		keys.style.opacity = '1';
		pi.style.color = '#1b2350';
		tone(180, 0.05, 0.1);
		await wait(650);
		click();
		pi.style.background = '#1b2350';
		pi.style.color = '#f4f2fb';
		await wait(420);

		pointer.style.display = 'none';
		keys.style.display = 'none';
		dataBox.style.display = 'block';
		pour();
		await wait(1900);
		for (var k = 0; k < 7; k++) {
			alertBox.style.display = 'block';
			tone(150, 0.38, 0.22, 'sawtooth');
			tone(226, 0.38, 0.12, 'square');
			await wait(k === 6 ? 1500 : 480);
			if (k === 6) { break; }
			alertBox.style.display = 'none';
			await wait(k % 3 === 2 ? 1300 : 340);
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
		document.dispatchEvent(new CustomEvent('gatekeeper:done'));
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

	window.Gatekeeper = { play: play, stop: finish };

	(function boot() {
		var c = readConfig();
		var seen = false;
		try { seen = sessionStorage.getItem(ONCE_KEY) === '1'; } catch (e) { /* storage unavailable */ }
		if (c.autoplay && !(c.once === 'session' && seen)) { play(); }
	}());
}());
