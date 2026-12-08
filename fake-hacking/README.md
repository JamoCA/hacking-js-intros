# hackwall.js

![A black screen tiled with green terminal panes full of logs, hex dumps, and meters](media/hackwall-hero.png)

A page intro that plays before your site appears. The screen splits into a wall of tiled terminal panes, and every pane scrolls something busy: system logs, package installs, hex dumps, kernel messages, source code, directory trees, and load meters. After a few seconds the panes switch off one at a time and the page shows through the gaps.

It is the "pretend to be a hacker" terminal wall. The script is one file with no dependencies. All of the text is made up as it runs, the layout is different on every visit, and it makes no sound.

[Watch the demo clip](media/hackwall-demo.mp4) (silent, 1280 x 720).

## Quick start

Load the script in `<head>`, without `defer` or `async`, so the page never flashes before the black screen appears:

```html
<script src="hackwall.js"></script>
```

Open `index.html` for a demo page.

## Controls

- Typing makes every pane jump forward, so mashing the keyboard looks like work.
- A click or tap skips to the ending.
- ESC ends it at once.

Scrolling is blocked until the intro ends, and a `hackwall:done` event fires on `document` when it does.

## Options

Set these as data attributes on the script tag:

```html
<script src="hackwall.js" data-duration-ms="5000" data-once="session"></script>
```

Or define `window.HACKWALL_OPTIONS` before the script loads, using the camelCase name, for example `{ durationMs: 5000 }`.

| Attribute | Default | Meaning |
|---|---|---|
| `data-duration-ms` | `8000` | How long the wall runs before it starts to switch off. `0` runs until the visitor clicks or presses ESC. |
| `data-reveal-ms` | `1600` | How long the panes take to switch off. |
| `data-autoplay` | `true` | `false` does nothing on load. Call `HackWall.play()` yourself. |
| `data-font-size` | `12` | Text size in CSS pixels. |
| `data-density` | `1` | More than 1 makes more, smaller panes. Less than 1 makes fewer, larger ones. |
| `data-speed` | `1` | How fast the panes scroll. |
| `data-color` | `#3dff7a` | Main text color. |
| `data-accent` | `#49e6d0` | Second color, used for bars and highlights. |
| `data-host` | `raspberrypi` | Host name shown in the logs. |
| `data-once` | (empty) | `session` runs the intro only once per browser session. |

From script, `HackWall.play(options)` starts it and `HackWall.stop()` ends it.

## Reduced motion

Visitors whose system asks for reduced motion do not get the intro at all. `HackWall.play()` returns `false` for them, and the `hackwall:done` event does not fire.
