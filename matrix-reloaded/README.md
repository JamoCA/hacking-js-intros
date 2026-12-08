# reloaded.js

![A mint-green terminal listing grid nodes going offline under an alert box](media/reloaded-hero.png)

A page intro that plays before your site appears. A mint-green terminal scans a host, finds one open port, resets the root password, logs in, and switches off a city power grid one node at a time. An alert takes over, the screen collapses to a line, and the page is there.

It is a tribute to the power station scene in The Matrix Reloaded (2003). The script is one file with no dependencies, and everything is drawn and synthesized in the browser.

[Watch the demo clip](media/reloaded-demo.mp4) (silent, 1280 x 720).

## Quick start

Load the script in `<head>`, without `defer` or `async`, so the page never flashes before the black screen appears:

```html
<script src="reloaded.js"></script>
```

Open `index.html` for a demo page.

ESC or a click ends the intro. Scrolling is blocked until it ends, and a `reloaded:done` event fires on `document` when it does. The whole thing runs about 25 seconds.

## Options

Set these as data attributes on the script tag:

```html
<script src="reloaded.js" data-start="gate" data-speed="1.5" data-once="session"></script>
```

Or define `window.RELOADED_OPTIONS` before the script loads, using the camelCase name, for example `{ speed: 2 }`.

| Attribute | Default | Meaning |
|---|---|---|
| `data-start` | `auto` | `auto` starts at once. Browsers block sound until the visitor interacts, so an auto start is usually silent. `gate` waits on a PRESS ANY KEY line first, which lets the key clicks and beeps be heard. |
| `data-autoplay` | `true` | `false` does nothing on load. Call `Reloaded.play()` yourself. |
| `data-sound` | `true` | Key clicks, beeps, and the power-down. |
| `data-key-sound` | `true` | Any key except ESC pressed during the show switches the sound on, because browsers allow sound only after the visitor interacts. Until then the hint line reads ESC TO SKIP - ANY OTHER KEY FOR SOUND. `false` leaves key presses alone. |
| `data-volume` | `0.5` | 0 to 1. |
| `data-speed` | `1` | Time multiplier for the whole show. |
| `data-color` | `#7dffc6` | Text color. |
| `data-host` | `10.2.2.2` | Address shown in the commands. |
| `data-password` | `Z10N0101` | Password shown in the exploit. |
| `data-first-node` | `21` | First grid node switched off. |
| `data-last-node` | `48` | Last grid node switched off. |
| `data-once` | (empty) | `session` runs the intro only once per browser session. |

From script, `Reloaded.play(options)` starts it and `Reloaded.stop()` ends it.

## About the text

The wording follows the film's screen, including its two typos, "scanneds" and "Reseting". The commands are props: `sshnuke` is not a real program, and the script does not scan or connect to anything.

## Credits

Inspired by The Matrix Reloaded (2003). Nothing is sampled from the film: no audio, no frames, no screen captures.
