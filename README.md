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

It needs a browser with WebGL 2.

## Files

| File | What it holds |
|---|---|
| `index.html` | Page, menus and styles |
| `track.js` | Song timing, the levels and where everyone stands |
| `world.js` | 3D places, characters, light, weather and the film look |
| `game.js` | Controls, rules, sound and screens |
| `assets/` | Song, characters, textures and level pictures |
| `lib/` | [three.js](https://threejs.org) r170 (MIT licence) |

Every level is timed to the song at 112 BPM. To change one, edit its `rows` in `track.js`: each row is a beat, a kind of obstacle and a position.
