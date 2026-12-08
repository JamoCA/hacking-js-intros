# femtocell.js

![A dark desktop with a terminal window fetching files over sftp](media/femtocell-hero.png)

A page intro that plays before your site appears, in two screens. First a bare root shell on a small embedded box: somebody types, slowly and with one mistake, the commands that bring two wireless interfaces up and start a rogue cell. Then a dark desktop on the other end, where a "Connection Established" notice slides in and a terminal pulls file after file off the target over sftp.

It is a tribute to the femtocell scene in the television series Mr. Robot. The commands are props and do nothing.

The script is one file with no dependencies, and everything is drawn and synthesized in the browser.

[Watch the demo clip](media/femtocell-demo.mp4) (silent, 960 x 540).

## Quick start

Load the script in `<head>`, without `defer` or `async`, so the page never flashes before the intro appears:

```html
<script src="femtocell.js"></script>
```

Open `index.html` for a demo page.

ESC or a click ends the intro. Scrolling is blocked until it ends, and a `femtocell:done` event fires on `document` when it does. The whole thing runs about 32 seconds.

## Options

Set these as data attributes on the script tag:

```html
<script src="femtocell.js" data-host="files.example.com" data-once="session"></script>
```

Or define `window.FEMTOCELL_OPTIONS` before the script loads, using the camelCase name.

| Attribute | Default | Meaning |
|---|---|---|
| `data-host` | `l4713116.e-corp-usa.com` | The machine the files come from. |
| `data-ssid` | `E Corp Guest` | The wireless network named in the notice. |
| `data-files` | `7` | How many files are fetched, 1 to 12. |
| `data-start` | `auto` | `auto` starts at once. Browsers block sound until the visitor interacts, so an auto start is usually silent. `gate` waits on a PRESS ANY KEY line first, which lets the sound be heard. |
| `data-autoplay` | `true` | `false` does nothing on load. Call `Femtocell.play()` yourself. |
| `data-sound` | `true` | Key ticks and a notification chime. |
| `data-key-sound` | `true` | Any key except ESC pressed during the show switches the sound on, because browsers allow sound only after the visitor interacts. Until then the hint line reads ESC TO SKIP - ANY OTHER KEY FOR SOUND. `false` leaves key presses alone. |
| `data-volume` | `0.5` | 0 to 1. |
| `data-speed` | `1` | Time multiplier for the whole show. |
| `data-once` | (empty) | `session` runs the intro only once per browser session. |

From script, `Femtocell.play(options)` starts it and `Femtocell.stop()` ends it.

## Credits

Inspired by Mr. Robot (2015-2019). Nothing is sampled from the show: no audio, no frames, no screen captures.
