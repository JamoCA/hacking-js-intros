/*
 * hackwall.js
 *
 * A full-viewport page intro: the screen splits into a wall of tiled
 * terminal panes, and every pane scrolls something busy - system logs,
 * package installs, hex dumps, kernel messages, source code, directory
 * trees, load meters. After a few seconds the panes switch off one at
 * a time and the page shows through the gaps.
 * It is the "pretend to be a hacker" terminal wall seen in countless
 * videos. All of the text is made up at run time. It makes no sound.
 *
 * Usage: load it in <head> WITHOUT defer or async, so the page never
 * flashes before the black screen appears.
 *
 *   <script src="hackwall.js"></script>
 *
 * Controls: typing makes every pane work faster. A click or tap skips
 * to the ending, and ESC ends it at once. Scrolling is blocked until
 * the intro ends.
 *
 * Optional settings, as data attributes on the script tag (or as keys
 * of a window.HACKWALL_OPTIONS object defined before the script loads,
 * using the camelCase name, for example { durationMs: 5000 }):
 *
 *   data-duration-ms="8000"   how long the wall runs before it starts
 *                             to switch off. 0 runs until the visitor
 *                             clicks or presses ESC.
 *   data-reveal-ms="1600"     how long the panes take to switch off
 *   data-autoplay="true"      "false" does nothing on load; call
 *                             HackWall.play() yourself.
 *   data-font-size="12"       text size in CSS pixels
 *   data-density="1"          more than 1 makes more, smaller panes;
 *                             less than 1 makes fewer, larger ones
 *   data-speed="1"            how fast the panes scroll
 *   data-color="#3dff7a"      main text color
 *   data-accent="#49e6d0"     second color (bars, highlights)
 *   data-host="raspberrypi"   host name shown in the logs
 *   data-once="session"       run only once per browser session
 *
 * Script API: HackWall.play(options), HackWall.stop().
 * A "hackwall:done" event fires on document when the intro ends.
 *
 * Visitors who ask their system for reduced motion do not get the
 * intro at all.
 */
