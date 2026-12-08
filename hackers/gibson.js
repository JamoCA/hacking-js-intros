/*
 * gibson.js
 *
 * A full-viewport page intro: a login with three green lights, then a
 * flight down an avenue inside a supercomputer. Glass towers covered
 * in blocks of data stand on a floor of glowing circuit traces, and
 * pulses of light run along the traces underneath. The flight slows,
 * a file list scrolls up, and one file is picked out and copied.
 * A tribute to the flights through the Gibson in the 1995 movie
 * Hackers. Everything is drawn and synthesized at run time on a plain
 * 2D canvas; nothing is sampled from the film.
 *
 * Usage: load it in <head> WITHOUT defer or async, so the page never
 * flashes before the intro appears.
 *
 *   <script src="gibson.js"></script>
 *
 * Controls: ESC or a click ends it. Scrolling is blocked until then.
 *
 * Optional settings, as data attributes on the script tag (or as keys
 * of a window.GIBSON_OPTIONS object defined before the script
 * loads, using the camelCase name, for example { file: "SECRETS" }):
 *
 *   data-user="ZERO COOL"  the name typed at the login
 *   data-file="GARBAGE"    the file that gets picked out and copied
 *   data-color="#3dffc8"   the color of the towers, as #rrggbb
 *   data-start="auto"      "auto" starts at once. Browsers block sound
 *                          until the visitor interacts, so an auto
 *                          start is usually silent. "gate" waits on a
 *                          PRESS ANY KEY line first, which lets the
 *                          sound be heard.
 *   data-autoplay="true"   "false" does nothing on load; call
 *                          Gibson.play() yourself.
 *   data-sound="true"      a low hum that rises with the speed, passing whooshes, and menu ticks
 *   data-key-sound="true"  any key except ESC pressed during the show
 *                          switches the sound on, since browsers allow
 *                          sound only after the visitor interacts.
 *                          "false" leaves key presses alone
 *   data-volume="0.5"      0 to 1
 *   data-speed="1"         time multiplier for the whole show
 *   data-once="session"    run only once per browser session
 *
 * Script API: Gibson.play(options), Gibson.stop().
 * A "gibson:done" event fires on document when the intro ends.
 */
