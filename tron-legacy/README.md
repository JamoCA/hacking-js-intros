# digitize.js

![Pale cyan terminal windows on black, with a yellow dialog asking Aperture Clear?](media/digitize-hero.png)

A page intro that plays before your site appears. A dusty workstation shows pale cyan windows on black. Somebody checks who they are logged in as, gets in through a back door, lists the last commands the machine ran, and runs the final one again. A dialog asks "Aperture Clear?", the answer is yes, and the screen goes white.

It is a tribute to the scene under the arcade in Tron: Legacy (2010). The commands are props and do nothing.

The script is one file with no dependencies, and everything is drawn and synthesized in the browser.

[Watch the demo clip](media/digitize-demo.mp4) (silent, 1280 x 720).

## Quick start

Load the script in `<head>`, without `defer` or `async`, so the page never flashes before the intro appears:

```html
<script src="digitize.js"></script>
```

Open `index.html` for a demo page.

ESC or a click ends the intro. Scrolling is blocked until it ends, and a `digitize:done` event fires on `document` when it does. The whole thing runs about 23 seconds.

## Options

Set these as data attributes on the script tag:

```html
<script src="digitize.js" data-user="sam" data-once="session"></script>
```

Or define `window.DIGITIZE_OPTIONS` before the script loads, using the camelCase name.

| Attribute | Default | Meaning |
|---|---|---|
| `data-user` | `flynn` | The answer to `whoami`. |
| `data-color` | `#bdf6ff` | Text and window color. |
| `data-start` | `auto` | `auto` starts at once. Browsers block sound until the visitor interacts, so an auto start is usually silent. `gate` waits on a PRESS ANY KEY line first, which lets the sound be heard. |
| `data-autoplay` | `true` | `false` does nothing on load. Call `Digitize.play()` yourself. |
| `data-sound` | `true` | Key ticks, and the laser charging up. |
| `data-key-sound` | `true` | Any key except ESC pressed during the show switches the sound on, because browsers allow sound only after the visitor interacts. Until then the hint line reads ESC TO SKIP - ANY OTHER KEY FOR SOUND. `false` leaves key presses alone. |
| `data-volume` | `0.5` | 0 to 1. |
| `data-speed` | `1` | Time multiplier for the whole show. |
| `data-once` | (empty) | `session` runs the intro only once per browser session. |

From script, `Digitize.play(options)` starts it and `Digitize.stop()` ends it.

## The flash

The intro ends on one bright flash that fills the screen for about half a second. Visitors whose system asks for reduced motion get a plain fade instead.

## Credits

Inspired by Tron: Legacy (2010). Nothing is sampled from the film: no audio, no frames, no screen captures.
