# gatekeeper.js

![A lavender 1990s web page with a navy welcome banner for Houston Electric Utilities](media/gatekeeper-hero.png)

A page intro that plays before your site appears. A mid-1990s company web page loads in strips, the way pages did over a modem, and scrolls to a password prompt. The mouse pointer ignores the password box, drifts down to a tiny pi symbol in the corner of the page, and clicks it with CTRL and SHIFT held. The back door opens: columns of records pour past while a red UNAUTHORIZED ACCESS banner flashes.

It is a tribute to the pi symbol scene in The Net (1995). The page and the records are props.

The script is one file with no dependencies, and everything is drawn and synthesized in the browser.

[Watch the demo clip](media/gatekeeper-demo.mp4) (silent, 960 x 540).

## Quick start

Load the script in `<head>`, without `defer` or `async`, so the page never flashes before the intro appears:

```html
<script src="gatekeeper.js"></script>
```

Open `index.html` for a demo page.

ESC or a click ends the intro. Scrolling is blocked until it ends, and a `gatekeeper:done` event fires on `document` when it does. The whole thing runs about 20 seconds.

## Options

Set these as data attributes on the script tag:

```html
<script src="gatekeeper.js" data-site="Acme Power and Light" data-once="session"></script>
```

Or define `window.GATEKEEPER_OPTIONS` before the script loads, using the camelCase name.

| Attribute | Default | Meaning |
|---|---|---|
| `data-site` | `Houston Electric Utilities` | The name on the web page. |
| `data-tagline` | `Internet Access Point` | The line under the name. |
| `data-guard` | `Gatekeeper` | The security product named under the password box. |
| `data-alert` | `UNAUTHORIZED ACCESS` | The banner text. |
| `data-start` | `auto` | `auto` starts at once. Browsers block sound until the visitor interacts, so an auto start is usually silent. `gate` waits on a PRESS ANY KEY line first, which lets the sound be heard. |
| `data-autoplay` | `true` | `false` does nothing on load. Call `Gatekeeper.play()` yourself. |
| `data-sound` | `true` | A click, a buzzer, and data chatter. |
| `data-key-sound` | `true` | Any key except ESC pressed during the show switches the sound on, because browsers allow sound only after the visitor interacts. Until then the hint line reads ESC TO SKIP - ANY OTHER KEY FOR SOUND. `false` leaves key presses alone. |
| `data-volume` | `0.5` | 0 to 1. |
| `data-speed` | `1` | Time multiplier for the whole show. |
| `data-once` | (empty) | `session` runs the intro only once per browser session. |

From script, `Gatekeeper.play(options)` starts it and `Gatekeeper.stop()` ends it.

## The banner

The red banner flashes on and off seven times, a little over once a second at its fastest.

## Credits

Inspired by The Net (1995). Nothing is sampled from the film: no audio, no frames, no screen captures.
