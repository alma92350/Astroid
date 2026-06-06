# ASTROID — Neon Blaster '95 🚀

A 90's-style **shoot-'em-up** in the classic *Asteroids* mould — pure vector
neon, CRT scanlines, chiptune melodies and that unmistakable 16-bit arcade
*feeling*. Built with plain HTML5 Canvas + Web Audio API. **No build step, no
dependencies** — just open `index.html`.

Now flying through an **infinite, camera-scrolled cosmos** warped by **gravity
wells** — dodge planets, get slingshot by pulsars, and don't fall into a black
hole. Every level has a **mission objective** and an **exit portal**; use the
**radar minimap** to hunt them down.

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

> Watch the **radar** (corner minimap) to find your objective and the exit.

On touch devices an on-screen D-pad + FIRE button appears automatically.

## 🗺️ Infinite worlds & topology

Space is now an **endless wrap-around field** much larger than the screen. The
camera follows your ship and the starfield parallax-scrolls past you — fly in
any direction forever. Higher levels bend that space with **gravity wells**:

| Topology      | Behaviour                                                      |
|---------------|---------------------------------------------------------------|
| 🪐 **Planet** | Pulls you in; a solid surface — crash and you're space dust   |
| 🕳️ **Black hole** | Fierce pull, bends your bullets, instant death at the core |
| ✨ **Pulsar** | *Repels* everything — ride the push, or get flung into a rock |

Wells tug on asteroids and bullets too, so the whole field swirls and curves.

## 🎯 Level objectives + exit portal

Each level is a **mission**. Complete it and the **exit portal** lights up —
fly into it to warp to the next level:

| Objective   | What to do                                            |
|-------------|-------------------------------------------------------|
| **CLEAR**   | Destroy every asteroid                                |
| **COLLECT** | Gather the scattered ion crystals                     |
| **RESCUE**  | Reach the stranded SOS pods                           |
| **SURVIVE** | Stay alive through a timed asteroid onslaught         |
| **DESTROY** | Blow up the enemy reactor (it shoots back!)           |
| **REACH**   | Navigate a gravity hazard straight to the exit        |

## 📡 Radar minimap

A sweeping **radar** in the corner is centred on your ship. It pings nearby
asteroids and marks every point of interest — crystals (cyan), pods (green),
reactor (magenta), gravity wells, and the **exit** (pulsing green). Off-radar
objectives are clamped to the rim as a direction marker, so you can always
**find your objective**.

## 🌌 The 12 Levels

Each level has its own neon palette, **looping chiptune track**, topology and
objective:

| # | Level | Topology | Objective |
|---|-------|----------|-----------|
| 1 | Asteroid Field | — | Clear |
| 2 | Meteor Storm | — | Collect 5 |
| 3 | Ion Belt | — | Clear |
| 4 | Twin Moon | Planet | Collect 6 |
| 5 | Nebula Gate | Planet | Rescue 4 |
| 6 | Plasma Sea | Pulsar | Survive 35s |
| 7 | Quantum Rift | Planet + Pulsar | Collect 7 |
| 8 | Black Hole | Black hole | Reach exit |
| 9 | Star Forge | Planet + Black hole | Destroy reactor |
| 10 | Galactic Core | Black hole + Pulsar | Rescue 6 |
| 11 | Supernova | Double pulsar | Survive 45s |
| 12 | Final Frontier | Black hole + Planet + Pulsar | Destroy reactor |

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
