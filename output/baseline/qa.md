# Signal Sprint QA

## Automated checks

Run from the folder containing the game.

```sh
node --test tests.js
node --check game.js
node --check tests.js
```

In the Windows workspace sandbox, Node 22.11.0 got an EPERM resolving an ancestor of the working directory. These commands ran successfully there.

```powershell
node --preserve-symlinks --preserve-symlinks-main --test tests.js
Get-Content -Raw -LiteralPath './game.js' | node --check
Get-Content -Raw -LiteralPath './tests.js' | node --check
```

- Node suite passed all five tests. It covered victory and terminal input, the exact timeout, collision and cooldown, beacon recovery, the zero-score floor, and full reset.
- Both JavaScript files passed syntax checks.
- An ad hoc Node smoke test with a stub DOM passed. It checked browser-script startup, arrow and WASD handlers, keyboard activation of a direction button, and HUD changes on collection, timeout, and restart.

## Browser checks

Headless Edge was pointed at the local index.html. It reported process errors and returned no usable DOM, so browser execution remains unverified. Manual checks were not run for offline loading, visual layout at desktop and phone widths, mouse or touch hold behavior, or assistive-technology output.

## Known limitations

The game has one fixed field and two fixed patrol routes. The countdown continues when the tab is in the background. The field-position readout is a snapshot taken on demand.

## Release recommendation

Ready for an internal playtest. Before public release, open index.html offline on desktop and on a touch device. Play through a win, a hazard hit and beacon recovery, a timeout, and a restart. Check keyboard focus, narrow layout, and screen-reader status announcements.
