# Signal Sprint design

## Player goal

Restore the signal by driving a rover over five beacons before the 30-second clock expires.

## Rules

- The rover moves one cell at a time on a 12 × 8 field. The field edges stop movement.
- Each beacon adds one point and disappears from the field. Two hazards patrol fixed loops and advance one cell every 450 ms.
- Contact costs one beacon when the rover has any. The most recently collected beacon returns to its original cell, where it can be collected again. Score bottoms out at zero.
- After any hit, the rover has a 1.2-second shield against another hit. A dashed rover outline and a status message show when the shield is active.
- Collecting the fifth beacon ends the round immediately. At 30 seconds, a round still in progress ends in a loss.

## Controls and states

| State | Player actions and feedback |
| --- | --- |
| Ready | Inspect the field and controls. The HUD shows 0 / 5 and 30 s. Select Start to begin. |
| Playing | Tap arrows or WASD, or use the four direction buttons. Hold a key or a pointer on a button to keep moving. The HUD shows score, seconds left, and round status. |
| Won | The field freezes at 5 / 5 and the HUD shows the win message. |
| Lost | The field freezes at 0 s and the HUD shows the loss message. |

Restart returns any state to Ready and resets the rover, beacons, hazard positions, elapsed time, and shield. Start begins a fresh timed round. Read field positions reports a snapshot of the rover, remaining beacons, and hazards using one-based columns and rows.

## Visual direction

A dark blue-green grid frames a cyan square rover marked R, lime circular beacons marked +, and coral triangular hazards marked !. Shape and symbols supplement color. Keep score and time above the field. Move the control panel below the field on narrow screens.

## Acceptance criteria

- Opening index.html beside game.js loads the game directly from disk with no network, build step, or dependency installation.
- Arrow keys, WASD, and the direction buttons can each move the rover. The buttons have readable labels and visible keyboard focus.
- The player can win by collecting five beacons and loses at 30 seconds if the score is lower.
- A hit removes at most one beacon, leaves zero unchanged, and blocks another penalty during the 1.2-second shield. The dropped beacon can be collected again.
- Restart restores the initial field, score, time, and state. The HUD displays score, time, and state throughout the round.
