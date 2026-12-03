# Signal Sprint Studio

Signal Sprint Studio uses Herdr to coordinate five AI roles from a single brief. The sample game is an offline rover arcade game. Collect five signal beacons in 30 seconds while avoiding two hazards.

## Completed Windows PowerShell run

The live Herdr run used **Codex** for coordination, development, and QA, and **OpenCode** for design and marketing. All six tasks finished in order:

| Task | Role | Tool | Status |
|---|---|---|---|
| `design` | Designer | OpenCode | Done |
| `build` | Developer | Codex | Done |
| `marketing` | Marketer | OpenCode | Done |
| `qa-initial` | QA reviewer | Codex | Done |
| `build-revision` | Developer | Codex | Done |
| `qa-final` | QA reviewer | Codex | Done |

Initial QA reproduced a dropped turn when a player briefly pressed a second direction while holding the first. The coordinator preserved the [first build](review/before-review/), the developer fixed keyboard and on-screen turns, and follow-up QA verified the fix against both versions and approved the release. [Initial review](review/initial.md) · [Follow-up review](review/followup.md)

The local release gate verified the revision and passed all **8 team Node tests**. The isolated single-prompt Codex baseline passed all **5 Node tests**. Headless Edge failed to start, so live browser playback, physical touch, responsive rendering, offline operation, and assistive technology behavior remain unverified. The baseline duration was not recorded. [Release QA](output/team/qa.md) · [Baseline comparison](evidence/comparison.md) · [Test results](evidence/comparison-facts.md)

## Play and check the builds

Open [the team game](output/team/index.html) or [the baseline game](output/baseline/index.html) in a modern browser. Keep each HTML file beside its corresponding `game.js`.

From the repository root in PowerShell:

```powershell
python scripts/studio.py status
node output/team/tests.js
node output/baseline/tests.js
```

If Node reports `EPERM` resolving an ancestor path in the Windows sandbox, add `--preserve-symlinks --preserve-symlinks-main` before the script path.

## Run a fresh experiment

Use a fresh checkout to preserve this run. Install Python 3.10+, Node.js, Git, [Herdr](https://herdr.dev/tui/docs/install/), Codex, and OpenCode. Make them available on the same PowerShell PATH, authenticate the AI CLIs, and choose an available OpenCode model.

Start Herdr in one terminal from the project folder:

```powershell
herdr --session signal-studio
```

In a second terminal, run these commands as separate steps. Replace `PROVIDER/MODEL` with the chosen OpenCode model.

```powershell
python scripts/studio.py launch --opencode-model "PROVIDER/MODEL"
python scripts/studio.py baseline
python scripts/studio.py request
```

The coordinator is the owner's point of contact. It dispatches work from the ledger in [tasks/](tasks/), preserves the first build, assigns the QA-driven revision, and runs the local release and comparison checks. If Herdr runs elevated, use a client with matching privileges and approve project dispatch commands when prompted.

See [the brief](brief.md), [role instructions](roles/), and [demo guide](DEMO.md). The [hosted fallback](examples/fallback-run/README.md) documents a separate experiment.
