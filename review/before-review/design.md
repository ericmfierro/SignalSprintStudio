# Signal Sprint — game design

## Player goal

Drive a repair rover across a single overhead arena and lock five signal beacons onto the relay before the 30-second window closes. Reach five beacons to win; if the clock reaches zero first, the run is lost.

## Mechanics and rules

The arena is a 12 × 8 grid of equal cells. The rover occupies exactly one cell at a time and cannot leave the arena.

- **Beacons:** Five beacons wait at five distinct fixed cells. Touching a beacon collects it for +1 and it leaves the field so it cannot score twice.
- **Hazards:** Exactly two hazards patrol fixed, looping routes. Each advances one cell every 500 ms and occupies one cell at a time. Hazard routes are deterministic and do not depend on the rover.
- **Damage:** When the rover enters a cell occupied by a hazard, or a hazard steps onto the rover's cell, the score drops by one, clamped at zero. The most recently collected beacon returns to its original cell so it can be collected again; this keeps a five-beacon win reachable. A hit at zero score never makes the score negative and does not spawn an extra beacon.
- **Damage cooldown:** After any hit lands, the rover is protected for 1.0 second. Hazard contacts during cooldown deal no damage and do not extend or restart the cooldown. When cooldown ends, a new contact can damage again. Cooldown is shown on the rover and in a status line.
- **Win/loss:** Collecting the fifth beacon wins immediately and freezes play. When remaining time reaches zero with fewer than five beacons, the run is lost and play freezes. If a beacon pickup and timeout would resolve in the same frame, timeout is resolved first, so expiry cannot award a win.

### Fixed constants

| Constant | Value |
| --- | --- |
| Arena | 12 columns × 8 rows |
| Round length | 30.0 s |
| Beacons to win | 5 |
| Hazards | 2 |
| Hazard step interval | 500 ms |
| Damage cooldown | 1.0 s |
| Score range | 0–5 |

## Controls

- **Keyboard:** Arrow keys or WASD move the rover one cell per press; holding repeats at a steady cadence. The arena edges block movement with no penalty.
- **Pointer/touch:** Four labeled on-screen direction buttons (Up, Down, Left, Right) perform the same moves and support press-and-hold plus release.
- **Start:** A Start button opens a fresh timed run.
- **Restart:** An always-available Restart button resets the rover, all beacons, hazards, score, time, cooldown, and held inputs, returning to Ready.
- **Focus safety:** Losing window focus clears all held inputs so movement cannot stick.

## Game states

| State | Entry and behavior | Exit |
| --- | --- | --- |
| Ready | Initial or restarted arena: score 0/5, 30.0 s, rover at its start cell, hazards and beacons in initial positions, no timer movement. | Start → Playing |
| Playing | Timer counts down; movement, beacon pickups, hazard damage, and cooldown are active. HUD shows live score, time, and state. | Score reaches 5 → Won; time reaches 0 → Lost; Restart → Ready |
| Won | Show a clear win message, freeze all simulation and inputs. | Restart → Ready |
| Lost | Show a clear timeout message, freeze all simulation and inputs. | Restart → Ready |

Score, remaining time, and current state are always visible in the HUD.

## Visual direction

An original retro-telemetry look drawn entirely with local CSS/SVG/canvas: a dark navy arena with a subtle grid, a luminous cyan rover marked with a direction notch, amber diamond beacons, and coral triangle hazards. Every object has a distinct silhouette and symbol in addition to color. Score and time sit above the arena; the direction pad sits directly below or beside the arena so the playfield stays visible while using it on narrow screens. Cooldown appears as a dashed outline plus a text status. No external fonts, images, sounds, or libraries.

## Accessibility

- Native buttons for Start, Restart, and direction controls with readable labels and a visible focus ring.
- Direction buttons meet a minimum 44 × 44 px touch target and remain reachable without covering the arena.
- Game outcome and cooldown are announced in text, not by color or sound alone.
- High-contrast text and shape-plus-color markers keep objects distinguishable.
- Layout is responsive from narrow phones to desktop widths.

## Edge cases

- A contact during cooldown is ignored; it neither subtracts score nor resets the cooldown.
- A hit at zero score stays at zero and returns no beacon (none is outstanding).
- Re-collecting a returned beacon scores once and removes it again.
- Diagonal key combinations move along both axes without exceeding normal per-cell speed.
- Inputs are ignored while Won or Lost until Restart.
- Restart from any state fully restores the initial field and inputs.

## Acceptance criteria

- [ ] Opening `index.html` beside `game.js` in a modern browser, offline and with no build step or dependencies, loads and plays the game.
- [ ] The HUD shows score (0–5), remaining seconds, and one of Ready / Playing / Won / Lost at all times.
- [ ] Arrow keys, WASD, and all four on-screen direction buttons move the rover, and the rover never leaves the arena.
- [ ] Collecting beacons increments the score by exactly one per beacon and removes that beacon.
- [ ] Hazard contact removes at most one beacon and never drops the score below zero; a second contact within 1.0 s deals no damage, and the cooldown is visibly indicated.
- [ ] Reaching five beacons before time expires wins immediately and freezes play.
- [ ] Reaching zero time with fewer than five beacons loses, and expiry is resolved before any same-frame pickup.
- [ ] Restart resets positions, score, time, cooldown, state, and held inputs to the Ready condition.
- [ ] Direction buttons have visible labels and focus, are at least 44 × 44 px, and the arena and controls fit together on narrow and wide screens.
- [ ] Executable Node.js tests cover victory, timeout, collision with cooldown (including the zero floor), and reset.
