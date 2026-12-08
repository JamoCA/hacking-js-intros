# Hacking scene intros

Twenty page intros based on hacking scenes from movies and television. Each one is a single JavaScript file that covers the page, plays the scene, and then gets out of the way.

**[See them running in the live gallery](https://jamoca.github.io/hacking-js-intros/).**

![A terminal conversation on the left and a wall of war game screens on the right](WOPR/media/wopr-hero.png)

Nothing here is taken from the films. There is no footage, no sampled audio, and no screen captures. The pictures are drawn in the browser and the sound is synthesized there with Web Audio. Four intros ship generated assets (voice clips, a cartoon, two picture sheets), and their READMEs say how those were made.

## Try one

The [live gallery](https://jamoca.github.io/hacking-js-intros/) has a link to each demo page. To run them locally, clone the repository and open `index.html` in a browser. Every folder also has its own `index.html`, a `README.md` with the full option list, and a `media/` folder holding a still and a short clip.

To use an intro on your own page, copy its script (and any asset files its README lists) and load it in `<head>`:

```html
<script src="wake-up.js" data-once="session"></script>
```

Leave off `defer` and `async`. The script has to run before the browser paints, or visitors see the page flash before the intro covers it.

## The intros

| | Script | What the visitor sees |
|---|---|---|
| <a href="WOPR/"><img src="WOPR/media/wopr-hero.png" width="220" alt=""></a> | [`wopr.js`](WOPR/)<br>WarGames (1983) | A modem dials in, a mainframe answers in a synthetic voice, and the picture cuts to a wall of vector war boards. Sound and voice, about 4 minutes. [Live demo](https://jamoca.github.io/hacking-js-intros/WOPR/) - [Clip](https://jamoca.github.io/hacking-js-intros/WOPR/media/wopr-scenes.mp4) |
| <a href="no-more-secrets/"><img src="no-more-secrets/media/sneakers-reveal-hero.png" width="220" alt=""></a> | [`sneakers-reveal.js`](no-more-secrets/)<br>Sneakers (1992) | The screen fills with random characters, which drop out at random until the page is showing. Silent, about 5 seconds. [Live demo](https://jamoca.github.io/hacking-js-intros/no-more-secrets/) - [Clip](https://jamoca.github.io/hacking-js-intros/no-more-secrets/media/sneakers-reveal-demo.mp4) |
| <a href="matrix/"><img src="matrix/media/wake-up-hero.png" width="220" alt=""></a> | [`wake-up.js`](matrix/)<br>The Matrix (1999) | Green text types itself onto a black screen, one line at a time, and then somebody knocks. Sound, about 22 seconds. [Live demo](https://jamoca.github.io/hacking-js-intros/matrix/) - [Clip](https://jamoca.github.io/hacking-js-intros/matrix/media/wake-up-demo.mp4) |
| <a href="matrix-reloaded/"><img src="matrix-reloaded/media/reloaded-hero.png" width="220" alt=""></a> | [`reloaded.js`](matrix-reloaded/)<br>The Matrix Reloaded (2003) | A mint-green terminal scans a host, resets its root password, and switches off a power grid node by node. Sound, about 25 seconds. [Live demo](https://jamoca.github.io/hacking-js-intros/matrix-reloaded/) - [Clip](https://jamoca.github.io/hacking-js-intros/matrix-reloaded/media/reloaded-demo.mp4) |
| <a href="jurassic-park/"><img src="jurassic-park/media/magic-word-hero.png" width="220" alt=""></a> | [`magic-word.js`](jurassic-park/)<br>Jurassic Park (1993) | A security console refuses three commands, and a cartoon programmer scolds you until you type please. Sound and voice, about 30 seconds. [Live demo](https://jamoca.github.io/hacking-js-intros/jurassic-park/) - [Clip](https://jamoca.github.io/hacking-js-intros/jurassic-park/media/magic-word-demo.mp4) |
| <a href="terminator-2/"><img src="terminator-2/media/pin-crack-hero.png" width="220" alt=""></a> | [`pin-crack.js`](terminator-2/)<br>Terminator 2: Judgment Day (1991) | A palmtop LCD fills with churning digits that narrow down, column by column, to a PIN. Sound, about 13 seconds. [Live demo](https://jamoca.github.io/hacking-js-intros/terminator-2/) - [Clip](https://jamoca.github.io/hacking-js-intros/terminator-2/media/pin-crack-demo.mp4) |
| <a href="tron-legacy/"><img src="tron-legacy/media/digitize-hero.png" width="220" alt=""></a> | [`digitize.js`](tron-legacy/)<br>Tron: Legacy (2010) | A back door login, a command history, one last command run again, and the screen goes white. Sound, about 23 seconds. [Live demo](https://jamoca.github.io/hacking-js-intros/tron-legacy/) - [Clip](https://jamoca.github.io/hacking-js-intros/tron-legacy/media/digitize-demo.mp4) |
| <a href="skyfall/"><img src="skyfall/media/breach-hero.png" width="220" alt=""></a> | [`breach.js`](skyfall/)<br>Skyfall (2012) | A tangled mesh turns inside a globe of dots, a hex string resolves into a key word, and the mesh unfolds into a red map of London under a breach alert. Sound, about 32 seconds. [Live demo](https://jamoca.github.io/hacking-js-intros/skyfall/) - [Clip](https://jamoca.github.io/hacking-js-intros/skyfall/media/breach-demo.mp4) |
| <a href="the-net/"><img src="the-net/media/gatekeeper-hero.png" width="220" alt=""></a> | [`gatekeeper.js`](the-net/)<br>The Net (1995) | A 1990s web page, a tiny pi symbol in the corner, and a back door that opens under a flashing UNAUTHORIZED ACCESS banner. Sound, about 20 seconds. [Live demo](https://jamoca.github.io/hacking-js-intros/the-net/) - [Clip](https://jamoca.github.io/hacking-js-intros/the-net/media/gatekeeper-demo.mp4) |
| <a href="hackers/"><img src="hackers/media/gibson-hero.png" width="220" alt=""></a> | [`gibson.js`](hackers/)<br>Hackers (1995) | A flight between glass data towers over glowing circuit traces, ending at a file list where one file is copied. Sound, about 22 seconds. [Live demo](https://jamoca.github.io/hacking-js-intros/hackers/) - [Clip](https://jamoca.github.io/hacking-js-intros/hackers/media/gibson-demo.mp4) |
| <a href="swordfish/"><img src="swordfish/media/sixty-seconds-hero.png" width="220" alt=""></a> | [`sixty-seconds.js`](swordfish/)<br>Swordfish (2001) | Glowing blue type, a clock counting down from sixty, refused passwords, and ACCESS GRANTED with seconds to spare. Sound, about 17 seconds. [Live demo](https://jamoca.github.io/hacking-js-intros/swordfish/) - [Clip](https://jamoca.github.io/hacking-js-intros/swordfish/media/sixty-seconds-demo.mp4) |
| <a href="italian-job/"><img src="italian-job/media/gridlock-hero.png" width="220" alt=""></a> | [`gridlock.js`](italian-job/)<br>The Italian Job (2003) | An amber street map where one route goes green for one truck, every other light goes red, and the monitors get the last word. Sound, about 22 seconds. [Live demo](https://jamoca.github.io/hacking-js-intros/italian-job/) - [Clip](https://jamoca.github.io/hacking-js-intros/italian-job/media/gridlock-demo.mp4) |
| <a href="chuck/"><img src="chuck/media/intersect-hero.png" width="220" alt=""></a> | [`intersect.js`](chuck/)<br>Chuck (2007-2012) | A message, a text adventure that wants one answer, and a wall of pictures uploading faster and faster until the screen goes white. Sound, about 21 seconds. [Live demo](https://jamoca.github.io/hacking-js-intros/chuck/) - [Clip](https://jamoca.github.io/hacking-js-intros/chuck/media/intersect-demo.mp4) |
| <a href="social-network/"><img src="social-network/media/scrape-hero.png" width="220" alt=""></a> | [`scrape.js`](social-network/)<br>The Social Network (2010) | A blog post typed through the night beside a terminal filling a folder with pictures, until the hits take the network down. Sound, about 33 seconds. [Live demo](https://jamoca.github.io/hacking-js-intros/social-network/) - [Clip](https://jamoca.github.io/hacking-js-intros/social-network/media/scrape-demo.mp4) |
| <a href="mr-robot/"><img src="mr-robot/media/femtocell-hero.png" width="220" alt=""></a> | [`femtocell.js`](mr-robot/)<br>Mr. Robot (2015-2019) | Three commands typed into a root shell with one mistake, then a dark desktop pulling files over sftp. Sound, about 32 seconds. [Live demo](https://jamoca.github.io/hacking-js-intros/mr-robot/) - [Clip](https://jamoca.github.io/hacking-js-intros/mr-robot/media/femtocell-demo.mp4) |
| <a href="weird-science/"><img src="weird-science/media/crypto-smasher-hero.png" width="220" alt=""></a> | [`crypto-smasher.js`](weird-science/)<br>Weird Science (1985) | A 1980s decoder panel, a dive down vector tunnels, ACCESS DENIED, a skull behind bars, and out onto a red grid. Sound, about 28 seconds. [Live demo](https://jamoca.github.io/hacking-js-intros/weird-science/) - [Clip](https://jamoca.github.io/hacking-js-intros/weird-science/media/crypto-smasher-demo.mp4) |
| <a href="independence-day/"><img src="independence-day/media/jolly-roger-hero.png" width="220" alt=""></a> | [`jolly-roger.js`](independence-day/)<br>Independence Day (1996) | A 1990s laptop loads and uploads a file, then a skull and crossbones in an eight-sided frame laughs. Sound, about 21 seconds. [Live demo](https://jamoca.github.io/hacking-js-intros/independence-day/) - [Clip](https://jamoca.github.io/hacking-js-intros/independence-day/media/jolly-roger-demo.mp4) |
| <a href="ncis/"><img src="ncis/media/unplugged-hero.png" width="220" alt=""></a> | [`unplugged.js`](ncis/)<br>NCIS (2003-present) | Warning boxes bury a lab workstation while two people type on one keyboard, until somebody pulls the plug. Sound, about 21 seconds. [Live demo](https://jamoca.github.io/hacking-js-intros/ncis/) - [Clip](https://jamoca.github.io/hacking-js-intros/ncis/media/unplugged-demo.mp4) |
| <a href="live-free-or-die-hard/"><img src="live-free-or-die-hard/media/fire-sale-hero.png" width="220" alt=""></a> | [`fire-sale.js`](live-free-or-die-hard/)<br>Live Free or Die Hard (2007) | A control board runs three stages while its map turns from green to red and then goes dark. Sound, about 26 seconds. [Live demo](https://jamoca.github.io/hacking-js-intros/live-free-or-die-hard/) - [Clip](https://jamoca.github.io/hacking-js-intros/live-free-or-die-hard/media/fire-sale-demo.mp4) |
| <a href="fake-hacking/"><img src="fake-hacking/media/hackwall-hero.png" width="220" alt=""></a> | [`hackwall.js`](fake-hacking/)<br>Not from a film | A wall of tiled terminal panes scrolling logs, hex dumps, and meters, which switch off one at a time. Silent, about 10 seconds. [Live demo](https://jamoca.github.io/hacking-js-intros/fake-hacking/) - [Clip](https://jamoca.github.io/hacking-js-intros/fake-hacking/media/hackwall-demo.mp4) |

## What they have in common

`sneakers-reveal.js` and `wopr.js` were written first and differ in places, so check their READMEs. The rest share these:

| Attribute | Default | Meaning |
|---|---|---|
| `data-start` | `auto` in most | `auto` starts at once. `gate` waits on a PRESS ANY KEY line first. |
| `data-autoplay` | `true` | `false` does nothing on load, so you can call `play()` yourself. |
| `data-sound` | `true` | `false` turns the sound off. |
| `data-key-sound` | `true` | Any key except ESC switches the sound on during the show. |
| `data-volume` | `0.5` | 0 to 1. |
| `data-speed` | `1` | Time multiplier for the whole show. |
| `data-once` | (empty) | `session` runs the intro once per browser session. |

Each attribute can also be set in an options object defined before the script loads, such as `window.WAKE_UP_OPTIONS = { speed: 2 }`. Each script exposes a global with `play(options)` and `stop()`, and fires a `done` event on `document` when it ends. The names are in each README.

ESC or a click skips any intro. Scrolling is blocked while one is running.

### Sound

Browsers do not let a page make sound until the visitor has clicked or pressed a key. An intro that starts by itself is therefore silent at first. In most of them, while it is silent the hint line reads ESC TO SKIP - ANY OTHER KEY FOR SOUND, and a key press turns the sound on from that point. Use `data-start="gate"` if the sound matters from the first frame.

### Flashing and reduced motion

Several intros flash, cut to a white screen, or change quickly, among them `wopr.js`, `intersect.js`, `digitize.js`, and `unplugged.js`. Each README says what its intro does when the visitor's system asks for reduced motion. Read that before putting one in front of an audience that may include people sensitive to flashing.

## What is not in the repository

The film clips used for reference while building these are copyrighted and are not included. Neither are the scripts that build the WarGames voice clips, map outlines, and lettering. The generators for the other shipped assets are in each intro's `tools/` folder. The ones that call a paid image or speech service read an API key from an environment variable, and the processing steps run locally.

`hacking-scene-intros.md` lists the scenes that were considered, including the ones not built.

## Credits

- These are fan tributes. The films and shows are the property of their owners, and this project is not affiliated with or endorsed by any of them.
- `sneakers-reveal.js` was inspired by Brian Barto's terminal tool [no-more-secrets](https://github.com/bartobri/no-more-secrets) and contains no code from it. It also has [its own repository](https://github.com/JamoCA/sneakers-reveal-js).
- The London map in `breach.js` is built from OpenStreetMap data, (c) OpenStreetMap contributors, under the [Open Database License](https://www.openstreetmap.org/copyright).
- The map outlines in `wopr.js` come from Natural Earth, which is public domain. Its lettering is the stroke font of the HP 1345A digital display, with the ROM layout worked out by Poul-Henning Kamp.
- The portraits in `faces.jpg` and the pictures in `archive.jpg` were generated by an image model. The people are not real.

## License

[MIT](LICENSE). The OpenStreetMap data inside `breach.js` stays under the Open Database License.
