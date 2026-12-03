#!/usr/bin/env python3
"""Shared task ledger and Herdr orchestration for the studio."""
import argparse
import datetime as dt
import json
import hashlib
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import time

ROOT = Path(__file__).resolve().parents[1]
ROLES = {"coordinator": "codex", "designer": "opencode", "developer": "codex",
         "marketer": "opencode", "reviewer": "codex"}
TASKS = ROOT / "tasks"
STATE = ROOT / ".studio" / "workspace.json"
EVENTS = ROOT / "evidence" / "events.jsonl"
DELIVERABLES = ["design.md", "index.html", "game.js", "tests.js", "launch.md", "qa.md"]


def utc():
    return dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds")


def safe_id(value):
    if not re.fullmatch(r"[a-z][a-z0-9_-]{0,39}", value):
        raise ValueError(f"Invalid ID: {value}")
    return value


def path_in_root(value):
    path = (ROOT / value).resolve()
    if not path.is_relative_to(ROOT):
        raise ValueError(f"Path outside repository: {value}")
    return path


def write_json(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=path.parent, delete=False) as f:
        json.dump(value, f, indent=2)
        f.write("\n")
        temp = Path(f.name)
    temp.replace(path)


def log(event, **fields):
    EVENTS.parent.mkdir(parents=True, exist_ok=True)
    record = json.dumps({"time": utc(), "event": event, **fields}) + "\n"
    fd = os.open(EVENTS, os.O_APPEND | os.O_CREAT | os.O_WRONLY, 0o644)
    try:
        os.write(fd, record.encode())
    finally:
        os.close(fd)


def task_file(task_id):
    return TASKS / f"{safe_id(task_id)}.json"


def load_task(task_id):
    return json.loads(task_file(task_id).read_text(encoding="utf-8"))


def all_tasks():
    return [json.loads(p.read_text(encoding="utf-8")) for p in sorted(TASKS.glob("*.json"))]


def check_dependencies(task):
    for dep in task["depends_on"]:
        if load_task(dep)["status"] != "done":
            raise ValueError(f"Dependency not done: {dep}")


def assign(args):
    file = task_file(args.id)
    if file.exists():
        raise ValueError(f"Task already exists: {args.id}. Use a new ID for a revision.")
    if args.role == "coordinator":
        raise ValueError("The coordinator assigns work to worker roles, not itself.")
    for dep in args.depends_on:
        load_task(dep)
    for value in args.output:
        path = path_in_root(value)
        if not (path.is_relative_to(ROOT / "output" / "team") or path.is_relative_to(ROOT / "review")):
            raise ValueError("Task output must be under output/team/ or review/.")
    if not args.instructions.strip():
        raise ValueError("Task instructions cannot be empty.")
    task = {"id": args.id, "role": args.role, "description": args.instructions,
            "outputs": args.output, "depends_on": args.depends_on,
            "status": "assigned", "created_at": utc()}
    if args.revision_of:
        previous = load_task(args.revision_of)
        if previous["role"] != args.role or previous["status"] != "done":
            raise ValueError("A revision must refer to a completed task from the same role.")
        task["revision_of"] = args.revision_of
    write_json(file, task)
    log("assigned", task=args.id, role=args.role, revision_of=args.revision_of)
    print(file.relative_to(ROOT))


def done(args):
    task = load_task(args.id)
    if task["status"] != "in_progress":
        raise ValueError("Only an in-progress task can be marked done.")
    check_dependencies(task)
    missing = [p for p in task["outputs"] if not path_in_root(p).is_file() or path_in_root(p).stat().st_size == 0]
    if missing:
        raise ValueError("Missing or empty deliverables: " + ", ".join(missing))
    task.update(status="done", completed_at=utc(), note=args.note)
    write_json(task_file(args.id), task)
    log("done", task=args.id, role=task["role"], note=args.note)
    print(f"DONE {args.id}: {', '.join(task['outputs'])}")


def status(_args):
    print(f"{'TASK':24} {'ROLE':12} {'STATUS':14} DEPENDENCIES")
    for task in all_tasks():
        print(f"{task['id']:24} {task['role']:12} {task['status']:14} {', '.join(task['depends_on']) or '-'}")


def herdr(*args, session=None, capture=True):
    cmd = ["herdr"] + (["--session", session] if session else []) + list(args)
    result = subprocess.run(cmd, cwd=ROOT, text=True, capture_output=capture, check=True)
    return result.stdout if capture else None


