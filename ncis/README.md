# unplugged.js

![A blue desktop buried in red and blue warning boxes around a black INTRUSION DETECTION window](media/unplugged-hero.png)

A page intro that plays before your site appears. A lab workstation on a quiet afternoon: a case database and a network monitor. A red INTRUSION DETECTION window opens, warning boxes start to pile up faster than anyone could close them, and the command line fills with the output of two people typing on one keyboard at the same time. None of it helps. Then the whole screen collapses to a white line and goes black.

It is a tribute to the two-on-one-keyboard scene in the television series NCIS. No agency name or seal is used.

The script is one file with no dependencies, and everything is drawn and synthesized in the browser.

[Watch the demo clip](media/unplugged-demo.mp4) (silent, 960 x 540).

## Quick start

Load the script in `<head>`, without `defer` or `async`, so the page never flashes before the intro appears:

```html
<script src="unplugged.js"></script>
```

Open `index.html` for a demo page.

ESC or a click ends the intro. Scrolling is blocked until it ends, and a `unplugged:done` event fires on `document` when it does. The whole thing runs about 21 seconds.

## Options

Set these as data attributes on the script tag:

```html
<script src="unplugged.js" data-lab="QA LAB" data-once="session"></script>
```

Or define `window.UNPLUGGED_OPTIONS` before the script loads, using the camelCase name.

| Attribute | Default | Meaning |
|---|---|---|
| `data-lab` | `FORENSICS LAB` | The name on the workstation. |
| `data-popups` | `34` | How many warning boxes pile up, from 8 to 80. More boxes make a longer intro. |
| `data-message` | `(somebody pulled the plug)` | The line typed on the black screen at the end. Empty for none. |
| `data-start` | `auto` | `auto` starts at once. Browsers block sound until the visitor interacts, so an auto start is usually silent. `gate` waits on a PRESS ANY KEY line first, which lets the sound be heard. |
| `data-autoplay` | `true` | `false` does nothing on load. Call `Unplugged.play()` yourself. |
| `data-sound` | `true` | Frantic key clatter, a beep for each popup, and the power going off. |
| `data-key-sound` | `true` | Any key except ESC pressed during the show switches the sound on, because browsers allow sound only after the visitor interacts. Until then the hint line reads ESC TO SKIP - ANY OTHER KEY FOR SOUND. `false` leaves key presses alone. |
| `data-volume` | `0.5` | 0 to 1. |
| `data-speed` | `1` | Time multiplier for the whole show. |
| `data-once` | (empty) | `session` runs the intro only once per browser session. |

From script, `Unplugged.play(options)` starts it and `Unplugged.stop()` ends it.

## Two people, one keyboard

The command line is typed from two commands at once, one letter from each in turn, so `isolate node 12` and `trace source address` come out as one line of nonsense. The workstation answers each line with an error.

## Fast popups

The warning boxes speed up from about two a second to about eight a second. Each one is small, and they are not flashes of the whole screen. Visitors whose system asks for reduced motion get a steady two a second.

## Credits

Inspired by NCIS (2003-present). Nothing is sampled from the show: no audio, no frames, no screen captures.
