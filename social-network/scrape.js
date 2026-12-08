/*
 * scrape.js
 *
 * A full-viewport page intro: one long night at a dorm room desk,
 * told in windows. On the left a blog post is typed, timestamp by
 * timestamp. On the right an open photo directory is listed, a
 * terminal downloads it, and a folder fills with pictures. By two in
 * the morning the new site has so many hits that the network falls
 * over.
 * A tribute to the opening night of the 2010 movie The Social
 * Network. Everything is drawn and synthesized at run time; nothing
 * is sampled from the film. The address is a reserved example domain
 * and nothing is downloaded.
 *
 * The pictures come from one image, faces.jpg, which sits next to
 * this script: a grid of small portraits, shown one cell at a time
 * with a CSS background offset. The people in it are not real; the
 * image was made by an image model. Without the image the script
 * draws silhouettes instead.
 *
 * Usage: load it in <head> WITHOUT defer or async, so the page never
 * flashes before the intro appears.
 *
 *   <script src="scrape.js"></script>
 *
 * Controls: ESC or a click ends it. Scrolling is blocked until then.
 *
 * Optional settings, as data attributes on the script tag (or as keys
 * of a window.SCRAPE_OPTIONS object defined before the script
 * loads, using the camelCase name, for example { blog: "mylog" }):
 *
 *   data-blog="dormlog"    the name of the blog
 *   data-houses="Kirkland|Adams"  the two houses, separated by |
 *   data-hits="22000"      where the hit counter stops
 *   data-sheet="faces.jpg" the picture sheet. The default is faces.jpg
 *                          in the same folder as this script; "none"
 *                          draws silhouettes instead
 *   data-sheet-cols="6"    how many pictures across the sheet
 *   data-sheet-rows="4"    how many pictures down
 *   data-start="auto"      "auto" starts at once. Browsers block sound
 *                          until the visitor interacts, so an auto
 *                          start is usually silent. "gate" waits on a
 *                          PRESS ANY KEY line first, which lets the
 *                          sound be heard.
 *   data-autoplay="true"   "false" does nothing on load; call
 *                          Scrape.play() yourself.
 *   data-sound="true"      key ticks
 *   data-key-sound="true"  any key except ESC pressed during the show
 *                          switches the sound on, since browsers allow
 *                          sound only after the visitor interacts.
 *                          "false" leaves key presses alone
 *   data-volume="0.5"      0 to 1
 *   data-speed="1"         time multiplier for the whole show
 *   data-once="session"    run only once per browser session
 *
 * Script API: Scrape.play(options), Scrape.stop().
 * A "scrape:done" event fires on document when the intro ends.
 */
