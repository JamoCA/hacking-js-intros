# breach.js

![A red street map of London with the Thames running through it, under an alert box reading SYSTEM SECURITY BREACH](media/breach-hero.png)

A page intro that plays before your site appears. It runs in five short scenes:

1. A laptop screen fills with disassembly and hex.
2. A tangled mesh of white lines turns inside a globe of dots, with code down one side and hex down the other.
3. The view pushes in on one node, where a string of hex resolves, letter by letter, into a key word.
4. The mesh turns red and unfolds into a top-down street map of London.
5. An alert box announces a security breach.

It is a tribute to the decryption scene in Skyfall (2012).

The script is one file with no dependencies. The map is stored inside it, and everything else is drawn and synthesized in the browser.

[Watch the demo clip](media/breach-demo.mp4) (silent, 960 x 540).

## Quick start

Load the script in `<head>`, without `defer` or `async`, so the page never flashes before the intro appears:

```html
<script src="breach.js"></script>
```

Open `index.html` for a demo page.

ESC or a click ends the intro. Scrolling is blocked until it ends, and a `breach:done` event fires on `document` when it does. The whole thing runs about 32 seconds.

## Options

Set these as data attributes on the script tag:

```html
<script src="breach.js" data-key="OPEN SESAME" data-once="session"></script>
```

Or define `window.BREACH_OPTIONS` before the script loads, using the camelCase name.

| Attribute | Default | Meaning |
|---|---|---|
| `data-key` | `GRANBOROUGH` | The word the hex resolves into. 16 characters at most. |
| `data-alert` | `SYSTEM SECURITY BREACH` | The alert headline. |
| `data-org` | `Q BRANCH` | The name in the small print of the alert. |
| `data-scene` | (empty) | Start at a scene: `code`, `mesh`, `key`, `morph`, or `alert`. |
| `data-start` | `auto` | `auto` starts at once. Browsers block sound until the visitor interacts, so an auto start is usually silent. `gate` waits on a PRESS ANY KEY line first, which lets the sound be heard. |
| `data-autoplay` | `true` | `false` does nothing on load. Call `Breach.play()` yourself. |
| `data-sound` | `true` | Data ticks, a rising sweep as the map forms, and a two-tone alarm. |
| `data-key-sound` | `true` | Any key except ESC pressed during the show switches the sound on, because browsers allow sound only after the visitor interacts. Until then the hint line reads ESC TO SKIP - ANY OTHER KEY FOR SOUND. `false` leaves key presses alone. |
| `data-volume` | `0.5` | 0 to 1. |
| `data-speed` | `1` | Time multiplier for the whole show. |
| `data-once` | (empty) | `session` runs the intro only once per browser session. |

From script, `Breach.play(options)` starts it and `Breach.stop()` ends it.

## How the mesh becomes the map

Every point of the map is also a point of the mesh. In the mesh, each road is crumpled into a random spot inside a ball, and extra struts tie the roads into a web. The morph moves each point home, starting from the middle of the map, and fades the struts out.

## Reduced motion

Visitors whose system asks for reduced motion skip the turning mesh and the unfolding, and see only the map with the alert, about 6 seconds.

## Rebuilding the map

The map is about 570 simplified road lines plus the Thames, roughly 19 KB inside the script. `tools/gen-map.py` builds it (Python 3 with Pillow for the preview):

```
python tools/gen-map.py fetch      # download data/london-osm.json (about 35 MB) from the Overpass API
python tools/gen-map.py process    # simplify it and write it into breach.js
python tools/gen-map.py preview    # also draw data/preview.png
```

The download is not kept in the project. Change `BOX` in the script to map a different city, and the query in `data/query.overpassql` shows what is requested.

## Credits

Inspired by Skyfall (2012). Nothing is sampled from the film: no audio, no frames, no screen captures.

Map data (c) OpenStreetMap contributors, available under the Open Database License (https://www.openstreetmap.org/copyright).
