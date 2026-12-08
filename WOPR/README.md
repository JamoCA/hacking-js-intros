# wopr.js

![A terminal conversation on the left and a wall of war game screens on the right](media/wopr-hero.png)

A page intro that plays before your site appears. A modem dials in, a mainframe answers in a flat synthetic voice, and the picture cuts to a wall of vector situation boards. It is a tribute to the 1983 movie WarGames, built as one script you drop into a page.

The pictures and sound effects are drawn and synthesized in the browser while it runs. The voices are short, deliberately low quality audio clips that ship in a second file.

[Watch the 34 second scene reel](media/wopr-scenes.mp4) (silent, 1280 x 720).

## Quick start

Put `wopr.js` and `wopr-voice.js` in the same folder and load the script in `<head>`, without `defer` or `async`, so the page never flashes before the black screen appears:

```html
<script src="wopr.js"></script>
```

That is all it needs. Open `index.html` for a demo page with links that jump to each scene.

Any key or click pauses the intro and offers Continue or Exit. ESC exits at any time. Scrolling is blocked until the intro ends, and a `wopr:done` event fires on `document` when it does.

## The scenes

The whole show runs close to four minutes. Use `data-scene` to start partway through.

| Scene | What happens |
|---|---|
| `dial` | The terminal dials a number and the modems shake hands. |
| `logon` | A logon prompt, a list of games, and a back door. |
| `chat` | The computer and the visitor talk, and agree on a game. |
| `sides` | Pick a side and name the first targets. |
| `board` | Six screens. An attack that turns out not to be real, a lockout, a hunt for the launch code while four screens play tic-tac-toe, then war games that rerun faster and faster until nobody wins. |
| `finale` | The computer draws its conclusion and suggests chess. |

## Options

Set these as data attributes on the script tag:

```html
<script src="wopr.js" data-start="auto" data-voice="off" data-once="session"></script>
```

Or define `window.WOPR_OPTIONS` before the script loads, using the camelCase name, for example `{ voice: "off", speed: 2 }`.

| Attribute | Default | Meaning |
|---|---|---|
| `data-start` | `gate` | `gate` waits on a PRESS ANY KEY screen. Browsers block sound until the visitor interacts, so this is what lets the modem and voices be heard. `auto` starts at once and stays silent until the visitor pauses and continues. |
| `data-autoplay` | `true` | `false` does nothing on load. Call `WOPR.play()` yourself. |
| `data-voice` | `clips` | `clips` plays the recorded clips and falls back to `browser` if `wopr-voice.js` cannot be loaded. `browser` uses the browser's built in speech. `off` is silent. |
| `data-voice-src` | (empty) | URL of `wopr-voice.js` if it is not next to `wopr.js`. |
| `data-voice-pitch` | `0.35` | 0 to 2. Browser voice only. |
| `data-voice-rate` | `0.8` | 0.5 to 2. Browser voice only. |
| `data-speak-captions` | `true` | Also speak the human lines. |
| `data-sound` | `true` | Modem, key clicks, blips, and rumble. |
| `data-volume` | `0.6` | 0 to 1. |
| `data-speed` | `1` | Time multiplier for the whole show. |
| `data-scene` | (empty) | Start at `dial`, `logon`, `chat`, `sides`, `board`, or `finale`. |
| `data-color` | `#8fdcff` | Terminal phosphor color. |
| `data-once` | (empty) | `session` runs the intro only once per browser session. |

From script, `WOPR.play(options)` starts it and `WOPR.stop()` ends it.

## Flashing and reduced motion

The end of the board scene strobes: for a few seconds each screen flashes near white two or three times a second. Visitors whose system asks for reduced motion get a slower version without the rapid flashing. If your audience includes people who are sensitive to flashing, consider that before putting this in front of them without a warning.

## Files

| File | Purpose |
|---|---|
| `wopr.js` | The intro. About 73 KB, no dependencies. |
| `wopr-voice.js` | The voice clips as base64 MP3, about 330 KB. Generated, do not edit. |
| `index.html` | Demo page. |
| `media/` | The hero image and scene reel used on this page. |

## How the voices were made

The computer voice is a text to speech take pushed through a fixed pitch vocoder, with its pauses moved around so they land in odd places. The scripts that build the clips, the map outlines, and the lettering are not part of this repository, so `wopr-voice.js` is shipped as built.

## Credits

- Inspired by WarGames (1983). Nothing is sampled from the film: no audio, no frames, no screen captures.
- Map outlines come from Natural Earth, which is public domain.
- The vector lettering is the stroke font of the HP 1345A digital display, read from its character ROMs. Poul-Henning Kamp worked out the ROM layout.
- Voice takes were generated with a text to speech model and processed locally.
