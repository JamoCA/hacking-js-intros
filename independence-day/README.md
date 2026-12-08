# jolly-roger.js

![A pale blue skull and crossbones with its jaw open, in an eight-sided frame on a black screen](media/jolly-roger-hero.png)

A page intro that plays before your site appears. The screen of a mid-1990s laptop: in a blue compiler window a few lines are typed, a file is loaded and run, and a bar creeps across while the upload goes through. Then the screen cuts to black and a skull and crossbones in an eight-sided frame laughs at whoever is on the other end.

It is a tribute to the virus upload in Independence Day (1996).

The script is one file with no dependencies, and everything is drawn and synthesized in the browser.

[Watch the demo clip](media/jolly-roger-demo.mp4) (silent, 960 x 540).

## Quick start

Load the script in `<head>`, without `defer` or `async`, so the page never flashes before the intro appears:

```html
<script src="jolly-roger.js"></script>
```

Open `index.html` for a demo page.

ESC or a click ends the intro. Scrolling is blocked until it ends, and a `jollyroger:done` event fires on `document` when it does. The whole thing runs about 21 seconds.

## Options

Set these as data attributes on the script tag:

```html
<script src="jolly-roger.js" data-payload="surprise" data-once="session"></script>
```

Or define `window.JOLLY_ROGER_OPTIONS` before the script loads, using the camelCase name.

| Attribute | Default | Meaning |
|---|---|---|
| `data-payload` | `jolly roger` | The name of the file that is loaded. |
| `data-target` | `MOTHERSHIP` | Where the upload is going. |
| `data-color` | `#bfe9ff` | The color of the skull, as a hex color. |
| `data-start` | `auto` | `auto` starts at once. Browsers block sound until the visitor interacts, so an auto start is usually silent. `gate` waits on a PRESS ANY KEY line first, which lets the sound be heard. |
| `data-autoplay` | `true` | `false` does nothing on load. Call `JollyRoger.play()` yourself. |
| `data-sound` | `true` | Key ticks, upload chatter, and a synthesized laugh. |
| `data-key-sound` | `true` | Any key except ESC pressed during the show switches the sound on, because browsers allow sound only after the visitor interacts. Until then the hint line reads ESC TO SKIP - ANY OTHER KEY FOR SOUND. `false` leaves key presses alone. |
| `data-volume` | `0.5` | 0 to 1. |
| `data-speed` | `1` | Time multiplier for the whole show. |
| `data-once` | (empty) | `session` runs the intro only once per browser session. |

From script, `JollyRoger.play(options)` starts it and `JollyRoger.stop()` ends it.

## The laugh

The skull is drawn from simple shapes with a separate lower jaw, which works in three bursts. Each beat of the jaw plays a short falling tone, so the laugh is synthesized and is not a recording. Visitors whose system asks for reduced motion get a slower jaw.

## Credits

Inspired by Independence Day (1996). Nothing is sampled from the film: no audio, no frames, no screen captures.
