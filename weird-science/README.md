# crypto-smasher.js

![A lavender decoder panel titled CRYPTO-SMASHER V3.10 with a black cube covered in red marks at its center](media/crypto-smasher-hero.png)

A page intro that plays before your site appears, in mid-1980s vector graphics. A decoder panel comes up around a turning black cube covered in red marks. The view dives down a blue hexagonal tunnel and is thrown back by ACCESS DENIED in orange capitals. The second run goes deeper, through red and lavender walls and a door of gold diamonds, to a skull and crossbones behind three bars. The bars lift, the tunnel turns to white wireframe, and it opens onto a red grid running to the horizon.

It is a tribute to the mainframe break-in in Weird Science (1985).

The script is one file with no dependencies, and everything is drawn and synthesized in the browser.

[Watch the demo clip](media/crypto-smasher-demo.mp4) (silent, 960 x 540).

## Quick start

Load the script in `<head>`, without `defer` or `async`, so the page never flashes before the intro appears:

```html
<script src="crypto-smasher.js"></script>
```

Open `index.html` for a demo page.

ESC or a click ends the intro. Scrolling is blocked until it ends, and a `cryptosmasher:done` event fires on `document` when it does. The whole thing runs about 28 seconds.

## Options

Set these as data attributes on the script tag:

```html
<script src="crypto-smasher.js" data-message="WELCOME" data-once="session"></script>
```

Or define `window.CRYPTO_SMASHER_OPTIONS` before the script loads, using the camelCase name.

| Attribute | Default | Meaning |
|---|---|---|
| `data-title` | `CRYPTO-SMASHER V3.10` | The name on the decoder panel. |
| `data-denied` | `ACCESS DENIED` | The words that stop the first run. The first word goes on the top row and the rest below it. |
| `data-message` | `ACCESS GRANTED` | The words that rise over the grid at the end. |
| `data-start` | `auto` | `auto` starts at once. Browsers block sound until the visitor interacts, so an auto start is usually silent. `gate` waits on a PRESS ANY KEY line first, which lets the sound be heard. |
| `data-autoplay` | `true` | `false` does nothing on load. Call `CryptoSmasher.play()` yourself. |
| `data-sound` | `true` | Blips, a rising drone in the tunnels, a buzzer, and a chord at the end. |
| `data-key-sound` | `true` | Any key except ESC pressed during the show switches the sound on, because browsers allow sound only after the visitor interacts. Until then the hint line reads ESC TO SKIP - ANY OTHER KEY FOR SOUND. `false` leaves key presses alone. |
| `data-volume` | `0.5` | 0 to 1. |
| `data-speed` | `1` | Time multiplier for the whole show. |
| `data-once` | (empty) | `session` runs the intro only once per browser session. |

From script, `CryptoSmasher.play(options)` starts it and `CryptoSmasher.stop()` ends it.

## Motion

The tunnels are rings of one shape, each 1.6 times the size of the one inside it, all growing at once. They fill the screen and move quickly, so visitors whose system asks for reduced motion get them at a quarter of the speed. Nothing strobes.

## Credits

Inspired by Weird Science (1985). Nothing is sampled from the film: no audio, no frames, no screen captures.
