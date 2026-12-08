/*
 * sneakers-reveal.js
 *
 * A full-viewport "decryption" intro inspired by the 1992 movie Sneakers.
 * A black screen fills with random fixed-width characters, then the
 * characters are removed at random until the page underneath is visible.
 * Scrolling is blocked until the animation ends.
 *
 * Usage: load it in <head> WITHOUT defer or async, so the page never
 * flashes before the black screen appears.
 *
 *   <script src="sneakers-reveal.js"></script>
 *
 * Optional settings, as data attributes on the script tag:
 *
 *   data-color="#6cb6ff"      character color
 *   data-background="#000"    screen color
 *   data-columns="80"         characters per row (fewer on narrow screens)
 *   data-fill-ms="3000"       time to fill the screen
 *   data-hold-ms="350"        pause after the screen has filled, before the
 *                             characters start to disappear
 *   data-reveal-ms="1500"     time to remove every character
 *
 *   By default characters appear and disappear at an even pace, sized so
 *   the whole screen takes fill-ms / reveal-ms. To give each character a
 *   random delay instead, set a max (and optionally a min), in
 *   milliseconds per character. Decimals are allowed. When a max is set,
 *   fill-ms / reveal-ms is ignored for that phase and the total time
 *   becomes roughly (characters on screen) x (average delay).
 *
 *   data-fill-char-min-ms="0"     data-fill-char-max-ms="0"
 *   data-reveal-char-min-ms="0"   data-reveal-char-max-ms="0"
 *
 *   data-wait-for-load="true" hold the full screen until the page (document,
 *                             fonts, images in view) has finished loading,
 *                             so nothing pops in or shifts mid-reveal. This
 *                             matters on a first visit, when nothing is
 *                             cached. On a repeat visit the page is ready
 *                             before the fill ends and no time is added.
 *                             "false" reveals on schedule regardless.
 *   data-max-wait-ms="8000"   longest that wait can last before the page
 *                             is revealed anyway
 *   data-style="tiles"        "tiles" - each character sits on its own
 *                             black tile and removing it punches a hole
 *                             through to the page (works on any page).
 *                             "float" - the black screen fades and the
 *                             characters float over the page, as in the
 *                             film (best on dark pages).
 *   data-once="session"       run only once per browser session
 *   data-toast="<strong>Relax.</strong> That was only the page intro."
 *                             HTML for a small message box shown when the
 *                             effect ends (finished or skipped). Empty by
 *                             default, which shows nothing. The HTML is
 *                             inserted as written, so only put markup you
 *                             wrote yourself here, never visitor input.
 *   data-toast-ms="6000"      how long the message stays. 0 keeps it up
 *                             until the visitor closes it.
 *   data-toast-position="bottom-right"
 *                             top or bottom, plus left, center, or right
 *   data-easter-eggs='["SETEC ASTRONOMY","TOO MANY SECRETS"]'
 *                             strings hidden among the random characters.
 *                             Each is placed once, at a random spot,
 *                             reading left-to-right or top-to-bottom.
 *                             A JSON array, or a pipe-separated list
 *                             ("SETEC ASTRONOMY|TOO MANY SECRETS"). A
 *                             string too long for the screen is skipped.
 *   data-easter-egg-count="0" place only this many, picked at random on
 *                             each run (0 places all of them)
 *
 * Behavior:
 *   - Does nothing when the visitor has prefers-reduced-motion set.
 *   - Does not auto-run when the URL has a #fragment (the visitor is
 *     headed to a specific section).
 *   - Any key, click, tap, or scroll attempt during the fill starts the
 *     reveal early. A key, click, or tap during the reveal finishes it.
 *   - Fires a "sneakersreveal:done" event on document when finished.
 *   - window.SneakersReveal.run( { style: "float" } ) replays it on demand.
 */
