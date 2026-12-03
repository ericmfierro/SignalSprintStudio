# Automated comparison facts

Both attempts use the exact request in `brief.md`. A test-suite pass is not proof of full browser functionality. Missing files or checks are not counted as passes.

| Deliverable | Baseline | Team |
|---|---|---|
| `design.md` | present | present |
| `index.html` | present | present |
| `game.js` | present | present |
| `tests.js` | present | present |
| `launch.md` | present | present |
| `qa.md` | present | present |

## Baseline test results
```text
Exit code: 0
TAP version 13
# Subtest: five distinct beacons win and freeze the round
ok 1 - five distinct beacons win and freeze the round
  ---
  duration_ms: 1.2713
  ...
# Subtest: the clock waits for Start and expires at 30 seconds
ok 2 - the clock waits for Start and expires at 30 seconds
  ---
  duration_ms: 0.1381
  ...
# Subtest: a collision costs one beacon and cooldown protects against repeated contact
ok 3 - a collision costs one beacon and cooldown protects against repeated contact
  ---
  duration_ms: 0.6308
  ...
# Subtest: a collision at zero cannot make the score negative
ok 4 - a collision at zero cannot make the score negative
  ---
  duration_ms: 0.1395
  ...
# Subtest: restart clears the score, clock, rover, patrols, and cooldown
ok 5 - restart clears the score, clock, rover, patrols, and cooldown
  ---
  duration_ms: 0.2682
  ...
1..5
# tests 5
# suites 0
# pass 5
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 7.9299
```

## Team test results
```text
Exit code: 0
TAP version 13
# Subtest: five distinct beacons win and freeze the game
ok 1 - five distinct beacons win and freeze the game
  ---
  duration_ms: 1.2063
  ...
# Subtest: zero-time loss prevents a final beacon pickup
ok 2 - zero-time loss prevents a final beacon pickup
  ---
  duration_ms: 0.1306
  ...
# Subtest: contacts return the latest beacon and respect the full cooldown and zero floor
ok 3 - contacts return the latest beacon and respect the full cooldown and zero floor
  ---
  duration_ms: 0.1518
  ...
# Subtest: restart restores the initial field, clock, score, and cooldown
ok 4 - restart restores the initial field, clock, score, and cooldown
  ---
  duration_ms: 0.2968
  ...
# Subtest: movement stops at all four arena edges
ok 5 - movement stops at all four arena edges
  ---
  duration_ms: 0.5166
  ...
# Subtest: a quick keyboard turn survives release during a held direction
ok 6 - a quick keyboard turn survives release during a held direction
  ---
  duration_ms: 2.2939
  ...
# Subtest: a quick on-screen turn survives release during a held direction
ok 7 - a quick on-screen turn survives release during a held direction
  ---
  duration_ms: 1.1065
  ...
# Subtest: focus loss and restart discard queued turns and held directions
ok 8 - focus loss and restart discard queued turns and held directions
  ---
  duration_ms: 1.577
  ...
1..8
# tests 8
# suites 0
# pass 8
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 13.5894
```

Completed revision tasks: build-revision
Team elapsed to first verified release: 1374 seconds (includes coordination and review).

See `evidence/events.jsonl` for actual task timestamps and CLI identities. Use these facts for the qualitative comparison; do not infer untested browser behavior.
