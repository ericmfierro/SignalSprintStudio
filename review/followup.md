# Signal Sprint follow-up review

Decision: APPROVED

The revision fixes the quick-turn defect documented in [the initial review](initial.md). I ran the same independent Node harness against the preserved and revised scripts. It supplied mocked DOM events, a controlled clock and animation frames, and read the rover coordinates from canvas draw calls.

I held Right at 0 ms, pressed Down at 40 ms, and released Down at 80 ms while Right remained held. I ran this sequence with arrow keys and again using two pointer IDs on the on-screen Right and Down buttons, including the click after the Down release. Coordinates are zero-based.

| Build | Input | 139 ms | 140 ms | 279 ms | 280 ms |
| --- | --- | --- | --- | --- | --- |
| Preserved | Keyboard and on-screen | (1, 0) | (2, 0) | (2, 0) | (3, 0) |
| Revised | Keyboard and on-screen | (1, 0) | (1, 1) | (1, 1) | (2, 1) |

The revised build executes the released Down input once at the next eligible tick and resumes Right at the existing 140 ms interval. Releasing Right stopped further movement. With Right held and a pointer Down input queued, window blur, document visibility loss, and restart each cleared both inputs. The rover stayed in place through two repeat ticks and responded to a fresh key press. Restart also restored the starting cell. The queue and its cleanup are in `output/team/game.js:105`, `:129`, and `:149`. The revised suite adds matching regression coverage in `output/team/tests.js:167` and `:189`.

The preserved Node suite passed all five tests and the revised suite passed all eight with the symlink flags documented in [release QA](../output/team/qa.md). The design, HTML, and launch copy matched the snapshot byte for byte, and the launch copy still describes the implemented objective and controls.

Headless Microsoft Edge failed during startup with a GPU process error before producing a DOM dump for the local page. Live browser playback, physical touch, responsive rendering, offline operation, and assistive technology behavior remain unverified.
