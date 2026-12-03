Build an original browser microgame called Signal Sprint for a small indie game studio. The player controls a rover and has 30 seconds to collect five signal beacons while avoiding two hazards. Hitting a hazard removes one collected beacon (never below zero), with a short cooldown so one collision cannot drain the whole score. Win at five beacons; lose when time runs out. Show the score, time, and game state. Support both arrow keys/WASD and on-screen direction buttons. Include a restart that resets everything. Keep it playable offline in a modern browser with no external assets or libraries.

Save these deliverables in the current output folder:
- design.md: player goal, rules, controls, game states, visual direction, and acceptance criteria.
- index.html and game.js: the playable game. Keep game logic testable in Node.js and make the interface responsive and accessible.
- tests.js: executable Node.js tests covering victory, timeout, collision/cooldown, and reset.
- launch.md: short store description, controls, and a 3-post launch plan grounded in the actual game.
- qa.md: test commands, actual results, known limitations, and a release recommendation. Distinguish automated tests from checks that were not run.