def current_state():
    if not STATE.exists():
        raise ValueError("No workspace mapping. Run launch first.")
    return json.loads(STATE.read_text(encoding="utf-8"))


def launch(args):
    if STATE.exists():
        raise ValueError("A workspace mapping already exists. Use status/herdr to reconnect; for a new run, archive the old mapping first.")
    tools = dict(ROLES)
    if args.second_tool == "claude":
        tools["designer"] = tools["marketer"] = "claude"
    for executable in {"herdr", *tools.values()}:
        if not shutil.which(executable):
            raise ValueError(f"Required tool not found on PATH: {executable}")
    session = safe_id(args.session)
    result = json.loads(herdr("workspace", "create", "--cwd", str(ROOT), "--label", "Signal Sprint Studio", "--no-focus", session=session))["result"]
    workspace = str(result["workspace"]["workspace_id"])
    root = result["root_pane"]["pane_id"]
    panes = {"coordinator": root}
    # Designer and developer share a production tab, marketer and reviewer a release tab.
    for label, pair in [("Production", ("designer", "developer")), ("Release", ("marketer", "reviewer"))]:
        tab = json.loads(herdr("tab", "create", "--workspace", workspace, "--cwd", str(ROOT), "--label", label, "--no-focus", session=session))["result"]
        left = tab["root_pane"]["pane_id"]
        right = json.loads(herdr("pane", "split", left, "--direction", "right", "--cwd", str(ROOT), "--no-focus", session=session))["result"]["pane"]["pane_id"]
        panes[pair[0]], panes[pair[1]] = left, right
    write_json(STATE, {"session": session, "workspace": workspace, "panes": panes, "tools": tools})
    log("workspace_created", workspace=workspace, panes=panes, tools=tools)
    for role, pane in panes.items():
        print(f"Starting {role} ({tools[role]}) in {pane}", flush=True)
        extra = []
        if tools[role] == "opencode" and args.opencode_model:
            extra = ["--", "--model", args.opencode_model]
        herdr("agent", "start", role, "--kind", tools[role], "--pane", pane, "--timeout", "120000", *extra, session=session, capture=False)
        log("agent_started", role=role, tool=tools[role], pane=pane)
    herdr("workspace", "focus", workspace, session=session, capture=False)
    print(f"All roles ready. Attach: herdr --session {session}")
    print("Talk only to the coordinator. Use: python3 scripts/studio.py request")


def request(_args):
    state = current_state()
    owner = (ROOT / "brief.md").read_text(encoding="utf-8")
    prompt = ("Read roles/coordinator.md and AGENTS.md. You are the coordinator. "
              "Use the studio CLI and Herdr to manage the team; do not produce their deliverables yourself. "
              "The team's output directory is output/team/. The exact owner request follows:\n\n" + owner)
    log("owner_request", role="coordinator", brief="brief.md")
    herdr("agent", "prompt", "coordinator", prompt, session=state["session"], capture=False)


def dispatch(args):
    state = current_state()
    task = load_task(args.id)
    if task["status"] != "assigned":
        raise ValueError("Only assigned tasks can be dispatched; inspect existing work before retrying.")
    check_dependencies(task)
    role = task["role"]
    task.update(status="in_progress", started_at=utc())
    write_json(task_file(args.id), task)
    log("dispatched", task=args.id, role=role, tool=state["tools"][role])
    prompt = (f"You are the {role}. Read AGENTS.md, roles/{role}.md, and tasks/{args.id}.json. "
              f"Complete only this task, save the assigned files, run appropriate checks, and use "
              f"python3 scripts/studio.py done {args.id} --note 'brief actual result' when done. "
              "Do not assign work to other agents. If blocked, explain why and leave the task in progress.")
    herdr("agent", "prompt", role, prompt, "--wait", "--timeout", str(args.timeout * 1000), session=state["session"], capture=False)
    if load_task(args.id)["status"] != "done":
        raise ValueError(f"Agent settled without marking {args.id} done. Inspect its terminal; do not assume success.")
    print(f"Completed: {args.id}")


def snapshot(args):
    dest = ROOT / "review" / safe_id(args.name)
    if dest.exists():
        raise ValueError("Snapshot already exists; choose a fresh name.")
    shutil.copytree(ROOT / "output" / "team", dest, ignore=shutil.ignore_patterns(".gitkeep"))
    log("snapshot", path=str(dest.relative_to(ROOT)))
    print(dest.relative_to(ROOT))