( function() {
	"use strict";

	var scriptData = document.currentScript ? document.currentScript.dataset : {};

	var defaults = {
		color: "#6cb6ff",
		background: "#000",
		columns: 80,
		minCell: 9,
		fillMs: 3000,
		holdMs: 350,
		revealMs: 1500,
		fillCharMinMs: 0,
		fillCharMaxMs: 0,
		revealCharMinMs: 0,
		revealCharMaxMs: 0,
		waitForLoad: true,
		maxWaitMs: 8000,
		style: "tiles",
		once: "",
		toast: "",
		toastMs: 6000,
		toastPosition: "bottom-right",
		easterEggs: [],
		easterEggCount: 0,
		blankChance: 0.14,
		font: 'Consolas, "Cascadia Mono", Menlo, "DejaVu Sans Mono", "Liberation Mono", monospace'
	};

	var STORAGE_KEY = "sneakersRevealSeen";
	var running = false;

	// Accepts a real array, a JSON array string, or a pipe-separated string.
	function toStringList( value ) {
		var list = value;
		if ( typeof list === "string" ) {
			list = list.trim();
			if ( list.charAt( 0 ) === "[" ) {
				try {
					list = JSON.parse( list );
				} catch ( e ) {
					list = [];
				}
			} else {
				list = list.length ? list.split( "|" ) : [];
			}
		}
		if ( !Array.isArray( list ) ) {
			return [];
		}
		return list.map( function( item ) {
			return String( item );
		} ).filter( function( item ) {
			return item.trim().length > 0;
		} );
	}

	function readSettings( overrides ) {
		var settings = {};
		var key;
		for ( key in defaults ) {
			settings[ key ] = defaults[ key ];
			if ( scriptData[ key ] !== undefined ) {
				settings[ key ] = scriptData[ key ];
			}
			if ( overrides && overrides[ key ] !== undefined ) {
				settings[ key ] = overrides[ key ];
			}
			if ( Array.isArray( defaults[ key ] ) ) {
				settings[ key ] = toStringList( settings[ key ] );
			}
			if ( typeof defaults[ key ] === "boolean" ) {
				settings[ key ] = !/^(false|0|no|off)$/i.test( String( settings[ key ] ) );
			}
			if ( typeof defaults[ key ] === "number" ) {
				settings[ key ] = parseFloat( settings[ key ] );
				if ( isNaN( settings[ key ] ) || settings[ key ] < 0 ) {
					settings[ key ] = defaults[ key ];
				}
			}
		}
		return settings;
	}

	function seenThisSession() {
		try {
			return window.sessionStorage.getItem( STORAGE_KEY ) === "1";
		} catch ( e ) {
			return false;
		}
	}

	function markSeen() {
		try {
			window.sessionStorage.setItem( STORAGE_KEY, "1" );
		} catch ( e ) {
			// storage unavailable - the effect simply runs again next time
		}
	}

	// --- toast: an optional message shown once the effect is over ---
	var toastBox = null;
	var toastTimer = 0;

	function removeToast() {
		window.clearTimeout( toastTimer );
		if ( toastBox && toastBox.parentNode ) {
			toastBox.parentNode.removeChild( toastBox );
		}
		toastBox = null;
	}

	function hideToast() {
		var box = toastBox;
		window.clearTimeout( toastTimer );
		if ( !box ) {
			return;
		}
		box.style.opacity = "0";
		toastTimer = window.setTimeout( function() {
			if ( toastBox === box ) {
				removeToast();
			}
		}, 350 );
	}

	// All styling is applied through element.style, which a strict
	// Content-Security-Policy allows. Override it from a stylesheet with
	// .sneakers-reveal-toast { ... !important }.
	function showToast( settings ) {
		var box = document.createElement( "div" );
		var content = document.createElement( "div" );
		var close = document.createElement( "button" );
		var position = String( settings.toastPosition ).toLowerCase();
		var style = box.style;

		function startTimer() {
			window.clearTimeout( toastTimer );
			if ( settings.toastMs > 0 ) {
				toastTimer = window.setTimeout( hideToast, settings.toastMs );
			}
		}

		removeToast();

		box.className = "sneakers-reveal-toast";
		box.setAttribute( "role", "status" );
		box.setAttribute( "aria-live", "polite" );
		style.position = "fixed";
		style.zIndex = "2147483646";
		style.boxSizing = "border-box";
		style.maxWidth = "min(26em, calc(100vw - 2em))";
		style.padding = "0.9em 2.8em 0.9em 1.1em";
		style.background = settings.background;
		style.color = settings.color;
		style.border = "1px solid " + settings.color;
		style.font = "16px/1.45 " + settings.font;
		style.boxShadow = "0 6px 24px rgba(0, 0, 0, 0.45)";
		style.opacity = "0";
		style.transition = "opacity 300ms ease";
		style[ position.indexOf( "top" ) !== -1 ? "top" : "bottom" ] = "1em";
		if ( position.indexOf( "left" ) !== -1 ) {
			style.left = "1em";
		} else if ( position.indexOf( "center" ) !== -1 ) {
			style.left = "50%";
			style.transform = "translateX(-50%)";
		} else {
			style.right = "1em";
		}

		content.className = "sneakers-reveal-toast-content";
		content.innerHTML = settings.toast;

		close.type = "button";
		close.className = "sneakers-reveal-toast-close";
		close.setAttribute( "aria-label", "Dismiss" );
		close.textContent = "x";
		close.style.position = "absolute";
		close.style.top = "0.35em";
		close.style.right = "0.45em";
		close.style.padding = "0.2em 0.5em";
		close.style.border = "0";
		close.style.background = "transparent";
		close.style.color = "inherit";
		close.style.font = "inherit";
		close.style.cursor = "pointer";
		close.addEventListener( "click", hideToast );

		// hovering pauses the countdown so the message can be read
		box.addEventListener( "mouseenter", function() {
			window.clearTimeout( toastTimer );
		} );
		box.addEventListener( "mouseleave", startTimer );

		box.appendChild( content );
		box.appendChild( close );
		( document.body || document.documentElement ).appendChild( box );
		toastBox = box;
		void box.offsetWidth;		// commit the starting opacity so the fade-in runs
		style.opacity = "1";
		startTimer();
	}

	function run( overrides ) {
		if ( running ) {
			return false;
		}
		if ( window.matchMedia && window.matchMedia( "(prefers-reduced-motion: reduce)" ).matches ) {
			return false;
		}

		var settings = readSettings( overrides );
		var floatStyle = settings.style === "float";

		removeToast();		// a replay clears any message left from the last run

		// --- grid geometry, in device pixels so cell edges never leave seams ---
		var dpr = window.devicePixelRatio || 1;
		var viewW = document.documentElement.clientWidth || window.innerWidth;
		var viewH = window.innerHeight;
		var pxW = Math.max( 1, Math.round( viewW * dpr ) );
		var pxH = Math.max( 1, Math.round( viewH * dpr ) );
		var cols = Math.max( 10, Math.min( Math.round( settings.columns ) || 80, Math.floor( viewW / Math.max( 1, settings.minCell ) ) ) );
		var cellW = pxW / cols;
		var cellH = cellW * 16 / 9;		// VGA text mode cell is 9 x 16
		var rows = Math.ceil( pxH / cellH );
		var total = cols * rows;

		var canvas = document.createElement( "canvas" );
		canvas.width = pxW;
		canvas.height = pxH;
		canvas.setAttribute( "aria-hidden", "true" );
		canvas.style.cssText = "position:fixed;top:0;left:0;width:100%;height:100%;display:block;"
			+ "z-index:2147483647;touch-action:none;cursor:default;margin:0;padding:0;border:0;";

		var ctx = canvas.getContext( "2d" );
		if ( !ctx ) {
			return false;
		}

		if ( floatStyle ) {
			canvas.style.backgroundColor = settings.background;
			canvas.style.transition = "background-color 250ms linear";
		} else {
			ctx.fillStyle = settings.background;
			ctx.fillRect( 0, 0, pxW, pxH );
		}

		// size the font so one character advance equals one cell width
		ctx.font = "100px " + settings.font;
		var advance = ctx.measureText( "M" ).width / 100;
		if ( !advance ) {
			advance = 0.6;
		}
		var fontPx = Math.max( 4, Math.floor( Math.min( cellW / advance, cellH * 0.95 ) ) );
		ctx.font = fontPx + "px " + settings.font;
		ctx.textAlign = "center";
		ctx.textBaseline = "middle";
		ctx.fillStyle = settings.color;

		function edgeX( col ) {
			return Math.round( col * cellW );
		}

		function edgeY( row ) {
			return Math.round( row * cellH );
		}

		// --- easter eggs: hidden strings laid into the grid, left-to-right or
		// top-to-bottom, at random positions. eggCells maps cell index -> char.
		var eggCells = {};

		function placeEasterEggs() {
			var eggs = settings.easterEggs.slice();
			var fullRows = Math.max( 1, Math.floor( pxH / cellH ) );	// skip a cut-off bottom row
			var limit = Math.round( settings.easterEggCount );
			var i, j, swap, chars, vertical, attempt, col, row, k, index, fits;
			// shuffle, so a count limit picks a different set each time
			for ( i = eggs.length - 1; i > 0; i-- ) {
				j = Math.floor( Math.random() * ( i + 1 ) );
				swap = eggs[ i ];
				eggs[ i ] = eggs[ j ];
				eggs[ j ] = swap;
			}
			if ( limit > 0 && limit < eggs.length ) {
				eggs.length = limit;
			}
			for ( i = 0; i < eggs.length; i++ ) {
				chars = Array.from( eggs[ i ] );
				vertical = Math.random() < 0.5;
				// if the string is too long one way, try the other
				if ( vertical && chars.length > fullRows ) {
					vertical = false;
				} else if ( !vertical && chars.length > cols ) {
					vertical = true;
				}
				if ( chars.length > ( vertical ? fullRows : cols ) ) {
					continue;	// does not fit on this screen either way
				}
				for ( attempt = 0; attempt < 30; attempt++ ) {
					col = Math.floor( Math.random() * ( vertical ? cols : cols - chars.length + 1 ) );
					row = Math.floor( Math.random() * ( vertical ? fullRows - chars.length + 1 : fullRows ) );
					fits = true;
					for ( k = 0; k < chars.length && fits; k++ ) {
						index = vertical ? ( row + k ) * cols + col : row * cols + col + k;
						fits = eggCells[ index ] === undefined;
					}
					if ( fits ) {
						for ( k = 0; k < chars.length; k++ ) {
							index = vertical ? ( row + k ) * cols + col : row * cols + col + k;
							eggCells[ index ] = chars[ k ];
						}
						break;
					}
				}
			}
		}

		placeEasterEggs();

		function drawCell( index ) {
			var egg = eggCells[ index ];
			if ( egg === undefined && Math.random() < settings.blankChance ) {
				return;
			}
			var col = index % cols;
			var row = Math.floor( index / cols );
			// printable ASCII 33 (!) through 95 (_): punctuation, digits, uppercase
			var ch = egg !== undefined ? egg : String.fromCharCode( 33 + Math.floor( Math.random() * 63 ) );
			ctx.fillText( ch, ( edgeX( col ) + edgeX( col + 1 ) ) / 2, ( edgeY( row ) + edgeY( row + 1 ) ) / 2 );
		}

		// True once the page under the screen has stopped moving: the document
		// has loaded, web fonts are in, and every image inside the viewport has
		// arrived. Lazy-loaded images do not hold up the window load event, so
		// they are checked one by one.
		function pageReady() {
			var images = document.images;
			var i, rect;
			if ( document.readyState !== "complete" ) {
				return false;
			}
			if ( document.fonts && document.fonts.status === "loading" ) {
				return false;
			}
			for ( i = 0; i < images.length; i++ ) {
				if ( !images[ i ].complete && images[ i ].getClientRects().length ) {
					rect = images[ i ].getBoundingClientRect();
					if ( rect.bottom >= 0 && rect.top <= viewH && rect.right >= 0 && rect.left <= viewW ) {
						return false;
					}
				}
			}
			return true;
		}

		// replace one cell with a fresh character, so a screen that is waiting
		// on the page keeps flickering instead of looking frozen
		function scrambleCell( index ) {
			if ( eggCells[ index ] !== undefined ) {
				return;		// never overwrite an easter egg
			}
			var col = index % cols;
			var row = Math.floor( index / cols );
			var x = edgeX( col );
			var y = edgeY( row );
			ctx.clearRect( x, y, edgeX( col + 1 ) - x, edgeY( row + 1 ) - y );
			if ( !floatStyle ) {
				ctx.fillStyle = settings.background;
				ctx.fillRect( x, y, edgeX( col + 1 ) - x, edgeY( row + 1 ) - y );
				ctx.fillStyle = settings.color;
			}
			drawCell( index );
		}

		function clearCell( index ) {
			var col = index % cols;
			var row = Math.floor( index / cols );
			var x = edgeX( col );
			var y = edgeY( row );
			ctx.clearRect( x, y, edgeX( col + 1 ) - x, edgeY( row + 1 ) - y );
		}

		// --- animation state ---
		var phase = "fill";
		var phaseStart = 0;
		var drawn = 0;
		var cleared = 0;
		var charClock = 0;		// ms into the phase when the next character is due
		var order = null;
		var frameId = 0;
		var lockX = window.pageXOffset || 0;
		var lockY = window.pageYOffset || 0;

		// a random per-character delay between min and max milliseconds
		function randomDelay( min, max ) {
			var low = Math.min( min, max );
			var high = Math.max( min, max );
			return low + Math.random() * ( high - low );
		}

		function startReveal( now ) {
			var i, j, swap;
			phase = "reveal";
			phaseStart = now;
			charClock = 0;
			order = new Uint32Array( total );
			for ( i = 0; i < total; i++ ) {
				order[ i ] = i;
			}
			for ( i = total - 1; i > 0; i-- ) {
				j = Math.floor( Math.random() * ( i + 1 ) );
				swap = order[ i ];
				order[ i ] = order[ j ];
				order[ j ] = swap;
			}
			if ( floatStyle ) {
				canvas.style.backgroundColor = "transparent";
			}
		}

		function finish() {
			if ( phase === "done" ) {
				return;
			}
			phase = "done";
			window.cancelAnimationFrame( frameId );
			window.removeEventListener( "keydown", onKey, true );
			window.removeEventListener( "wheel", onScrollAttempt, wheelOptions );
			window.removeEventListener( "touchmove", onScrollAttempt, wheelOptions );
			window.removeEventListener( "scroll", onScroll, true );
			canvas.removeEventListener( "pointerdown", onPointer );
			if ( canvas.parentNode ) {
				canvas.parentNode.removeChild( canvas );
			}
			running = false;
			if ( String( settings.toast ).trim().length ) {
				showToast( settings );
			}
			document.dispatchEvent( new CustomEvent( "sneakersreveal:done" ) );
		}

		function advancePhase() {
			if ( phase === "fill" || phase === "hold" ) {
				startReveal( window.performance.now() );
			} else if ( phase === "reveal" ) {
				finish();
			}
		}

		function tick( now ) {
			var target;
			if ( phase === "done" ) {
				return;
			}
			if ( !phaseStart ) {
				phaseStart = now;
			}
			if ( phase === "fill" ) {
				if ( settings.fillCharMaxMs > 0 ) {
					// random delay per character
					while ( drawn < total && charClock <= now - phaseStart ) {
						drawCell( drawn++ );
						charClock += randomDelay( settings.fillCharMinMs, settings.fillCharMaxMs );
					}
				} else {
					// even pace, sized to finish in fillMs
					target = settings.fillMs > 0 ? Math.min( total, Math.floor( ( now - phaseStart ) / settings.fillMs * total ) ) : total;
					while ( drawn < target ) {
						drawCell( drawn++ );
					}
				}
				if ( drawn >= total ) {
					phase = "hold";
					phaseStart = now;
				}
			} else if ( phase === "hold" ) {
				// wait for the page to settle (up to maxWaitMs) so nothing
				// loads in or shifts while it is being revealed
				if ( now - phaseStart >= settings.holdMs && ( !settings.waitForLoad || pageReady() || now - phaseStart >= settings.maxWaitMs ) ) {
					startReveal( now );
				} else {
					for ( target = Math.max( 1, Math.round( total / 150 ) ); target > 0; target-- ) {
						scrambleCell( Math.floor( Math.random() * total ) );
					}
				}
			} else if ( phase === "reveal" ) {
				if ( settings.revealCharMaxMs > 0 ) {
					while ( cleared < total && charClock <= now - phaseStart ) {
						clearCell( order[ cleared++ ] );
						charClock += randomDelay( settings.revealCharMinMs, settings.revealCharMaxMs );
					}
				} else {
					target = settings.revealMs > 0 ? Math.min( total, Math.floor( ( now - phaseStart ) / settings.revealMs * total ) ) : total;
					while ( cleared < target ) {
						clearCell( order[ cleared++ ] );
					}
				}
				if ( cleared >= total ) {
					finish();
					return;
				}
			}
			frameId = window.requestAnimationFrame( tick );
		}

		// --- input: block scrolling, let the visitor move things along ---
		var wheelOptions = { passive: false, capture: true };

		function onKey( event ) {
			// leave browser shortcuts (reload, dev tools, tab switching) alone
			if ( event.ctrlKey || event.metaKey || event.altKey || /^(F\d+|Tab|Shift|Control|Alt|Meta|CapsLock)$/.test( event.key ) ) {
				return;
			}
			event.preventDefault();
			if ( !event.repeat ) {
				advancePhase();
			}
		}

		function onPointer( event ) {
			event.preventDefault();
			advancePhase();
		}

		function onScrollAttempt( event ) {
			event.preventDefault();
			// a scroll attempt starts the reveal but never cuts it short,
			// because wheel events arrive in long bursts
			if ( phase === "fill" || phase === "hold" ) {
				advancePhase();
			}
		}

		function onScroll() {
			// catches scrollbar drags and anything else the handlers above miss
			if ( window.pageXOffset !== lockX || window.pageYOffset !== lockY ) {
				window.scrollTo( lockX, lockY );
			}
		}

		running = true;
		window.addEventListener( "keydown", onKey, true );
		window.addEventListener( "wheel", onScrollAttempt, wheelOptions );
		window.addEventListener( "touchmove", onScrollAttempt, wheelOptions );
		window.addEventListener( "scroll", onScroll, true );
		canvas.addEventListener( "pointerdown", onPointer );

		// documentElement exists even when this runs in <head> before <body>
		document.documentElement.appendChild( canvas );
		frameId = window.requestAnimationFrame( tick );
		return true;
	}

	window.SneakersReveal = { run: run, hideToast: hideToast };

	// --- auto-run on page load ---
	var autoSettings = readSettings();
	if ( window.location.hash.length > 1 ) {
		return;
	}
	if ( autoSettings.once === "session" ) {
		if ( seenThisSession() ) {
			return;
		}
		markSeen();
	}
	run();
}() );
