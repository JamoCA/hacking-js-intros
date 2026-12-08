# fire-sale.js

![A dark teal control board: a map of green and red sectors beside three stage lists with Delivered and Deactivated labels](media/fire-sale-hero.png)

A page intro that plays before your site appears. A dark teal control board. A remote connection is accepted, and three stages run one after another: transportation, then finance and telecom, then utilities. In each one the payloads are delivered system by system and then every system is deactivated. On the map beside the list the grid sectors turn from green to red, and in the last stage they go dark one by one, until the board itself loses power.

It is a tribute to the three-stage fire sale in Live Free or Die Hard (2007). The map is made up and is not a real place, and the board does not use any agency's name or seal.

The script is one file with no dependencies, and everything is drawn and synthesized in the browser.

[Watch the demo clip](media/fire-sale-demo.mp4) (silent, 960 x 540).

## Quick start

Load the script in `<head>`, without `defer` or `async`, so the page never flashes before the intro appears:

```html
<script src="fire-sale.js"></script>
```

Open `index.html` for a demo page.

ESC or a click ends the intro. Scrolling is blocked until it ends, and a `firesale:done` event fires on `document` when it does. The whole thing runs about 26 seconds.

## Options

Set these as data attributes on the script tag:

```html
<script src="fire-sale.js" data-region="NORTH SECTOR" data-once="session"></script>
```

Or define `window.FIRE_SALE_OPTIONS` before the script loads, using the camelCase name.

| Attribute | Default | Meaning |
|---|---|---|
| `data-title` | `FIRE SALE` | The name at the top of the board. |
| `data-region` | `EASTERN SEABOARD` | The label on the map. |
| `data-message` | `EVERYTHING MUST GO` | The line typed on the dark screen at the end. Empty for none. |
| `data-start` | `auto` | `auto` starts at once. Browsers block sound until the visitor interacts, so an auto start is usually silent. `gate` waits on a PRESS ANY KEY line first, which lets the sound be heard. |
| `data-autoplay` | `true` | `false` does nothing on load. Call `FireSale.play()` yourself. |
| `data-sound` | `true` | Data ticks, a thud for each system that goes down, and the power failing. |
| `data-key-sound` | `true` | Any key except ESC pressed during the show switches the sound on, because browsers allow sound only after the visitor interacts. Until then the hint line reads ESC TO SKIP - ANY OTHER KEY FOR SOUND. `false` leaves key presses alone. |
| `data-volume` | `0.5` | 0 to 1. |
| `data-speed` | `1` | Time multiplier for the whole show. |
| `data-once` | (empty) | `session` runs the intro only once per browser session. |

From script, `FireSale.play(options)` starts it and `FireSale.stop()` ends it.

## The map

The map is a grid of points pushed out of line, with the cells round the edge left out, so it is different every time and is not a real coastline. A third of the sectors turn red in each stage, and in the last one they all go dark from west to east.

## Credits

Inspired by Live Free or Die Hard (2007). Nothing is sampled from the film: no audio, no frames, no screen captures.
