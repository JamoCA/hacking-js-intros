# gridlock.js

![An amber street grid with one bright green route, red signals everywhere else, and a count of stopped vehicles](media/gridlock-hero.png)

A page intro that plays before your site appears. An amber street map of a city on a black screen. A red box picks out a district and the view pushes in. An access code is accepted, and the traffic signals stop taking turns: one route goes green from end to end for a single truck, every other light goes red, and the little cars back up block by block. Then the control room's wall of monitors goes dark and a message comes up, one word to a screen.

It is a tribute to the traffic hack in The Italian Job (2003). The street grid is made up and is not a real city.

The script is one file with no dependencies, and everything is drawn and synthesized in the browser.

[Watch the demo clip](media/gridlock-demo.mp4) (silent, 960 x 540).

## Quick start

Load the script in `<head>`, without `defer` or `async`, so the page never flashes before the intro appears:

```html
<script src="gridlock.js"></script>
```

Open `index.html` for a demo page.

ESC or a click ends the intro. Scrolling is blocked until it ends, and a `gridlock:done` event fires on `document` when it does. The whole thing runs about 22 seconds.

## Options

Set these as data attributes on the script tag:

```html
<script src="gridlock.js" data-city="CHICAGO" data-once="session"></script>
```

Or define `window.GRIDLOCK_OPTIONS` before the script loads, using the camelCase name.

| Attribute | Default | Meaning |
|---|---|---|
| `data-city` | `LOS ANGELES` | The name on the access box. |
| `data-message` | `YOU'LL NEVER SHUT DOWN THE REAL NAPSTER` | The words on the wall of monitors, one per screen, 14 at most. |
| `data-start` | `auto` | `auto` starts at once. Browsers block sound until the visitor interacts, so an auto start is usually silent. `gate` waits on a PRESS ANY KEY line first, which lets the sound be heard. |
| `data-autoplay` | `true` | `false` does nothing on load. Call `Gridlock.play()` yourself. |
| `data-sound` | `true` | Data ticks, signal beeps, and a thump for each word. |
| `data-key-sound` | `true` | Any key except ESC pressed during the show switches the sound on, because browsers allow sound only after the visitor interacts. Until then the hint line reads ESC TO SKIP - ANY OTHER KEY FOR SOUND. `false` leaves key presses alone. |
| `data-volume` | `0.5` | 0 to 1. |
| `data-speed` | `1` | Time multiplier for the whole show. |
| `data-once` | (empty) | `session` runs the intro only once per browser session. |

From script, `Gridlock.play(options)` starts it and `Gridlock.stop()` ends it.

## The traffic

The cars are a small simulation, not a recording: each one stops for a red light or for the car in front, so the jam builds differently every time and the count of stopped vehicles is real.

## Credits

Inspired by The Italian Job (2003). Nothing is sampled from the film: no audio, no frames, no screen captures.
