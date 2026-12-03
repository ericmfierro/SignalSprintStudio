# Signal Sprint release QA

Decision: APPROVED

The quick-turn fix passed independent before-and-after checks, and the revised Node suite passed all eight tests.

## Automated checks

| Command | Actual result |
| --- | --- |
| `node output/team/tests.js` | The sandbox denied an ancestor-directory lookup with `EPERM` before the suite started. |
| `node --preserve-symlinks --preserve-symlinks-main output/team/tests.js` | 8 passed. Coverage includes victory and freeze, timeout before pickup, collision and cooldown with a zero score floor and beacon recollection, reset, arena boundaries, short keyboard and on-screen turns, and input clearing after blur and restart. |
| `node --preserve-symlinks --preserve-symlinks-main review/before-review/tests.js` | 5 passed. The preserved suite covered the engine rules. |

I also ran the preserved and revised browser-side scripts in an independent Node harness with mocked DOM events and a controlled clock. With Right held, a Down tap from 40 to 80 ms disappeared in the preserved build. The revised build moved Down once at 140 ms and resumed Right at 280 ms for both keyboard and on-screen inputs. The harness also verified that releasing Right stopped repeats and that blur, page hide, and restart cleared queued and held inputs. See the [follow-up review](../../review/followup.md) for the movement trace.

## Browser and accessibility coverage

Headless Microsoft Edge exited with a GPU process failure before it produced a DOM dump from the local game page. Live keyboard and touch play, narrow and wide viewport rendering, offline loading, and screen-reader behavior remain unverified. Source inspection confirmed a local script reference, labeled controls, a visible focus style, 44 px minimum button dimensions, and a live status message. The launch copy matches the implementation's objective, round length, hazards, and controls.