(function () {
	'use strict';
	if (window.HackWall) { return; }

	var scriptTag = document.currentScript;
	var ONCE_KEY = 'hackwall:seen';

	var UNITS = ['Sound Service', 'Load/Save RF Kill Switch Status', 'Bluetooth service', 'Accessibility services bus',
		'Samba NMB Daemon', 'Avahi mDNS/DNS-SD Stack', 'Login Service', 'Network Manager', 'Disk Manager',
		'Authorization Manager', 'Daily apt download activities', 'Update UTMP about System Runlevel Changes',
		'OpenBSD Secure Shell server', 'Regular background program processing daemon', 'Modem Manager'];
	var PROCS = ['systemd', 'dbus-daemon', 'bluetoothd', 'avahi-daemon', 'kernel', 'sshd', 'cron', 'wpa_supplicant',
		'NetworkManager', 'rsyslogd', 'smbd', 'udisksd', 'polkitd', 'thermald'];
	var PKGS = ['libc6', 'libssl3', 'zlib1g', 'libgtk-3-0', 'libqt5core5a', 'python3-minimal', 'libstdc++6', 'libxml2',
		'libpng16-16', 'libjpeg62-turbo', 'libcurl4', 'libsqlite3-0', 'libncurses6', 'libreadline8', 'libffi8',
		'libglib2.0-0', 'libpcre2-8-0', 'libdbus-1-3', 'libudev1', 'libsystemd0', 'libfreetype6', 'libfontconfig1',
		'libharfbuzz0b', 'libpango-1.0-0', 'libcairo2', 'libx11-6', 'libwayland-client0', 'openssh-client', 'ca-certificates'];
	var KERN = ['usbcore: registered new interface driver usbfs', 'usbcore: registered new interface driver hub',
		'usb 1-1: new high-speed USB device number 2', 'NET: Registered protocol family 17', 'Key type dns_resolver registered',
		'Loading compiled-in X.509 certificates', 'mmc0: new high speed SDHC card at address aaaa',
		'EXT4-fs (mmcblk0p2): mounted filesystem with ordered data mode', 'random: crng init done',
		'input: HID Consumer Control as /devices/platform/usb1', 'cfg80211: Loading compiled-in X.509 certificates',
		'brcmfmac: F1 signature read @0x18000000=0x15264345', 'Bluetooth: HCI UART protocol H4 registered',
		'IPv6: ADDRCONF(NETDEV_CHANGE): wlan0: link becomes ready', 'uart-pl011 fe201000.serial: no DMA platform data',
		'systemd[1]: Detected architecture arm64.', 'sdhci-pltfm: SDHCI platform and OF driver helper'];
	var ERRNO = ['EAGAIN 11 Resource temporarily unavailable', 'EINVAL 22 Invalid argument', 'ENOSPC 28 No space left on device',
		'EPIPE 32 Broken pipe', 'ENODATA 61 No data available', 'ECOMM 70 Communication error on send',
		'EBADMSG 74 Bad message', 'EOWNERDEAD 130 Owner died', 'EMSGSIZE 90 Message too long',
		'ECONNRESET 104 Connection reset by peer', 'ETIMEDOUT 110 Connection timed out', 'ESTALE 116 Stale file handle'];
	var CODE = ['static int probe(struct device *dev)', '{', '\tstruct ctx *c = dev_get_drvdata(dev);', '\tint ret;', '',
		'\tif (!c)', '\t\treturn -ENODEV;', '\tret = clk_prepare_enable(c->clk);', '\tif (ret < 0) {',
		'\t\tdev_err(dev, "clock failed: %d\\n", ret);', '\t\tgoto err_free;', '\t}', '\tmutex_lock(&c->lock);',
		'\tc->flags |= CTX_READY;', '\tmutex_unlock(&c->lock);', '\treturn 0;', '', 'err_free:', '\tkfree(c->buf);',
		'\treturn ret;', '}', '', '#ifdef CONFIG_PM', 'static void resume(void *argv)', '#endif', '',
		'for (i = 0; i < n; i++) {', '\tsum += table[i] ^ (sum >> 3);', '\tif (sum & MASK) break;', '}'];
	var NATO = ['alfa', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot', 'golf', 'hotel', 'india', 'juliett', 'kilo', 'lima',
		'mike', 'november', 'oscar', 'papa', 'quebec', 'romeo', 'sierra', 'tango', 'uniform', 'victor', 'whiskey', 'yankee'];
	var DIRS = ['bin', 'cache', 'conf.d', 'drivers', 'events', 'firmware', 'include', 'keys', 'lib', 'modules', 'net',
		'pids.max', 'tasks', 'cgroup.procs', 'notify_on_release', 'run', 'spool', 'state', 'tmp', 'units'];
	var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

	var cfg, canvas, ctx, panes, cw, lh, dpr, raf = 0, running = false;
	var t0, endAt, killOrder, killed, COL;

	function num(v, d) { v = parseFloat(v); return isNaN(v) ? d : v; }
	function rnd(n) { return Math.floor(Math.random() * n); }
	function pick(a) { return a[rnd(a.length)]; }
	function pad(n, len) { var s = String(n); while (s.length < len) { s = '0' + s; } return s; }
	function hex(len) { var s = ''; while (s.length < len) { s += '0123456789abcdef'.charAt(rnd(16)); } return s; }
	function ver() { return rnd(9) + '.' + rnd(20) + '.' + rnd(30) + '-' + (1 + rnd(9)); }

	function readConfig(over) {
		var ds = scriptTag ? scriptTag.dataset : {};
		var win = window.HACKWALL_OPTIONS || {};
		function o(key, def) {
			if (over && over[key] !== undefined) { return over[key]; }
			if (win[key] !== undefined) { return win[key]; }
			return ds[key] !== undefined ? ds[key] : def;
		}
		return {
			durationMs: Math.max(0, num(o('durationMs', 8000), 8000)),
			revealMs: Math.max(0, num(o('revealMs', 1600), 1600)),
			autoplay: String(o('autoplay', 'true')) !== 'false',
			fontSize: Math.min(28, Math.max(8, num(o('fontSize', 12), 12))),
			density: Math.min(3, Math.max(0.3, num(o('density', 1), 1))),
			speed: Math.max(0.1, num(o('speed', 1), 1)),
			color: String(o('color', '#3dff7a')),
			accent: String(o('accent', '#49e6d0')),
			host: String(o('host', 'raspberrypi')),
			once: String(o('once', ''))
		};
	}

	/* ---------- what the panes show ----------
	 * A generator returns one line: a list of [text, color] pieces. */

	function stamp(p) {
		p.clock = (p.clock || rnd(80000)) + rnd(3);
		var s = p.clock % 86400;
		return p.month + ' ' + p.day + ' ' + pad(Math.floor(s / 3600), 2) + ':' + pad(Math.floor(s / 60) % 60, 2) + ':' + pad(s % 60, 2);
	}

	var GEN = {
		syslog: function (p) {
			var proc = pick(PROCS);
			var msg = pick(['Started ', 'Starting ', 'Reached target ', 'Stopped ', 'Listening on ']) + pick(UNITS) + '.';
			if (rnd(7) === 0) { msg = 'Successfully activated service \'org.' + pick(NATO) + '.' + pick(NATO) + '\''; }
			return [[stamp(p) + ' ', COL.main], [cfg.host + ' ', COL.warn], [proc + '[' + (1 + rnd(1900)) + ']: ', COL.bright], [msg, COL.main]];
		},
		dpkg: function () {
			var k = rnd(10), pkg = pick(PKGS);
			if (k === 0) { return [['dpkg: ', COL.main], ['warning: ', COL.warn], ['while removing ' + pkg + ', directory not empty so not removed', COL.main]]; }
			if (k === 1) { return [['Processing triggers for ' + pick(['man-db', 'libc-bin', 'desktop-file-utils', 'mime-support']) + ' (' + ver() + ') ...', COL.main]]; }
			if (k === 2) { return [['Selecting previously unselected package ' + pkg + '.', COL.main]]; }
			return [[pick(['Unpacking ', 'Setting up ', 'Removing ', 'Preparing to unpack .../']) + pkg + ':arm64 (' + ver() + ') ...', COL.main]];
		},
		kernel: function (p) {
			p.up = (p.up || 1 + Math.random()) + Math.random() * 0.02;
			return [['[' + ('      ' + p.up.toFixed(6)).slice(-12) + '] ', COL.dim], [pick(KERN), COL.main]];
		},
		hexdump: function (p) {
			p.addr = (p.addr || rnd(4096) * 16) + 16;
			if (rnd(9) === 0) { return [['*', COL.main]]; }
			var bytes = '', i;
			for (i = 0; i < 16; i++) { bytes += (rnd(3) ? '00' : hex(2)) + (i === 7 ? '  ' : ' '); }
			return [[pad(p.addr.toString(16), 8) + '  ', COL.accent], [bytes, COL.main], [' |' + hex(16).replace(/[0-9]/g, '.') + '|', COL.dim]];
		},
		code: function (p) {
			p.i = ((p.i === undefined ? rnd(CODE.length) : p.i) + 1) % CODE.length;
			var s = CODE[p.i].replace(/\t/g, '    ');
			var kw = /^\s*(static|if|for|return|goto|#ifdef|#endif)\b/.test(s);
			return [[s, kw ? COL.accent : (s.indexOf('"') >= 0 ? COL.warn : COL.main)]];
		},
		tree: function (p) {
			p.depth = Math.max(0, Math.min(4, (p.depth || 0) + rnd(3) - 1));
			if (rnd(14) === 0) { p.depth = 0; return [[rnd(40) + ' directories, ' + rnd(300) + ' files', COL.bright]]; }
			var s = '';
			for (var i = 0; i < p.depth; i++) { s += '|   '; }
			var dir = rnd(3) === 0;
			return [[s + (rnd(4) ? '|-- ' : '`-- '), COL.dim], [pick(DIRS) + (dir ? '/' : ''), dir ? COL.accent : COL.main]];
		},
		errno: function () {
			var e = pick(ERRNO), k = e.indexOf(' ', e.indexOf(' ') + 1);
			return [[e.slice(0, k + 1), COL.main], [e.slice(k + 1), rnd(4) ? COL.main : COL.bad]];
		},
		words: function () {
			var s = '', n = 2 + rnd(5);
			for (var i = 0; i < n; i++) { s += (i ? '-' : '') + pick(NATO); }
			return [[hex(4) + ' ', COL.dim], [s, rnd(5) ? COL.accent : COL.bad]];
		},
		stat: function () {
			var k = rnd(5);
			if (k === 0) { return [['  File: ', COL.main], ['/proc/' + (1 + rnd(900)) + '/' + pick(DIRS), COL.bright]]; }
			if (k === 1) { return [['  Size: ' + rnd(90000) + '   Blocks: ' + rnd(64) + '   IO Block: 4096', COL.main]]; }
			if (k === 2) { return [['Access: (0' + pick(['644', '755', '444', '600']) + '/-rw-r--r--)  Uid: (    0/    root)', COL.main]]; }
			return [[pick(['Modify: ', 'Change: ', 'Access: ']) + '20' + (19 + rnd(8)) + '-' + pad(1 + rnd(12), 2) + '-' + pad(1 + rnd(28), 2) + ' ' +
				pad(rnd(24), 2) + ':' + pad(rnd(60), 2) + ':' + pad(rnd(60), 2) + '.' + hex(9).replace(/[a-f]/g, '7') + ' -0500', COL.main]];
		}
	};
	var SCROLLERS = ['syslog', 'syslog', 'dpkg', 'dpkg', 'kernel', 'hexdump', 'code', 'tree', 'errno', 'words', 'stat'];

	// Fixed-layout panes: redrawn whole instead of scrolling.
	function meterLines(p) {
		var out = [], i, n, w = Math.max(6, Math.min(40, p.cols - 16));
		if (p.kind === 'net') {
			p.rx = Math.max(0.05, Math.min(1, (p.rx || 0.4) + (Math.random() - 0.5) * 0.3));
			p.tx = Math.max(0.05, Math.min(1, (p.tx || 0.2) + (Math.random() - 0.5) * 0.3));
			out.push([['Speedometer 2.8', COL.bright]]);
			out.push([]);
			[['TX: eth0', p.tx], ['RX: eth0', p.rx]].forEach(function (r) {
				out.push([[r[0] + '  ' + (r[1] * 2.1).toFixed(2) + ' MiB/s', COL.bright]]);
				out.push([['', COL.accent, Math.round(r[1] * (p.cols - 2))]]);
				out.push([[(r[1] * 61).toFixed(1) + ' KiB/s', COL.main], ['  c:' + (r[1] * 48).toFixed(1) + ' KiB/s  A:' + (r[1] * 30).toFixed(1) + ' KiB/s', COL.dim]]);
				out.push([]);
			});
			return out;
		}
		for (i = 1; i <= 4; i++) {
			n = Math.random();
			var bar = '';
			while (bar.length < Math.round(n * w)) { bar += '|'; }
			while (bar.length < w) { bar += ' '; }
			out.push([['  ' + i + ' ', COL.accent], ['[', COL.bright], [bar, n > 0.85 ? COL.bad : COL.main], [(n * 100).toFixed(1) + '%]', COL.bright]]);
		}
		out.push([['  Mem[', COL.accent], [(300 + rnd(500)) + 'M/3.33G]', COL.main], ['   Tasks: ', COL.accent], [(120 + rnd(20)) + ', ' + (160 + rnd(20)) + ' thr', COL.main]]);
		out.push([['  Swp[0K/100.0M]', COL.accent], ['   Load average: ', COL.accent], [(Math.random() * 4).toFixed(2) + ' ' + (Math.random() * 3).toFixed(2), COL.main]]);
		out.push([]);
		out.push([['  PID USER      PRI  NI  VIRT   RES  CPU%  Command', '#000', -1]]);
		for (i = 0; i < p.rows - 8; i++) {
			out.push([['  ' + (' ' + (400 + rnd(5500))).slice(-4) + ' ' + (rnd(3) ? 'pi  ' : 'root') + '       20   0 ' + (' ' + rnd(900)).slice(-3) + 'M ' +
				(' ' + rnd(99)).slice(-2) + 'M  ' + (Math.random() * 30).toFixed(1) + '  ' + pick(PROCS), i ? COL.main : COL.bright]]);
		}
		return out;
	}

	/* ---------- layout ---------- */

	function split(x, y, w, h, depth, out) {
		var minW = Math.round(26 / cfg.density), minH = Math.round(7 / cfg.density);
		var canV = w >= minW * 2 + 1, canH = h >= minH * 2 + 1;
		if (depth <= 0 || (!canV && !canH) || (depth < 4 && w < minW * 4 && h < minH * 4 && rnd(4) === 0)) { out.push({ x: x, y: y, w: w, h: h }); return; }
		var vertical = canV && (!canH || (w * cw > h * lh * 1.4 ? rnd(5) !== 0 : rnd(3) === 0));
		var f = 0.34 + Math.random() * 0.32, a;
		if (vertical) {
			a = Math.max(minW, Math.min(w - minW - 1, Math.round(w * f)));
			split(x, y, a, h, depth - 1, out);
			split(x + a + 1, y, w - a - 1, h, depth - 1, out);
		} else {
			a = Math.max(minH, Math.min(h - minH - 1, Math.round(h * f)));
			split(x, y, w, a, depth - 1, out);
			split(x, y + a + 1, w, h - a - 1, depth - 1, out);
		}
	}

	function build() {
		dpr = Math.min(2, window.devicePixelRatio || 1);
		var W = window.innerWidth, H = window.innerHeight;
		canvas = document.createElement('canvas');
		canvas.setAttribute('aria-hidden', 'true');
		canvas.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;z-index:2147483647;cursor:default;';
		canvas.width = Math.round(W * dpr);
		canvas.height = Math.round(H * dpr);
		ctx = canvas.getContext('2d');
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		ctx.font = cfg.fontSize + 'px Consolas,"Cascadia Mono",Menlo,"DejaVu Sans Mono",monospace';
		ctx.textBaseline = 'top';
		cw = ctx.measureText('MMMMMMMMMM').width / 10;
		lh = Math.round(cfg.fontSize * 1.25);
		ctx.fillStyle = '#000';
		ctx.fillRect(0, 0, W, H);

		var cells = [];
		split(0, 0, Math.floor(W / cw), Math.floor(H / lh), 7, cells);
		var meters = 0;
		panes = cells.map(function (c, i) {
			var p = { cx: c.x, cy: c.y, cols: c.w, rows: c.h, lines: [], dead: false, dirty: true,
				month: pick(MONTHS), day: 1 + rnd(28), next: rnd(1200), rate: 60 + rnd(260) };
			if (c.w >= 34 && c.h >= 9 && c.h <= 22 && meters < Math.ceil(cells.length / 9) && rnd(3) === 0) {
				p.kind = rnd(2) ? 'net' : 'top';
				p.rate = 500 + rnd(500);
				meters++;
			} else {
				p.kind = SCROLLERS[(i * 7 + rnd(SCROLLERS.length)) % SCROLLERS.length];
			}
			return p;
		});
		document.documentElement.appendChild(canvas);
	}

	function drawPane(p) {
		var x = p.cx * cw, y = p.cy * lh, w = p.cols * cw, h = p.rows * lh;
		ctx.save();
		ctx.beginPath();
		ctx.rect(x, y, w + cw, h + lh);
		ctx.clip();
		ctx.fillStyle = '#000';
		ctx.fillRect(x, y, w + cw, h + lh);
		// divider on the right and bottom edges, like a terminal multiplexer
		ctx.fillStyle = COL.rule;
		ctx.fillRect(x + w + cw / 2, y, 1, h + lh);
		ctx.fillRect(x, y + h + lh / 2, w + cw, 1);
		ctx.beginPath();
		ctx.rect(x, y, w, h);
		ctx.clip();
		for (var r = 0; r < p.lines.length; r++) {
			var px = x + 2, line = p.lines[r];
			for (var s = 0; s < line.length; s++) {
				var seg = line[s];
				if (seg[2] > 0) {
					ctx.fillStyle = seg[1];
					ctx.fillRect(px, y + r * lh + 1, seg[2] * cw, lh - 2);
				} else if (seg[2] === -1) {
					ctx.fillStyle = COL.main;
					ctx.fillRect(x, y + r * lh, w, lh);
				}
				ctx.fillStyle = seg[1];
				ctx.fillText(seg[0], px, y + r * lh + 1);
				px += seg[0].length * cw;
			}
		}
		ctx.restore();
		p.dirty = false;
	}

	/* ---------- the show ---------- */

	function tick(ts) {
		if (!running) { return; }
		raf = requestAnimationFrame(tick);
		if (t0 === undefined) { t0 = ts; }
		var now = ts - t0, i, p;

		for (i = 0; i < panes.length; i++) {
			p = panes[i];
			if (p.dead || now < p.next) { continue; }
			// A pane that has fallen behind (slow frames, a hidden tab) catches up, a screenful at most.
			var steps = 0;
			while (p.next <= now && steps++ < p.rows) {
				if (p.kind === 'net' || p.kind === 'top') {
					p.lines = meterLines(p);
				} else {
					var n = 1 + (rnd(4) === 0 ? rnd(4) : 0);
					while (n-- > 0) { p.lines.push(GEN[p.kind](p)); }
				}
				// mostly steady, with the odd stall, as real output has
				p.next += (p.rate * (0.3 + Math.random() * 1.4) + (rnd(22) === 0 ? 500 + rnd(1400) : 0)) / cfg.speed;
			}
			if (p.next < now) { p.next = now; }
			if (p.lines.length > p.rows) { p.lines.splice(0, p.lines.length - p.rows); }
			p.dirty = true;
		}
		for (i = 0; i < panes.length; i++) { if (panes[i].dirty && !panes[i].dead) { drawPane(panes[i]); } }

		if (endAt === undefined && cfg.durationMs > 0 && now >= cfg.durationMs) { endAt = now; }
		if (endAt !== undefined) {
			if (!killOrder) {
				killOrder = panes.slice().sort(function () { return Math.random() - 0.5; });
				killed = 0;
			}
			var want = cfg.revealMs > 0 ? Math.ceil((now - endAt) / cfg.revealMs * killOrder.length) : killOrder.length;
			while (killed < Math.min(want, killOrder.length)) {
				p = killOrder[killed++];
				p.dead = true;
				ctx.clearRect(p.cx * cw - 1, p.cy * lh - 1, (p.cols + 1) * cw + 2, (p.rows + 1) * lh + 2);
			}
			if (killed >= killOrder.length) { finish(); }
		}
	}

	function hurry() {
		if (endAt === undefined && t0 !== undefined) { endAt = performance.now() - t0; }
	}

	function onKey(e) {
		if (!running || e.ctrlKey || e.metaKey || e.altKey || /^F\d+$/.test(e.key)) { return; }
		e.preventDefault();
		e.stopPropagation();
		if (e.key === 'Escape') { finish(); return; }
		// every key press makes the whole wall jump forward
		var now = t0 === undefined ? 0 : performance.now() - t0;
		for (var i = 0; i < panes.length; i++) { panes[i].next = Math.min(panes[i].next, now) - panes[i].rate * 3 / cfg.speed; }
	}

	function onPointer(e) { if (running) { e.preventDefault(); hurry(); } }
	function block(e) { if (running) { e.preventDefault(); } }

	function finish() {
		if (!running) { return; }
		running = false;
		cancelAnimationFrame(raf);
		window.removeEventListener('keydown', onKey, true);
		window.removeEventListener('wheel', block, { passive: false, capture: true });
		window.removeEventListener('touchmove', block, { passive: false, capture: true });
		if (canvas.parentNode) { canvas.parentNode.removeChild(canvas); }
		document.dispatchEvent(new CustomEvent('hackwall:done'));
	}

	function play(over) {
		if (running) { return false; }
		if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) { return false; }
		cfg = readConfig(over);
		COL = { main: cfg.color, accent: cfg.accent, bright: '#e8fff0', warn: '#e8d95a', bad: '#ff4a4a', dim: 'rgba(120,200,150,.6)', rule: 'rgba(90,200,130,.35)' };
		running = true;
		t0 = endAt = killOrder = undefined;
		build();
		window.addEventListener('keydown', onKey, true);
		window.addEventListener('wheel', block, { passive: false, capture: true });
		window.addEventListener('touchmove', block, { passive: false, capture: true });
		canvas.addEventListener('pointerdown', onPointer);
		try { sessionStorage.setItem(ONCE_KEY, '1'); } catch (e) { /* storage unavailable */ }
		raf = requestAnimationFrame(tick);
		return true;
	}

	window.HackWall = { play: play, stop: finish };

	(function boot() {
		var c = readConfig();
		var seen = false;
		try { seen = sessionStorage.getItem(ONCE_KEY) === '1'; } catch (e) { /* storage unavailable */ }
		if (c.autoplay && !(c.once === 'session' && seen)) { play(); }
	}());
}());
