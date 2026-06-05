# ASTROID — Neon Blaster '95 🚀

A 90's-style **shoot-'em-up** in the classic *Asteroids* mould — pure vector
neon, CRT scanlines, chiptune melodies and that unmistakable 16-bit arcade
*feeling*. Built with plain HTML5 Canvas + Web Audio API. **No build step, no
dependencies** — just open `index.html`.

## ▶️ Play

Open `index.html` in any modern browser, or serve the folder:

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

> The first key press / tap unlocks the audio (browser autoplay policy).

## 🎮 Controls

| Action       | Keys                        |
|--------------|-----------------------------|
| Thrust       | `↑` / `W`                   |
| Rotate       | `← →` / `A` `D`             |
| Fire         | `SPACE` (hold for rapid)    |
| Hyperspace   | `SHIFT` (teleport — risky!) |
| Pause        | `P`                         |
| Mute         | `M`                         |
| Start / Retry| `ENTER`                     |

On touch devices an on-screen D-pad + FIRE button appears automatically.

## 🌌 The 12 Levels

Each level has its own neon palette **and its own looping chiptune track**:

1. Asteroid Field · 2. Meteor Storm · 3. Ion Belt · 4. Comet Run ·
5. Nebula Gate · 6. Plasma Sea · 7. Quantum Rift · 8. Black Hole ·
9. Star Forge · 10. Galactic Core · 11. Supernova · 12. Final Frontier

Difficulty ramps up: more rocks, faster speeds, and hostile **UFOs** that hunt
you down. Clear all 12 to save the galaxy — then **New Game+** cranks it higher.

## ⚡ Power-ups

| Icon | Power-up   | Effect                          |
|------|------------|---------------------------------|
| `S`  | Spread Shot| Three-way neon cannon           |
| `R`  | Rapid Fire | Faster, twin-bolt firing        |
| `◇`  | Shield     | Absorb hits, smash rocks safely |
| `♥`  | 1-UP       | Extra life                      |

Plus an extra life every **10,000** points. High score is saved locally.

## 🔊 The Sound

Everything is synthesized live in the browser — square/triangle/noise voices
straight out of the 8/16-bit era: laser zaps, chunky explosions, UFO warbles,
power-up jingles, and a unique two-voice melody looping under every level.

## 🗂️ Files

- `index.html` — markup & screens
- `style.css` — neon / CRT styling
- `audio.js` — chiptune synth engine (SFX + 12 melodies)
- `game.js` — game loop, physics, levels, rendering

Made with 💜 and a lot of glow.
