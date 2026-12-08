# pin-crack.js

![A gray-green LCD showing 9003 four times and the line PIN IDENTIFICATION NUMBER: 9003](media/pin-crack-hero.png)

A page intro that plays before your site appears. The 40-column LCD of an early-1990s palmtop computer shows a program banner and asks for a key press. The screen fills with churning digits, the block narrows column by column, and the digits that are left settle one at a time into a PIN.

It is a tribute to the cash machine scene in Terminator 2: Judgment Day (1991). It is a light show: it does not talk to anything or work anything out.

The script is one file with no dependencies, and everything is drawn and synthesized in the browser.

[Watch the demo clip](media/pin-crack-demo.mp4) (silent, 1280 x 720).

## Quick start

Load the script in `<head>`, without `defer` or `async`, so the page never flashes before the intro appears:

```html
<script src="pin-crack.js"></script>
```

Open `index.html` for a demo page.

ESC or a click ends the intro. Scrolling is blocked until it ends, and a `pincrack:done` event fires on `document` when it does. It runs about 13 seconds after the key press.

## Options

Set these as data attributes on the script tag:

```html
<script src="pin-crack.js" data-pin="1234" data-once="session"></script>
```

Or define `window.PIN_CRACK_OPTIONS` before the script loads, using the camelCase name.

| Attribute | Default | Meaning |
|---|---|---|
| `data-pin` | `9003` | The number it arrives at, 3 to 8 digits. |
| `data-ink` | `#232c5a` | Color of the LCD characters. |
| `data-glass` | `#929d88` | Color of the LCD background. |
| `data-start` | `gate` | `gate` waits for the key press the screen asks for, which also lets the browser play the sound. `auto` carries on by itself after a moment and is usually silent. |
| `data-autoplay` | `true` | `false` does nothing on load. Call `PinCrack.play()` yourself. |
| `data-sound` | `true` | Ticking while it works, and a beep at the end. |
| `data-key-sound` | `true` | Any key except ESC pressed during the show switches the sound on, because browsers allow sound only after the visitor interacts. Until then the hint line reads ESC TO SKIP - ANY OTHER KEY FOR SOUND. `false` leaves key presses alone. |
| `data-volume` | `0.5` | 0 to 1. |
| `data-speed` | `1` | Time multiplier for the whole show. |
| `data-once` | (empty) | `session` runs the intro only once per browser session. |

From script, `PinCrack.play(options)` starts it and `PinCrack.stop()` ends it.

## Credits

Inspired by Terminator 2: Judgment Day (1991). Nothing is sampled from the film: no audio, no frames, no screen captures.