(function () {
	'use strict';
	if (window.Gibson) { return; }

	var scriptTag = document.currentScript;
	var STOP = {};
	var ONCE_KEY = 'gibson:seen';

	var cfg, root, hint, running = false, phase = '';
	var pending = [], timers = [], actx = null, gateResolve = null;

	function num(v, d) { v = parseFloat(v); return isNaN(v) ? d : v; }

	function readConfig(over) {
		var ds = scriptTag ? scriptTag.dataset : {};
		var win = window.GIBSON_OPTIONS || {};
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
		c.user = String(o('user', 'ZERO COOL')).toUpperCase().slice(0, 18);
		c.file = String(o('file', 'GARBAGE')).toUpperCase().slice(0, 22) || 'GARBAGE';
		var m = /^#?([0-9a-f]{6})$/i.exec(String(o('color', '#3dffc8')));
		var hex = m ? m[1] : '3dffc8';
		c.rgb = parseInt(hex.slice(0, 2), 16) + ',' + parseInt(hex.slice(2, 4), 16) + ',' + parseInt(hex.slice(4, 6), 16);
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

	var MONO = 'Consolas,"Lucida Console","Courier New",monospace';
	var SANS = 'Bahnschrift,Eurostile,"Arial Narrow",Arial,sans-serif';
	var FILES = ['COMP. SERVICING', 'COMPANY BUDGETS', 'SCIENTIFIC BUDGETS', 'COMPANY POLICIES', 'ANNUAL RETURNS', 'MINE RESEARCH', 'CENTRAL LIBRARY',
		'QUANTITATIVE SPEC.', 'PAYMENT LEVELS', 'CENTRAL SERVER', 'RECRUITMENT', 'AIRFREIGHT STATUS', 'COMP. SYSTEMS', 'SCIENTIFIC EXPEND.',
		'URBAN RELOCATION', 'VIRAL PROTECTION', 'COMPANY SPENDING', 'PERSONNEL'];
	var AT = { fly: 3.2, list: 13.6, pick: 17.2, copy: 18.2 }, END = 21.6;
	var NEAR = 0.35, ROW = 6.5, FAR = 96;

	var camX, camY, camZ, cosY, sinY, cosR, sinR, F, speed, hum = null, humGain = null;

	var canvas, ctx, W, H, raf = 0, T = 0, last = 0, fired = {};

	function rnd(n) { return Math.floor(Math.random() * n); }
	function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
	function ease(v) { v = clamp(v); return v * v * (3 - 2 * v); }
	function once(name, fn) { if (!fired[name]) { fired[name] = true; fn(); } }

	function stage(css) {
		overlay(css);
		hint.style.zIndex = '1';
		canvas = document.createElement('canvas');
		canvas.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;';
		root.insertBefore(canvas, hint);
		var dpr = Math.min(2, window.devicePixelRatio || 1);
		W = window.innerWidth;
		H = window.innerHeight;
		canvas.width = Math.round(W * dpr);
		canvas.height = Math.round(H * dpr);
		ctx = canvas.getContext('2d');
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		T = 0;
		last = 0;
		fired = {};
	}

	function text(str, x, y, size, color, align, font, weight) {
		ctx.font = (weight || 700) + ' ' + size + 'px ' + (font || MONO);
		ctx.textAlign = align || 'left';
		ctx.fillStyle = color;
		ctx.fillText(str, x, y);
	}

	function frame(ts) {
		if (!running) { return; }
		raf = requestAnimationFrame(frame);
		var dt = last ? Math.min(0.1, (ts - last) / 1000) * cfg.speed : 0;
		last = ts;
		T += dt;
		draw(dt);
		if (T >= END) { finish(); }
	}

	async function run() {
		draw(0);
		if (cfg.start === 'gate') { await gate('PRESS ANY KEY'); }
		phase = 'show';
		hint.textContent = skipText();
		raf = requestAnimationFrame(frame);
	}

	function hash(a, b) { var n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return n - Math.floor(n); }

	function build() {
		stage('background:#000;color:rgb(' + cfg.rgb + ');font:700 12px/1.3 ' + MONO + ';');
		camZ = 0;
		speed = 0;
		hum = null;
	}

	/* ---------- a small 3D kit ---------- */

	function cam(x, y, z) {
		var dx = x - camX, dz = z - camZ;
		return [dx * cosY - dz * sinY, y - camY, dx * sinY + dz * cosY];
	}

	function screen(p) {
		var s = F / p[2], x = p[0] * s, y = -p[1] * s;
		return [W / 2 + x * cosR - y * sinR, H * 0.46 + x * sinR + y * cosR];
	}

	// cuts away the part of a polygon that is behind the viewer
	function clip(poly) {
		var out = [];
		for (var i = 0; i < poly.length; i++) {
			var a = poly[i], b = poly[(i + 1) % poly.length], ina = a[2] >= NEAR, inb = b[2] >= NEAR;
			if (ina) { out.push(a); }
			if (ina !== inb) {
				var t = (NEAR - a[2]) / (b[2] - a[2]);
				out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, NEAR]);
			}
		}
		return out;
	}

	function trace(poly) {
		var pts = clip(poly);
		if (pts.length < 2) { return false; }
		var s = screen(pts[0]);
		ctx.moveTo(s[0], s[1]);
		for (var i = 1; i < pts.length; i++) { s = screen(pts[i]); ctx.lineTo(s[0], s[1]); }
		return true;
	}

	// One wall of a tower: P is a bottom corner, U runs along the ground, V runs up.
	function wall(P, U, V, fade, seed, detail) {
		var c = [cam(P[0], P[1], P[2]), cam(P[0] + U[0], P[1], P[2] + U[2]), cam(P[0] + U[0], P[1] + V, P[2] + U[2]), cam(P[0], P[1] + V, P[2])];
		ctx.beginPath();
		if (!trace(c)) { return; }
		ctx.closePath();
		ctx.fillStyle = 'rgba(' + cfg.rgb + ',' + (0.035 * fade) + ')';
		ctx.fill();
		ctx.strokeStyle = 'rgba(' + cfg.rgb + ',' + (0.3 * fade) + ')';
		ctx.lineWidth = 1;
		ctx.stroke();
		if (!detail) { return; }
		var n = Math.floor(V / 0.62), cols = 6;
		ctx.beginPath();
		for (var r = 0; r < n; r++) {
			for (var k = 0; k < cols; k++) {
				var h = hash(seed + r * 7.13, k * 3.31 + seed);
				if (h > 0.56) { continue; }
				var w = 1 + Math.floor(h * 5.3), u0 = (k + 0.14) / cols, u1 = Math.min(cols - 0.14, k + w - 0.14) / cols, v0 = (r + 0.22) / n * V, v1 = (r + 0.74) / n * V;
				k += w - 1;
				var a = cam(P[0] + U[0] * u0, P[1] + v0, P[2] + U[2] * u0), b = cam(P[0] + U[0] * u1, P[1] + v0, P[2] + U[2] * u1);
				if (a[2] < NEAR || b[2] < NEAR) { continue; }
				var c1 = cam(P[0] + U[0] * u1, P[1] + v1, P[2] + U[2] * u1), d = cam(P[0] + U[0] * u0, P[1] + v1, P[2] + U[2] * u0);
				var s = screen(a);
				ctx.moveTo(s[0], s[1]);
				s = screen(b); ctx.lineTo(s[0], s[1]);
				s = screen(c1); ctx.lineTo(s[0], s[1]);
				s = screen(d); ctx.lineTo(s[0], s[1]);
				ctx.closePath();
			}
		}
		ctx.fillStyle = 'rgba(' + cfg.rgb + ',' + (0.42 * fade) + ')';
		ctx.fill();
	}

	function drawFloor(r0) {
		var purple = '118,96,255', r, k;
		for (r = r0 + Math.ceil(FAR / ROW); r >= r0 - 1; r--) {
			var z = r * ROW, dist = Math.max(1, z + ROW / 2 - camZ), fade = clamp(1.15 - dist / FAR);
			ctx.beginPath();
			// a cross street between the rows of towers
			[2.9, 3.6].forEach(function (off) { trace([cam(-26, 0, z + off), cam(26, 0, z + off)]); });
			// the avenue: three traces a side, with a jog here and there
			for (k = 0; k < 3; k++) {
				[-1, 1].forEach(function (s) {
					var x = s * (0.55 + k * 0.75), h = hash(r * 1.7 + k, s * 5.1);
					if (h < 0.3) {
						var x2 = x + s * 0.38, zm = z + ROW * (0.3 + h);
						trace([cam(x, 0, z), cam(x, 0, zm)]);
						trace([cam(x, 0, zm), cam(x2, 0, zm + 0.4)]);
						trace([cam(x2, 0, zm + 0.4), cam(x2, 0, zm + 1.6)]);
						trace([cam(x2, 0, zm + 1.6), cam(x, 0, zm + 2)]);
						trace([cam(x, 0, zm + 2), cam(x, 0, z + ROW)]);
					} else {
						trace([cam(x, 0, z), cam(x, 0, z + ROW)]);
					}
				});
			}
			// side spurs to the feet of the towers
			[-1, 1].forEach(function (s) {
				if (hash(r, s) < 0.6) { trace([cam(s * 2.05, 0, z + 1), cam(s * 3.1, 0, z + 1)]); trace([cam(s * 3.1, 0, z + 1), cam(s * 3.1, 0, z - 0.6)]); }
			});
			ctx.strokeStyle = 'rgba(' + purple + ',' + (0.85 * fade) + ')';
			ctx.lineWidth = Math.max(0.8, Math.min(6, F * 0.035 / dist));
			ctx.stroke();
		}
		// pulses of light running along the avenue
		for (k = 0; k < 7; k++) {
			var lane = (k % 2 ? 1 : -1) * (0.55 + (k % 3) * 0.75), zp = camZ + ((T * (9 + k * 2.3) + k * 13.7) % 70) - 4;
			ctx.beginPath();
			if (trace([cam(lane, 0.02, zp), cam(lane, 0.02, zp + 1.8)])) {
				var d = Math.max(1, zp - camZ);
				ctx.strokeStyle = 'rgba(150,255,250,' + clamp(1.2 - d / 60) + ')';
				ctx.lineWidth = Math.max(1.5, Math.min(12, F * 0.09 / d));
				ctx.stroke();
			}
		}
	}

	function drawTowers(r0) {
		for (var r = r0 + Math.ceil(FAR / ROW); r >= r0 - 1; r--) {
			for (var rank = 3; rank >= 1; rank--) {
				for (var side = -1; side <= 1; side += 2) {
					var id = r * 9.7 + rank * 3.1 + side;
					if (hash(id, 1.3) < 0.12) { continue; }                 // a gap in the skyline
					var w = 2.9 + hash(id, 2.1) * 0.9, d = 3 + hash(id, 3.7) * 1.6, h = 3.5 + hash(id, 4.9) * 9 + (rank - 1) * 2;
					var xc = side * (4.1 + (rank - 1) * 5.2), z0 = r * ROW - d / 2, inner = xc - side * w / 2;
					var dist = z0 - camZ;
					if (dist > FAR || dist + d < NEAR) { continue; }
					if (rank > 1 && dist > 48) { continue; }
					var fade = Math.pow(clamp(1.1 - Math.max(0, dist) / FAR * 1.2), 2.2), near = dist < (rank === 1 ? 30 : 15);
					wall([inner, 0, z0], [0, 0, d], h, fade * 0.8, id, near && rank === 1);
					wall([xc - w / 2, 0, z0], [w, 0, 0], h, fade, id + 0.5, near);
				}
			}
		}
	}

	/* ---------- the three scenes ---------- */

	function drawLogin(u) {
		var t = T, size = u * 2.2, x = W * 0.5 - u * 22, y = H * 0.36;
		ctx.fillStyle = '#04030a';
		ctx.fillRect(0, 0, W, H);
		ctx.textBaseline = 'middle';
		text('LOGIN:', x, y, size, '#ff3d6e', 'left', SANS);
		var n = Math.min(cfg.user.length, Math.floor((t - 0.4) / 0.07));
		if (n > 0) {
			text(cfg.user.slice(0, n), x + u * 12, y, size, '#ffd0dc', 'left', SANS);
			if (n > (fired.user || 0)) { fired.user = n; click(); }
		}
		if (t > 1.3) { text('YOUR PASSWORD:', x, y + u * 5, size, '#ff3d6e', 'left', SANS); }
		for (var i = 0; i < 3; i++) {
			var on = t > 1.7 + i * 0.3;
			ctx.fillStyle = on ? '#52ff5c' : '#123018';
			ctx.shadowColor = '#52ff5c';
			ctx.shadowBlur = on ? u * 2 : 0;
			ctx.beginPath();
			ctx.arc(x + u * 24 + i * u * 5.5, y + u * 5, u * 1.7, 0, 6.283);
			ctx.fill();
			if (on) { once('dot' + i, function () { tone(520 + i * 130, 0.12, 0.12, 'sine'); }); }
		}
		ctx.shadowBlur = 0;
		ctx.strokeStyle = '#3a4a66';
		ctx.lineWidth = u * 0.4;
		ctx.strokeRect(x + u * 20.5, y + u * 2.4, u * 18, u * 5.2);
	}

	function drawList(u) {
		var t = T - AT.list;
		if (t < 0) { return; }
		var a = ease(t / 0.8), size = Math.max(12, u * 1.8), lh = size * 1.55, x = W * 0.62;
		ctx.fillStyle = 'rgba(0,6,8,' + (0.62 * a) + ')';
		ctx.fillRect(0, 0, W, H);
		var names = FILES.slice(0, 9).concat([cfg.file], FILES.slice(9));
		var target = 9, scroll = Math.min(target, ease(t / 3.4) * target) * lh, picked = T > AT.pick;
		ctx.textBaseline = 'middle';
		ctx.shadowColor = 'rgb(' + cfg.rgb + ')';
		for (var i = 0; i < names.length; i++) {
			var y = H * 0.5 + i * lh - scroll;
			if (y < -lh || y > H + lh) { continue; }
			var hot = picked && i === target, alpha = a * clamp(1.25 - Math.abs(y - H * 0.5) / (H * 0.55));
			if (hot) {
				ctx.fillStyle = 'rgba(' + cfg.rgb + ',' + (Math.floor(T * 8) % 2 || T > AT.copy ? 0.95 : 0.5) + ')';
				ctx.fillRect(x - size * 13, y - lh * 0.46, size * 14.4, lh * 0.92);
			}
			ctx.shadowBlur = hot ? 0 : size * 0.6;
			text(names[i], x, y, size, hot ? '#001410' : 'rgba(' + cfg.rgb + ',' + alpha + ')', 'right', SANS);
			ctx.shadowBlur = 0;
			ctx.fillStyle = hot ? '#001410' : 'rgba(' + cfg.rgb + ',' + alpha + ')';
			ctx.beginPath();
			ctx.moveTo(x + size * 0.45, y - size * 0.32); ctx.lineTo(x + size * 0.95, y); ctx.lineTo(x + size * 0.45, y + size * 0.32);
			ctx.fill();
		}
		var step = Math.floor(scroll / lh);
		if (step > (fired.step || 0)) { fired.step = step; noise(0.02, 2400, 0.12); }
		if (picked) { once('pick', function () { tone(1320, 0.18, 0.14, 'sine'); }); }
		if (T > AT.copy) {
			var p = clamp((T - AT.copy) / 2.2), bw = Math.min(W * 0.5, size * 22), bx = W / 2 - bw / 2, by = H * 0.86;
			ctx.fillStyle = 'rgba(0,10,12,.92)';
			ctx.fillRect(bx - size, by - size * 2.4, bw + size * 2, size * 4.2);
			text('COPYING ' + cfg.file + '   ' + Math.round(p * 100) + '%', W / 2, by - size * 1.2, size * 0.9, '#eafff9', 'center', SANS);
			ctx.strokeStyle = 'rgb(' + cfg.rgb + ')';
			ctx.lineWidth = 2;
			ctx.strokeRect(bx, by, bw, size * 0.8);
			ctx.fillStyle = 'rgb(' + cfg.rgb + ')';
			ctx.fillRect(bx + 3, by + 3, (bw - 6) * p, size * 0.8 - 6);
			if (p >= 1) { once('done', function () { tone(880, 0.12, 0.12, 'sine'); tone(1320, 0.3, 0.12, 'sine'); }); }
		}
	}

	function engine() {
		var a = audio();
		if (!a) { return; }
		if (!hum) {
			hum = a.createOscillator();
			humGain = a.createGain();
			hum.type = 'sawtooth';
			humGain.gain.value = 0;
			var f = a.createBiquadFilter();
			f.type = 'lowpass';
			f.frequency.value = 420;
			hum.connect(f); f.connect(humGain); humGain.connect(a.destination);
			hum.start();
			var h = hum, g = humGain;
			document.addEventListener('gibson:done', function off() { document.removeEventListener('gibson:done', off); try { g.gain.value = 0; h.stop(); } catch (e) { /* stopped */ } });
		}
		hum.frequency.value = 42 + speed * 5;
		humGain.gain.value = Math.min(0.2, speed * 0.012) * cfg.volume;
	}

	function draw(dt) {
		var u = Math.max(7, Math.min(W / 100, H / 56));
		if (T < AT.fly) { drawLogin(u); return; }
		var t = T - AT.fly;
		speed = 17 * ease(t / 2.5) * (1 - 0.96 * ease((T - AT.list + 2.6) / 2.6));
		camZ += speed * dt;
		camX = 0.9 * Math.sin(t * 0.55);
		camY = 2.1 + 0.7 * Math.sin(t * 0.4 + 1) + 5 * (1 - ease(t / 2.2));
		var yaw = 0.14 * Math.sin(t * 0.37), roll = 0.07 * Math.sin(t * 0.6 + 0.5);
		cosY = Math.cos(yaw); sinY = Math.sin(yaw); cosR = Math.cos(roll); sinR = Math.sin(roll);
		F = Math.max(W, H) * 0.62;
		engine();

		ctx.globalCompositeOperation = 'source-over';
		var sky = ctx.createLinearGradient(0, 0, 0, H);
		sky.addColorStop(0, '#000');
		sky.addColorStop(0.46, 'rgba(' + cfg.rgb + ',.07)');
		sky.addColorStop(0.5, '#02040c');
		sky.addColorStop(1, '#000');
		ctx.fillStyle = sky;
		ctx.fillRect(0, 0, W, H);
		ctx.globalCompositeOperation = 'lighter';
		var r0 = Math.floor(camZ / ROW);
		drawFloor(r0);
		// plain blending for the glass, so walls seen edge-on do not add up to white
		ctx.globalCompositeOperation = 'source-over';
		drawTowers(r0);
		if (Math.floor(camZ / ROW) > (fired.row || 0)) { fired.row = Math.floor(camZ / ROW); noise(0.22, 500, Math.min(0.5, speed * 0.03), 0.5); }
		drawList(u);
		var open = ease(t / 0.5);
		if (open < 1) { ctx.fillStyle = 'rgba(4,3,10,' + (1 - open) + ')'; ctx.fillRect(0, 0, W, H); }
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
		document.dispatchEvent(new CustomEvent('gibson:done'));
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

	window.Gibson = { play: play, stop: finish };

	(function boot() {
		var c = readConfig();
		var seen = false;
		try { seen = sessionStorage.getItem(ONCE_KEY) === '1'; } catch (e) { /* storage unavailable */ }
		if (c.autoplay && !(c.once === 'session' && seen)) { play(); }
	}());
}());