def baseline(args):
    dest = ROOT / "output" / "baseline"
    if any(p.name != ".gitkeep" for p in dest.iterdir()):
        raise ValueError("Baseline output is not empty. Preserve it before running another baseline.")
    if not shutil.which(args.tool):
        raise ValueError(f"{args.tool} CLI not on PATH.")
    prompt = (ROOT / "brief.md").read_text(encoding="utf-8")
    start = time.monotonic()
    command = ["codex", "exec", "--skip-git-repo-check", "--sandbox", "workspace-write", prompt]
    if args.tool == "opencode":
        if not args.model:
            raise ValueError("Choose an available OpenCode model using --model.")
        command = ["opencode", "run", "--model", args.model, prompt]
    # Isolate the single AI from tasks, team deliverables, and reviewer feedback.
    with tempfile.TemporaryDirectory(prefix="signal-sprint-baseline-") as tmp:
        result = subprocess.run(command, cwd=tmp, text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
        print(result.stdout)
        (ROOT / "evidence" / "baseline-transcript.txt").write_text(result.stdout, encoding="utf-8")
        if result.returncode:
            log("baseline_failed", tool=args.tool, returncode=result.returncode, elapsed_seconds=round(time.monotonic()-start, 2))
            raise ValueError("Baseline CLI failed. No successful baseline was recorded.")
        for name in DELIVERABLES:
            source = Path(tmp) / name
            if source.is_file():
                shutil.copy2(source, dest / name)
    log("baseline_complete", tool=args.tool, elapsed_seconds=round(time.monotonic()-start, 2), files=[p.name for p in dest.iterdir() if p.name != ".gitkeep"])
    print("Baseline saved at output/baseline/ (one AI, one prompt).")


def run_tests(folder):
    if not (folder / "tests.js").is_file():
        return "NOT RUN: tests.js missing"
    if not shutil.which("node"):
        return "NOT RUN: node not on PATH"
    try:
        result = subprocess.run(["node", "tests.js"], cwd=folder, text=True, capture_output=True, timeout=30)
    except subprocess.TimeoutExpired:
        return "FAILED: test command timed out after 30 seconds"
    return f"Exit code: {result.returncode}\n{result.stdout}{result.stderr}".strip()


def release(_args):
    completed = [t for t in all_tasks() if t["status"] == "done"]
    for role in ("designer", "developer", "marketer", "reviewer"):
        if not any(t["role"] == role for t in completed):
            raise ValueError(f"Missing completed {role} task.")
    missing = [name for name in DELIVERABLES if not (ROOT / "output" / "team" / name).is_file()]
    if missing:
        raise ValueError("Missing release files: " + ", ".join(missing))
    initial = ROOT / "review" / "initial.md"
    followup = ROOT / "review" / "followup.md"
    if not initial.is_file() or "CHANGES REQUESTED" not in initial.read_text(encoding="utf-8"):
        raise ValueError("Initial QA change request was not recorded.")
    if not followup.is_file() or not re.search(r"(?m)^\s*(?:[-*]\s*)?(?:\*\*)?Decision:\s*(?:\*\*)?APPROVED\b", followup.read_text(encoding="utf-8")):
        raise ValueError("Follow-up review must contain a line 'Decision: APPROVED'.")
    revisions = [t for t in completed if t.get("revision_of")]
    verified = []
    for task in revisions:
        for name in task["outputs"]:
            current = path_in_root(name)
            if not current.is_relative_to(ROOT / "output" / "team"):
                continue
            prior = ROOT / "review" / "before-review" / current.relative_to(ROOT / "output" / "team")
            if prior.is_file() and current.is_file() and hashlib.sha256(prior.read_bytes()).digest() != hashlib.sha256(current.read_bytes()).digest():
                verified.append(name)
    if not verified:
        raise ValueError("No changed deliverable from a completed revision was verified against the snapshot.")
    qa_tasks = [t for t in completed if t["role"] == "reviewer" and "review/followup.md" in t["outputs"]]
    if not any(any(r["id"] in t["depends_on"] for r in revisions) for t in qa_tasks):
        raise ValueError("Follow-up QA must depend on a completed revision.")
    test_result = run_tests(ROOT / "output" / "team")
    print(test_result)
    if not test_result.startswith("Exit code: 0"):
        raise ValueError("Release test command did not pass.")
    log("release_verified", changed=verified)
    print("RELEASE VERIFIED. Changed deliverables: " + ", ".join(verified))


def compare(_args):
    columns = ["baseline", "team"]
    lines = ["# Automated comparison facts", "", "Both attempts use the exact request in `brief.md`. A test-suite pass is not proof of full browser functionality. Missing files or checks are not counted as passes.", "", "| Deliverable | Baseline | Team |", "|---|---|---|"]
    for name in DELIVERABLES:
        cells = ["present" if (ROOT / "output" / c / name).is_file() else "missing" for c in columns]
        lines.append(f"| `{name}` | {cells[0]} | {cells[1]} |")
    for c in columns:
        lines.extend(["", f"## {c.title()} test results", "```text", run_tests(ROOT / "output" / c), "```"])
    revisions = [t["id"] for t in all_tasks() if t.get("revision_of") and t["status"] == "done"]
    lines.extend(["", "Completed revision tasks: " + (", ".join(revisions) if revisions else "none")])
    if EVENTS.is_file():
        events = [json.loads(line) for line in EVENTS.read_text(encoding="utf-8").splitlines() if line.strip()]
        baseline_events = [e for e in events if e["event"] == "baseline_complete"]
        requests = [e for e in events if e["event"] == "owner_request"]
        releases = [e for e in events if e["event"] == "release_verified"]
        if baseline_events:
            lines.append(f"Baseline elapsed: {baseline_events[-1]['elapsed_seconds']} seconds ({baseline_events[-1]['tool']}).")
        if requests and releases:
            first_release = next((e for e in releases if e["time"] >= requests[-1]["time"]), None)
            if first_release:
                elapsed = dt.datetime.fromisoformat(first_release["time"]) - dt.datetime.fromisoformat(requests[-1]["time"])
                lines.append(f"Team elapsed to first verified release: {elapsed.total_seconds():.0f} seconds (includes coordination and review).")
    lines.extend(["", "See `evidence/events.jsonl` for actual task timestamps and CLI identities. Use these facts for the qualitative comparison; do not infer untested browser behavior."])
    output = ROOT / "evidence" / "comparison-facts.md"
    output.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(output.read_text(encoding="utf-8"))


def parser():
    p = argparse.ArgumentParser(description=__doc__)
    sub = p.add_subparsers(dest="command", required=True)
    cmd = sub.add_parser("launch", help="Create one Herdr workspace with five agents")
    cmd.add_argument("--session", default="signal-studio")
    cmd.add_argument("--second-tool", choices=["opencode", "claude"], default="opencode")
    cmd.add_argument("--opencode-model", default="")
    cmd.set_defaults(fn=launch)
    sub.add_parser("request", help="Send the original owner request to the coordinator only").set_defaults(fn=request)
    cmd = sub.add_parser("assign", help="Coordinator: create a new worker task")
    cmd.add_argument("id", type=safe_id)
    cmd.add_argument("role", choices=list(ROLES))
    cmd.add_argument("--instructions", required=True)
    cmd.add_argument("--output", nargs="+", required=True)
    cmd.add_argument("--depends-on", nargs="*", default=[])
    cmd.add_argument("--revision-of")
    cmd.set_defaults(fn=assign)
    cmd = sub.add_parser("dispatch", help="Coordinator: prompt worker in its Herdr pane")
    cmd.add_argument("id", type=safe_id)
    cmd.add_argument("--timeout", type=int, default=600, choices=range(1, 1801), metavar="SECONDS")
    cmd.set_defaults(fn=dispatch)
    cmd = sub.add_parser("done", help="Worker: mark a task done after output verification")
    cmd.add_argument("id", type=safe_id)
    cmd.add_argument("--note", default="")
    cmd.set_defaults(fn=done)
    sub.add_parser("status", help="Show the task ledger").set_defaults(fn=status)
    cmd = sub.add_parser("snapshot", help="Preserve the current team output before revisions")
    cmd.add_argument("name", type=safe_id)
    cmd.set_defaults(fn=snapshot)
    cmd = sub.add_parser("baseline", help="One isolated AI call using exactly the owner brief")
    cmd.add_argument("--tool", choices=["codex", "opencode"], default="codex")
    cmd.add_argument("--model", default="")
    cmd.set_defaults(fn=baseline)
    sub.add_parser("release", help="Verify the review loop, revision, and required outputs").set_defaults(fn=release)
    sub.add_parser("compare", help="Collect objective comparison facts from both outputs").set_defaults(fn=compare)
    return p


if __name__ == "__main__":
    try:
        args = parser().parse_args()
        args.fn(args)
    except (ValueError, OSError, subprocess.SubprocessError, KeyError) as exc:
        print(f"Error: {exc}", file=sys.stderr)
        sys.exit(1)
