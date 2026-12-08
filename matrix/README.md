# wake-up.js

![Green text reading Wake up, Neo... in the top left corner of a black screen](media/wake-up-hero.png)

A page intro that plays before your site appears. Green text types itself in the top left corner of a black screen, one line at a time. The last line appears all at once, somebody knocks twice, and the page is there.

It is a tribute to the opening of The Matrix (1999).

The script is one file with no dependencies, and everything is drawn and synthesized in the browser.

[Watch the demo clip](media/wake-up-demo.mp4) (silent, 1280 x 720).

## Quick start

Load the script in `<head>`, without `defer` or `async`, so the page never flashes before the intro appears:

```html
<script src="wake-up.js"></script>
```

Open `index.html` for a demo page.

ESC or a click ends the intro. Scrolling is blocked until it ends, and a `wakeup:done` event fires on `document` when it does. The whole thing runs about 22 seconds.

## Options

Set these as data attributes on the script tag:

```html
<script src="wake-up.js" data-name="Trinity" data-once="session"></script>
```

Or define `window.WAKE_UP_OPTIONS` before the script loads, using the camelCase name.

| Attribute | Default | Meaning |
|---|---|---|
| `data-name` | `Neo` | Who the screen is talking to. |
| `data-lines` | (the four film lines) | Your own lines, as a JSON array or a list separated by `\|` characters. The last line appears all at once. `{name}` is replaced by `data-name`. |
| `data-color` | `#7dffa3` | Text color. |
| `data-start` | `auto` | `auto` starts at once. Browsers block sound until the visitor interacts, so an auto start is usually silent. `gate` waits on a PRESS ANY KEY line first, which lets the sound be heard. |
| `data-autoplay` | `true` | `false` does nothing on load. Call `WakeUp.play()` yourself. |
| `data-sound` | `true` | Key ticks and the knock at the end. |
| `data-key-sound` | `true` | Any key except ESC pressed during the show switches the sound on, because browsers allow sound only after the visitor interacts. Until then the hint line reads ESC TO SKIP - ANY OTHER KEY FOR SOUND. `false` leaves key presses alone. |
| `data-volume` | `0.5` | 0 to 1. |
| `data-speed` | `1` | Time multiplier for the whole show. |
| `data-once` | (empty) | `session` runs the intro only once per browser session. |

From script, `WakeUp.play(options)` starts it and `WakeUp.stop()` ends it.

## Your own lines

```html
<script src="wake-up.js" data-lines="Hello, {name}.|The site is ready.|Come in."></script>
```

When using the JSON form, wrap the attribute in single quotes so the double quotes inside it are left alone.

## Credits

Inspired by The Matrix (1999). Nothing is sampled from the film: no audio, no frames, no screen captures.
