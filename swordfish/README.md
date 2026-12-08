# sixty-seconds.js

![Glowing blue text on black: a countdown clock, and ACCESS GRANTED in green over a ring](media/sixty-seconds-hero.png)

A page intro that plays before your site appears. Glowing blue type on black, and a clock in the corner counting down from sixty. A compiler window fills with code, a wall of account names is tried one after another, an address comes up, passwords are refused, and with a second or two left the screen turns green: ACCESS GRANTED.

It is a tribute to the sixty-second test in Swordfish (2001). It is a light show and does not talk to anything.

The script is one file with no dependencies, and everything is drawn and synthesized in the browser.

[Watch the demo clip](media/sixty-seconds-demo.mp4) (silent, 960 x 540).

## Quick start

Load the script in `<head>`, without `defer` or `async`, so the page never flashes before the intro appears:

```html
<script src="sixty-seconds.js"></script>
```

Open `index.html` for a demo page.

ESC or a click ends the intro. Scrolling is blocked until it ends, and a `sixtyseconds:done` event fires on `document` when it does. The whole thing runs about 17 seconds.

## Options

Set these as data attributes on the script tag:

```html
<script src="sixty-seconds.js" data-org="MY SITE" data-once="session"></script>
```

Or define `window.SIXTY_SECONDS_OPTIONS` before the script loads, using the camelCase name.

| Attribute | Default | Meaning |
|---|---|---|
| `data-org` | `DEPARTMENT OF DEFENSE` | Whose system it is. |
| `data-result` | `ACCESS GRANTED` | The last line. |
| `data-ip` | `213.225.312.5` | The address shown. The default is not a real address, because no part of one can be over 255. |
| `data-color` | `#2f8dff` | The color of the type. |
| `data-start` | `auto` | `auto` starts at once. Browsers block sound until the visitor interacts, so an auto start is usually silent. `gate` waits on a PRESS ANY KEY line first, which lets the sound be heard. |
| `data-autoplay` | `true` | `false` does nothing on load. Call `SixtySeconds.play()` yourself. |
| `data-sound` | `true` | Key ticks, a pulse each second, buzzers, and a chime. |
| `data-key-sound` | `true` | Any key except ESC pressed during the show switches the sound on, because browsers allow sound only after the visitor interacts. Until then the hint line reads ESC TO SKIP - ANY OTHER KEY FOR SOUND. `false` leaves key presses alone. |
| `data-volume` | `0.5` | 0 to 1. |
| `data-speed` | `1` | Time multiplier for the whole show. |
| `data-once` | (empty) | `session` runs the intro only once per browser session. |

From script, `SixtySeconds.play(options)` starts it and `SixtySeconds.stop()` ends it.

## The clock

The clock runs fast: sixty seconds go by in about fourteen. It stops when access is granted.

## Credits

Inspired by Swordfish (2001). Nothing is sampled from the film: no audio, no frames, no screen captures.
