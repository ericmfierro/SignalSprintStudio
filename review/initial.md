# Signal Sprint initial QA

Decision: CHANGES REQUESTED

## Medium severity — Quick turns can be dropped

The design promises movement on each key press. During a held direction, a second direction pressed and released between repeat ticks can disappear before the rover moves. In `output/team/game.js:128`, movement waits for the shared 140 ms repeat deadline. The press handler at line 137 only makes movement immediately eligible when the held set is empty. Keyup at line 236 removes the second direction before the next repeat can consume it.

I reproduced this in Node using the actual browser-side handlers with a mocked DOM, animation frame, and clock. Coordinates are zero-based. Start a run and hold Right at 0 ms, which moves the rover to (1, 0). Press Down at 40 ms and release it at 80 ms without releasing Right. Run the next repeat frame at 140 ms. The rover moves to (2, 0), so the Down press never changes its row. As a control, releasing Right and then pressing Down moves the rover to (2, 1).

Honor a new directional press even if it is released before the next repeat tick. Apply it immediately or queue one move for the next eligible tick while preserving the intended held-input cadence and clearing any pending move on restart or focus loss. Add a regression check that reproduces the sequence above and verifies a downward move. Exercise a short on-screen direction tap during a held direction too, since both controls call the same press handler.

## Checks and coverage

- `node output/team/tests.js` could not resolve the entry point because the sandbox denied an ancestor-directory lookup with `EPERM`. Running the same suite with `node --preserve-symlinks --preserve-symlinks-main output/team/tests.js` passed all five tests. It covered victory and freeze, timeout before pickup, collision and cooldown with a zero score floor and beacon recollection, restart, and arena boundaries.
- I reviewed the design, HTML, implementation, tests, and launch package against the brief. The launch copy matches the five-beacon objective, 30-second timer, two hazards, and advertised controls. The page loads game logic through a local script and specifies labeled controls, a visible focus style, 44 px minimum button dimensions, and a live status message.
- I attempted two headless Microsoft Edge launches against the local HTML file. Both ended with a GPU process failure before producing a DOM dump. Browser playback, real keyboard and touch interactions, responsive layout, offline loading, and assistive technology behavior remain unverified.
