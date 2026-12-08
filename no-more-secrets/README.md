# sneakers-reveal.js

A page intro based on the decryption scene in the 1992 movie *Sneakers*. The visitor first sees a black screen filling up with random fixed-width characters. The characters then drop out at random until the real page is showing. Scrolling is blocked until the effect is over.

It is one JavaScript file with no dependencies. It works on top of any page and does not change your markup or styles.

## Quick start

1. Copy `sneakers-reveal.js` to your site.
2. Add it to the `<head>` of the page:

```html
<head>
	<script src="/js/sneakers-reveal.js"></script>
</head>
```

That is the whole install. See it running in the [live demo](https://jamoca.github.io/sneakers-reveal-js/), or open `index.html` from this repository in a browser.

Two rules for the script tag:

- Put it in `<head>`, not at the bottom of `<body>`.
- Do not add `defer` or `async`.

Both rules exist for the same reason. The script has to run before the browser paints anything, or visitors will see the page flash before the black screen covers it.

## What the visitor sees

1. A black screen covers the viewport and scrolling is blocked.
2. Random characters type in from the top, row by row (3 seconds by default).
3. The full screen holds briefly. If the page is still loading, it keeps holding and the characters flicker while it waits.
4. Characters are removed in random order and the page shows through (1.5 seconds by default).
5. The overlay is removed and the page scrolls normally.

Visitors can hurry it along:

- A key press, click, tap, or scroll attempt during steps 2 or 3 jumps to step 4.
- A key press, click, or tap during step 4 ends the effect at once.

Browser shortcuts such as reload and dev tools are left alone.

## When it does not run

- **Reduced motion.** If the visitor's system has reduced motion turned on, the script exits before drawing anything.
- **Links to a section.** If the URL contains a `#fragment`, the effect is skipped so the visitor lands on the section they asked for.
- **Once per session.** If you set `data-once="session"`, it runs on the first page view of a browser session and is skipped after that.

## Settings

Settings are `data-` attributes on the script tag. All of them are optional.

```html
<script src="/js/sneakers-reveal.js"
	data-color="#6cb6ff"
	data-columns="64"
	data-hold-ms="1000"
	data-once="session"></script>
```

### Look

| Attribute | Default | What it does |
|---|---|---|
| `data-color` | `#6cb6ff` | Character color. |
| `data-background` | `#000` | Screen color. |
| `data-columns` | `80` | Characters per row. Lower numbers make bigger characters. Narrow screens use fewer columns automatically so the text stays readable. |
| `data-min-cell` | `9` | Smallest character width, in CSS pixels. This is what reduces the column count on phones. |
| `data-font` | Consolas, Cascadia Mono, Menlo, and other monospace fonts | CSS font-family list. Use fixed-width fonts. |
| `data-style` | `tiles` | `tiles` or `float`. See [Two styles](#two-styles). |

### Timing

| Attribute | Default | What it does |
|---|---|---|
| `data-fill-ms` | `3000` | Time to fill the screen, in milliseconds. |
| `data-hold-ms` | `350` | Pause after the screen is full, before characters start to disappear. |
| `data-reveal-ms` | `1500` | Time to remove every character. |
| `data-wait-for-load` | `true` | Hold the full screen until the page has loaded. See [Slow pages and layout shift](#slow-pages-and-layout-shift). |
| `data-max-wait-ms` | `8000` | Longest that wait can last before the page is revealed anyway. |
| `data-once` | (empty) | Set to `session` to run only once per browser session. |

### Random character timing

By default, characters appear and disappear at an even pace. To give each character its own random delay, set a maximum (and optionally a minimum) in milliseconds per character. Decimals are allowed.

| Attribute | Default | What it does |
|---|---|---|
| `data-fill-char-min-ms` | `0` | Shortest delay between characters while filling. |
| `data-fill-char-max-ms` | `0` | Longest delay while filling. Any value above 0 turns random timing on for the fill and `data-fill-ms` is ignored. |
| `data-reveal-char-min-ms` | `0` | Shortest delay between characters while revealing. |
| `data-reveal-char-max-ms` | `0` | Longest delay while revealing. Any value above 0 turns random timing on for the reveal and `data-reveal-ms` is ignored. |

With random timing, the total time is roughly the number of characters on screen multiplied by the average delay. A desktop screen at 80 columns holds about 2,000 characters, so a range of 0 to 4 gives a fill of about 4 seconds. Phones show fewer characters and finish sooner.

### Easter eggs

You can hide your own text among the random characters.

```html
<script src="/js/sneakers-reveal.js"
	data-easter-eggs='["SETEC ASTRONOMY","TOO MANY SECRETS"]'></script>
```

| Attribute | Default | What it does |
|---|---|---|
| `data-easter-eggs` | (none) | Strings to hide. A JSON array, or a pipe-separated list such as `"SETEC ASTRONOMY\|TOO MANY SECRETS"`. |
| `data-easter-egg-count` | `0` | Place only this many, picked at random on each page view. `0` places all of them. |

How they are placed:

- Each string appears once, at a random position, reading either left-to-right or top-to-bottom.
- Strings never overlap each other.
- A string that is too long for one direction uses the other. A string too long for both is skipped, which happens more often on phones.
- They are drawn in the same color as everything else. The random characters are uppercase letters, digits, and punctuation, so uppercase strings blend in best.

When using the JSON form, wrap the attribute in single quotes so the double quotes inside it are left alone.

### Closing message

A black screen full of scrolling characters can look like something has gone wrong. You can show a short message when the effect ends to let visitors know it was intentional.

```html
<script src="/js/sneakers-reveal.js"
	data-toast="&lt;strong&gt;Relax, nothing was hacked.&lt;/strong&gt;&lt;br&gt;That was only the page intro."></script>
```

| Attribute | Default | What it does |
|---|---|---|
| `data-toast` | (empty) | HTML for the message. Empty shows nothing. |
| `data-toast-ms` | `6000` | How long the message stays, in milliseconds. `0` keeps it up until the visitor closes it. |
| `data-toast-position` | `bottom-right` | `top` or `bottom`, combined with `left`, `center`, or `right`. For example `top-center`. |

How it behaves:

- It appears when the effect ends, whether the effect finished on its own or the visitor skipped it. It does not appear when the effect never ran.
- It fades out by itself, and it has a close button. Hovering over it pauses the countdown.
- It uses the same colors and font as the effect.
- No other library is needed. It is not connected to toastr or any other notification plugin.

Writing the HTML:

- Inside an attribute, write `<` as `&lt;` and `>` as `&gt;`, as in the example above. From JavaScript you can pass plain HTML: `SneakersReveal.run( { toast: "<strong>Relax.</strong>" } )`.
- The HTML is inserted exactly as written. Only use markup you wrote yourself. Never build it from visitor input such as a URL parameter or a form field.

To restyle it, target `.sneakers-reveal-toast` in your stylesheet. The script sets its styles directly on the element, so your rules need `!important`:

```css
.sneakers-reveal-toast {
	border-radius: 6px !important;
	font-family: Georgia, serif !important;
}
```

## Two styles

**`tiles`** (default). Each character sits on its own black tile. Removing a character removes its tile, which punches a hole through to the page. This works over any page, light or dark.

**`float`**. The black screen fades away when the reveal starts and the characters float directly over the page until they are removed. This is closer to the film, where the text sits over a dark map. It needs a dark page behind it, because light blue characters are hard to read on a light background.

## Slow pages and layout shift

The page loads normally underneath the black screen. With `data-wait-for-load="true"` (the default), the reveal does not start until:

- the document has finished loading,
- web fonts have loaded, and
- every image inside the visible area has arrived, including lazy-loaded images.

This matters most on a first visit, when nothing is cached. On a repeat visit the page is usually ready before the fill ends, so the wait adds no time. The wait never lasts longer than `data-max-wait-ms`, and a visitor can always skip it with a key press, click, or tap.

A few things the script cannot do for you:

- **Images below the first screen** are not waited on. Give every image `width` and `height` attributes (or a CSS `aspect-ratio`) so it reserves its space before it loads.
- **Background images swapped in by a script** after the page has loaded cannot be detected.
- **Content inserted late** by other scripts, such as ads or embedded widgets, can still move the page.

## JavaScript API

The script adds one global object.

```js
// Run the effect again, with the settings from the script tag
window.SneakersReveal.run();

// Run it with different settings for this run only
window.SneakersReveal.run( {
	style: "float",
	columns: 64,
	easterEggs: [ "NO MORE SECRETS" ]
} );
```

Setting names are the attribute names in camelCase without the `data-` prefix, so `data-reveal-ms` becomes `revealMs`.

`window.SneakersReveal.hideToast()` closes the closing message early, if one is showing.

`run()` returns `true` if the effect started. It returns `false` if the effect is already running or the visitor has reduced motion turned on.

An event fires on `document` when the effect ends, whether it finished on its own or was skipped:

```js
document.addEventListener( "sneakersreveal:done", function() {
	// start a hero animation, focus a search box, and so on
} );
```

The event does not fire when the effect never ran (reduced motion, a `#fragment` URL, or a repeat view with `data-once="session"`). If something on your page must happen either way, do not make it depend on this event alone.

## Good to know

- The overlay is a single `<canvas>` appended to the `<html>` element. It is marked `aria-hidden` and is removed completely when the effect ends.
- The page scrollbar stays visible during the effect. The script blocks scrolling by canceling scroll input instead of hiding the scrollbar, so the page does not shift sideways when the effect ends.
- The character grid is sized once when the effect starts. If the window is resized while it is running, the overlay stretches to fit until it finishes.
- A visitor who skips the fill early will not see any easter egg in the part of the screen that had not filled yet.

## Credits

Inspired by the "no more secrets" scene in *Sneakers* (1992) and by Brian Barto's terminal tool [no-more-secrets](https://github.com/bartobri/no-more-secrets). This script was written from scratch for the browser and contains no code from that project.
