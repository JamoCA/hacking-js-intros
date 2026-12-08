# gibson.js

![A flight between translucent teal towers covered in blocks of data, over purple circuit traces on a black floor](media/gibson-hero.png)

A page intro that plays before your site appears. A login with three green lights, then a flight down an avenue inside a supercomputer. Glass towers covered in blocks of data stand on a floor of glowing circuit traces, and pulses of light run along the traces underneath. The flight slows, a file list scrolls up, and one file is picked out and copied.

It is a tribute to the flights through the Gibson in Hackers (1995). It is drawn on a plain 2D canvas, with no WebGL and no libraries.

The script is one file with no dependencies, and everything is drawn and synthesized in the browser.

[Watch the demo clip](media/gibson-demo.mp4) (silent, 960 x 540).

## Quick start

Load the script in `<head>`, without `defer` or `async`, so the page never flashes before the intro appears:

```html
<script src="gibson.js"></script>
```

Open `index.html` for a demo page.

ESC or a click ends the intro. Scrolling is blocked until it ends, and a `gibson:done` event fires on `document` when it does. The whole thing runs about 22 seconds.

## Options

Set these as data attributes on the script tag:

```html
<script src="gibson.js" data-file="SECRETS" data-once="session"></script>
```

Or define `window.GIBSON_OPTIONS` before the script loads, using the camelCase name.

| Attribute | Default | Meaning |
|---|---|---|
| `data-user` | `ZERO COOL` | The name typed at the login. |
| `data-file` | `GARBAGE` | The file that gets picked out and copied. |
| `data-color` | `#3dffc8` | The color of the towers, as `#rrggbb`. |
| `data-start` | `auto` | `auto` starts at once. Browsers block sound until the visitor interacts, so an auto start is usually silent. `gate` waits on a PRESS ANY KEY line first, which lets the sound be heard. |
| `data-autoplay` | `true` | `false` does nothing on load. Call `Gibson.play()` yourself. |
| `data-sound` | `true` | A low hum that rises with the speed, passing whooshes, and menu ticks. |
| `data-key-sound` | `true` | Any key except ESC pressed during the show switches the sound on, because browsers allow sound only after the visitor interacts. Until then the hint line reads ESC TO SKIP - ANY OTHER KEY FOR SOUND. `false` leaves key presses alone. |
| `data-volume` | `0.5` | 0 to 1. |
| `data-speed` | `1` | Time multiplier for the whole show. |
| `data-once` | (empty) | `session` runs the intro only once per browser session. |

From script, `Gibson.play(options)` starts it and `Gibson.stop()` ends it.

## The towers

The city is endless and is worked out from the row number, so it costs no memory and every visit flies the same avenue. Each frame draws about a hundred translucent walls and a thousand or more data blocks.

## Credits

Inspired by Hackers (1995). Nothing is sampled from the film: no audio, no frames, no screen captures.