(function () {
	'use strict';
	if (window.Scrape) { return; }

	var scriptTag = document.currentScript;
	var STOP = {};
	var ONCE_KEY = 'scrape:seen';

	var cfg, root, hint, running = false, phase = '';
	var pending = [], timers = [], actx = null, gateResolve = null;

	function num(v, d) { v = parseFloat(v); return isNaN(v) ? d : v; }

	function readConfig(over) {
		var ds = scriptTag ? scriptTag.dataset : {};
		var win = window.SCRAPE_OPTIONS || {};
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
		c.blog = String(o('blog', 'dormlog'));
		c.houses = String(o('houses', 'Kirkland|Adams')).split('|');
		if (c.houses.length < 2 || !c.houses[1]) { c.houses[1] = 'Adams'; }
		c.hits = Math.max(100, Math.round(num(o('hits', 22000), 22000)));
		var beside = '';
		try { beside = new URL('faces.jpg', scriptTag.src).href; } catch (e) {}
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

	async function type(node, str, lo, hi, quiet) {
		for (var i = 0; i < str.length; i++) {
			node.textContent += str.charAt(i);
			if (!quiet && str.charAt(i) !== ' ') { click(); }
			await wait(lo + Math.random() * (hi - lo));
		}
	}

	var post, browser, browserTitle, term, grid, gridTitle, caption, unit, shots = 0, order = [];
	var UI = '"Segoe UI",Tahoma,Arial,sans-serif';

	function rnd(n) { return Math.floor(Math.random() * n); }

	function win(css, title) {
		var w = el('div', 'position:absolute;background:#f4f4f1;border:1px solid #5f6468;box-shadow:0.2em 0.4em 1.2em rgba(0,0,0,.45);display:flex;' +
			'flex-direction:column;overflow:hidden;' + css);
		var bar = el('div', 'flex:0 0 auto;height:1.7em;line-height:1.7em;padding:0 0.6em;background:linear-gradient(#e6e9ec,#b8c0c8);color:#2b2f33;' +
			'font:700 0.72em/1.7 ' + UI + ';white-space:nowrap;');
		var name = el('span', '', title);
		bar.appendChild(name);
		[0, 1, 2].forEach(function (i) {
			bar.appendChild(el('span', 'float:right;width:0.8em;height:0.8em;margin:0.45em 0 0 0.3em;border-radius:50%;border:1px solid #6b7379;background:#dfe4e8;'));
		});
		w.appendChild(bar);
		var body = el('div', 'flex:1 1 auto;position:relative;overflow:hidden;');
		w.appendChild(body);
		root.insertBefore(w, hint);
		return { body: body, name: name };
	}

	function build() {
		unit = Math.min(window.innerWidth / 70, window.innerHeight / 40);
		overlay('background:linear-gradient(#7b8794,#59636e);color:#1d2125;font:400 ' + unit + 'px/1.4 ' + UI + ';');
		hint.style.color = '#fff';
		shots = 0;
		// every picture on the sheet once, in a random order, before any repeats
		order = [];
		for (var n = 0; n < cfg.sheetCols * cfg.sheetRows; n++) { order.splice(rnd(order.length + 1), 0, n); }

		var w = win('left:2.5%;top:5%;width:42%;height:80%;', 'Post to ' + cfg.blog + ' - Browser');
		w.body.appendChild(el('div', 'background:#27506e;color:#dbe7f0;padding:0.3em 1em;font-size:0.75em;', 'Welcome   Search   Help   About'));
		var head = el('div', 'padding:0.7em 1em 0.3em;font:700 1.5em Georgia,"Times New Roman",serif;color:#24567c;', 'Post to ');
		head.appendChild(el('i', '', cfg.blog));
		w.body.appendChild(head);
		post = el('div', 'position:absolute;left:1em;right:1em;top:5.6em;bottom:1em;background:#fff;border:1px solid #8a9096;padding:0.5em 0.7em;' +
			'font:400 0.92em/1.45 Tahoma,Verdana,Arial,sans-serif;overflow:hidden;display:flex;flex-direction:column;justify-content:flex-end;');
		w.body.appendChild(post);

		w = win('left:47%;top:3%;width:50%;height:36%;', 'Browser');
		browserTitle = w.name;
		w.body.appendChild(el('div', 'background:#e3e6e8;border-bottom:1px solid #9aa0a5;padding:0.25em 0.8em;font-size:0.7em;color:#555;', 'File  Edit  View  History  Bookmarks  Tools  Help'));
		browser = el('div', 'position:absolute;left:0;right:0;top:1.6em;bottom:0;padding:0.5em 1em;background:#fff;overflow:hidden;font:400 0.85em/1.35 "Times New Roman",Times,serif;');
		w.body.appendChild(browser);

		w = win('left:44%;top:42%;width:30%;height:50%;', 'Terminal');
		term = el('pre', 'position:absolute;left:0;top:0;right:0;bottom:0;margin:0;padding:0.4em 0.6em;background:#fbfbf8;color:#222;' +
			'font:400 0.62em/1.3 Consolas,"Courier New",monospace;white-space:pre-wrap;word-break:break-all;overflow:hidden;display:flex;flex-direction:column;justify-content:flex-end;');
		w.body.appendChild(term);

		w = win('left:75.5%;top:46%;width:22.5%;height:48%;', 'photos - File Manager');
		gridTitle = w.name;
		grid = el('div', 'position:absolute;left:0;top:0;right:0;bottom:0;padding:0.5em;background:#fff;overflow:hidden;display:flex;flex-wrap:wrap;' +
			'align-content:flex-end;gap:0.45em;');
		w.body.appendChild(grid);

		caption = el('div', 'position:absolute;left:0;right:0;bottom:6%;text-align:center;color:#fff;font:400 1.5em/1 ' + UI + ';letter-spacing:0.08em;' +
			'text-shadow:0 0 0.4em #000,0 0 0.2em #000;');
		root.insertBefore(caption, hint);
	}

	function cssUrl(src) {
		return 'url("' + String(src).replace(/["\\\n\r]/g, function (ch) { return encodeURIComponent(ch); }) + '")';
	}

	// One thumbnail. Underneath is a drawn stand-in, a head and shoulders on
	// a studio backdrop. On top is one cell of the picture sheet: the sheet
	// is scaled so that a single cell fills the thumbnail, then offset so
	// the wanted cell is the one in view. If the sheet is missing the top
	// layer stays empty and the drawing shows.
	function shot() {
		var hue = rnd(360), t = el('div', 'flex:0 0 auto;width:2.5em;height:2.5em;position:relative;overflow:hidden;border:1px solid #9aa0a5;' +
			'background:hsl(' + hue + ',22%,' + (62 + rnd(20)) + '%);');
		var ink = 'hsl(' + ((hue + 150) % 360) + ',18%,' + (22 + rnd(22)) + '%)';
		t.appendChild(el('div', 'position:absolute;left:32%;top:16%;width:36%;height:40%;border-radius:50%;background:' + ink + ';'));
		t.appendChild(el('div', 'position:absolute;left:10%;top:62%;width:80%;height:70%;border-radius:45% 45% 0 0;background:' + ink + ';'));
		if (cfg.sheet) {
			var cell = order[shots % order.length], col = cell % cfg.sheetCols, row = Math.floor(cell / cfg.sheetCols);
			var again = Math.floor(shots / order.length) % 2;     // the second time round, mirrored
			t.appendChild(el('div', 'position:absolute;left:0;top:0;width:100%;height:100%;background-repeat:no-repeat;' +
				'background-image:' + cssUrl(cfg.sheet) + ';' +
				'background-size:' + (cfg.sheetCols * 100) + '% ' + (cfg.sheetRows * 100) + '%;' +
				'background-position:' + (cfg.sheetCols > 1 ? col / (cfg.sheetCols - 1) * 100 : 0) + '% ' +
				(cfg.sheetRows > 1 ? row / (cfg.sheetRows - 1) * 100 : 0) + '%;' + (again ? 'transform:scaleX(-1);' : '')));
		}
		grid.appendChild(t);
		shots++;
		while (grid.childNodes.length > 60) { grid.removeChild(grid.firstChild); }
		gridTitle.textContent = 'photos - ' + shots + ' items';
	}

	function out(text) {
		term.appendChild(el('div', '', text));
		while (term.childNodes.length > 40) { term.removeChild(term.firstChild); }
	}

	async function entry(time, text) {
		caption.textContent = time;
		var p = el('p', 'margin:0 0 0.8em;', '');
		p.appendChild(el('i', '', time.toLowerCase().replace(' ', '') + '. '));
		var body = el('span', '', '');
		p.appendChild(body);
		post.appendChild(p);
		await wait(700);
		await type(body, text, 14, 44);
		await wait(500);
	}

	async function download(count, label) {
		for (var i = 0; i < count; i++) {
			var n = ('000' + (1200 + shots)).slice(-4) + '.jpg';
			out('--' + label + n);
			out('  => `' + n + '\'  [' + (9 + rnd(30)) + ',' + (100 + rnd(899)) + '] done');
			shot();
			if (i % 3 === 0) { noise(0.015, 3000, 0.05); }
			await wait(70);
		}
	}

	/* ---------- the show ---------- */

	async function run() {
		if (cfg.start === 'gate') { await gate('PRESS ANY KEY'); }
		phase = 'show';
		hint.textContent = skipText();
		var a = cfg.houses[0], b = cfg.houses[1], host = 'houses.example.edu', i;
		var dirA = 'http://' + host + '/~' + a.toLowerCase() + '/photos/';
		browserTitle.textContent = 'about:blank - Browser';
		out('$ ');

		await entry('8:13 PM', 'I need something to keep my hands busy tonight. The house facebooks are all online. Let the hacking begin.');

		browserTitle.textContent = 'Index of /~' + a.toLowerCase() + '/photos - Browser';
		browser.appendChild(el('div', 'font:700 1.5em "Times New Roman",Times,serif;margin-bottom:0.3em;', 'Index of /~' + a.toLowerCase() + '/photos'));
		browser.appendChild(el('div', 'color:#00c;text-decoration:underline;', 'Name          Last modified          Size'));
		for (i = 0; i < 9; i++) {
			browser.appendChild(el('div', 'color:#00c;font-family:Consolas,"Courier New",monospace;font-size:0.85em;',
				('000' + (1200 + i)).slice(-4) + '.jpg        02-Sep 14:' + (10 + i * 3) + '        ' + (11 + rnd(30)) + 'K'));
		}
		await entry('9:48 PM', a + ' is first. The photo directory is wide open and the server lists every file in it. One wget command and I have the whole house.');
		out('$ wget -r -l1 -A.jpg ' + dirA);
		await wait(400);
		await download(28, dirA);

		browserTitle.textContent = b + ' House Facebook - Browser';
		while (browser.firstChild) { browser.removeChild(browser.firstChild); }
		browser.appendChild(el('div', 'background:#7a1f1f;color:#f3d9a6;font:700 1.5em Georgia,serif;padding:0.2em 0.6em;margin-bottom:0.4em;', b.toUpperCase() + ' HOUSE'));
		browser.appendChild(el('div', '', 'Search the facebook:  [                    ]  ( Search )'));
		browser.appendChild(el('div', 'margin-top:0.5em;color:#555;', 'Showing 1 - 20 of 400. Next page >>'));
		await entry('10:17 PM', b + ' makes you search first. An empty search returns everybody, twenty to a page. A short script turns the pages and saves each picture.');
		out('$ ./pages.sh ' + b.toLowerCase() + ' 1 20');
		await wait(400);
		for (i = 1; i <= 4; i++) {
			out('page ' + (i * 5) + ' of 20');
			await download(7, 'http://' + host + '/' + b.toLowerCase() + '/img/');
		}

		browserTitle.textContent = 'access_log - Browser';
		while (browser.firstChild) { browser.removeChild(browser.firstChild); }
		browser.appendChild(el('div', 'font:700 1.2em "Segoe UI",Arial,sans-serif;color:#555;', 'hits since midnight'));
		var counter = el('div', 'font:700 5em/1.1 Georgia,"Times New Roman",serif;color:#7a1f1f;font-variant-numeric:tabular-nums;', '0');
		browser.appendChild(counter);
		await entry('1:03 AM', 'It is up. I sent the link to four people.');
		caption.textContent = '2:08 AM';
		out('$ tail -f access_log | wc -l');
		for (i = 1; i <= 40; i++) {
			counter.textContent = Math.round(cfg.hits * Math.pow(i / 40, 2.4)).toLocaleString('en-US');
			if (i % 2) { out('GET /vote?left=' + rnd(600) + '&right=' + rnd(600) + ' 200'); }
			noise(0.012, 2600 + i * 40, 0.05);
			await wait(85);
		}
		await wait(700);
		out('tail: read error: Network is unreachable');
		out('ssh: connect to host ' + host + ': Network is unreachable');
		while (browser.firstChild) { browser.removeChild(browser.firstChild); }
		browserTitle.textContent = 'Problem loading page - Browser';
		browser.appendChild(el('div', 'font:700 1.6em "Segoe UI",Arial,sans-serif;margin:0.6em 0 0.3em;', 'The connection has timed out'));
		browser.appendChild(el('div', 'font:400 1.1em "Segoe UI",Arial,sans-serif;color:#555;', 'The server at ' + host + ' is taking too long to respond.'));
		tone(196, 0.5, 0.14, 'sine', 98);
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
		document.dispatchEvent(new CustomEvent('scrape:done'));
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

	window.Scrape = { play: play, stop: finish };

	(function boot() {
		var c = readConfig();
		var seen = false;
		try { seen = sessionStorage.getItem(ONCE_KEY) === '1'; } catch (e) { /* storage unavailable */ }
		if (c.autoplay && !(c.once === 'session' && seen)) { play(); }
	}());
}());
