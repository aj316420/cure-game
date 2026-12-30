# Cure

A cinematic one-finger music game built around the song "Cure". A couple walks through a world that has turned its back on them, and the only light they have is each other.

![The full song](assets/level11.webp)

## How to play

- **Hold** to keep them hand in hand. Their light grows and the lamps ahead come on.
- **Slide** to steer them through the gaps.
- **Let go** when people are in the way, and they pass on either side.
- If a stranger brushes one of them, that person turns cold. Holding hands heals them.

On a keyboard, hold Space and steer with the arrow keys. Escape or P pauses.

## Levels

| # | Level | Challenge |
|---|---|---|
| 1 | The party | Hold, slide and let go |
| 2 | The long table | Stay apart until the table ends |
| 3 | The way out | People step in to close the gaps |
| 4 | Wet street | People cross the road |
| 5 | Rain | Their light fades faster when they are apart |
| 6 | Blackout | No lamps, only their own light |
| 7 | The bridge | Wind pushes them sideways |
| 8 | Nobody else | A fast run through the lights |
| 9 | The whole city | Everything at once |
| 10 | A table for two | Out of the dark, to sunrise |

**The full song** plays all 3:53 through every place in one go. Finding half the lights in a level opens the next one.

## Run it

There is no build step. The game loads its files over HTTP, so serve the folder instead of opening `index.html` directly:

```
npx serve .
```

or

```
python3 -m http.server 8000
```

Use a browser with WebGL 2, JavaScript modules and WebP enabled. Sound starts after a user gesture. If audio takes too long to load, play starts silently and the music joins at the current position when ready.

To update an existing installation, publish the contents of this folder together in the current game directory. Include `controls.js` and keep the `assets/` and `lib/` directories beside `index.html`. Refresh any cached copy of the HTML on the host. The saved progress key is unchanged.

## Controls and performance update

- Results buttons are removed from hit testing during play. Button handlers also check the current screen.
- One active pointer controls each drag. The game handles cancelled input, lost capture, additional touches, keyboard overlap and a touch/mouse fallback.
- Switching apps or losing graphics during play pauses the level. Continue resumes at the same song position after restoration. A full browser reload still returns to the title screen.
- Retries reuse the current scenery. Indexed buffers preserve the original scenery triangles. The game draws nearby crowds and avoids continuous 3D rendering behind still screens.
- Touch and lower-memory devices use fewer effects passes, a lower pixel budget and no multisampling. Desktop quality remains higher where supported. Fine detail can look softer on the lighter setting.

## Checks

Run these from the game directory using Node 24 or later. No packages are required.

```sh
node tests/game.mjs
node tests/game.mjs --desktop
node tests/game.mjs --legacy --ldr
```

These simulations use the game logic, input handlers and Three.js scene construction with stand-ins for browser events, audio and GPU calls. They check repeated holds, other fingers, cancellations, pause and resume, replay guards, a slow frame, all ten levels and the full song. They do not measure browser frame rate or verify physical touch hardware.

For a phone check, use Safari and Chrome on the affected iPhone and a Chrome Android device. On Level 3, hold near the bottom, drag left and right, let go for a centre obstacle, and hold again in the same area. Repeat across the lower edge after completing a level. Confirm that play resumes without reopening results or restarting. Switch apps, return and choose Continue. Check landscape menus, sound and an intentional replay.

## Files

| File | What it holds |
|---|---|
| `index.html` | Page, menus and styles |
| `track.js` | Song timing, the levels and where everyone stands |
| `world.js` | 3D places, characters, light, weather and the film look |
| `game.js` | Game state, rules, keyboard, sound and screens |
| `controls.js` | Pointer, touch and mouse input |
| `assets/` | Song, characters, textures and level pictures |
| `lib/` | [three.js](https://threejs.org) r170 (MIT licence) |

Every level is timed to the song at 112 BPM. To change one, edit its `rows` in `track.js`: each row is a beat, a kind of obstacle and a position.
