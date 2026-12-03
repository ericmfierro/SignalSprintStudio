import argparse
import importlib.util
import io
from contextlib import redirect_stdout
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location("studio", Path(__file__).resolve().parents[1] / "scripts/studio.py")
studio = importlib.util.module_from_spec(spec)
spec.loader.exec_module(studio)


class WorkflowTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        (self.root / "output/team").mkdir(parents=True)
        (self.root / "output/baseline").mkdir()
        (self.root / "tasks").mkdir()
        self.patches = patch.multiple(studio, ROOT=self.root, TASKS=self.root / "tasks", STATE=self.root / ".studio/workspace.json", EVENTS=self.root / "evidence/events.jsonl")
        self.patches.start()
        self.stdout = redirect_stdout(io.StringIO())
        self.stdout.__enter__()
        studio.write_json(studio.STATE, {"session": "test", "tools": studio.ROLES})

    def tearDown(self):
        self.stdout.__exit__(None, None, None)
        self.patches.stop()
        self.temp.cleanup()

    def assign(self, task_id, role, outputs, deps=(), revision=None):
        studio.assign(argparse.Namespace(id=task_id, role=role, instructions="Complete the task", output=outputs, depends_on=list(deps), revision_of=revision))

    def dispatch(self, task_id, create_outputs=True, note="test fixture"):
        def mock_herdr(*args, **kwargs):
            task = studio.load_task(task_id)
            self.assertEqual(task["status"], "in_progress")
            self.assertEqual(args[:3], ("agent", "prompt", task["role"]))
            self.assertIn(f"tasks/{task_id}.json", args[3])
            if create_outputs:
                for name in task["outputs"]:
                    file = self.root / name
                    file.parent.mkdir(parents=True, exist_ok=True)
                    file.write_text(note)
                studio.done(argparse.Namespace(id=task_id, note=note))
            return ""
        with patch.object(studio, "herdr", side_effect=mock_herdr):
            studio.dispatch(argparse.Namespace(id=task_id, timeout=5))

    def test_file_handoff_and_done(self):
        self.assign("design", "designer", ["output/team/design.md"])
        self.dispatch("design")
        self.assertEqual(studio.load_task("design")["status"], "done")
        self.assertTrue((self.root / "output/team/design.md").is_file())

    def test_dependency_blocks_dispatch(self):
        self.assign("design", "designer", ["output/team/design.md"])
        self.assign("build", "developer", ["output/team/game.js"], ["design"])
        with self.assertRaisesRegex(ValueError, "Dependency not done"):
            self.dispatch("build")
        self.assertEqual(studio.load_task("build")["status"], "assigned")

    def test_cannot_mark_missing_output_done(self):
        self.assign("design", "designer", ["output/team/design.md"])
        with self.assertRaisesRegex(ValueError, "without marking"):
            self.dispatch("design", create_outputs=False)
        with self.assertRaisesRegex(ValueError, "Missing or empty"):
            studio.done(argparse.Namespace(id="design", note=""))
        self.assertEqual(studio.load_task("design")["status"], "in_progress")

    def test_review_revision_preserves_first_version(self):
        self.assign("design", "designer", ["output/team/design.md"])
        self.dispatch("design", note="version one")
        studio.snapshot(argparse.Namespace(name="before-review"))
        self.assign("qa-initial", "reviewer", ["review/initial.md"], ["design"])
        self.dispatch("qa-initial", note="CHANGES REQUESTED")
        self.assign("design-v2", "designer", ["output/team/design.md"], ["qa-initial"], "design")
        self.dispatch("design-v2", note="version two")
        self.assertEqual((self.root / "review/before-review/design.md").read_text(), "version one")
        self.assertEqual((self.root / "output/team/design.md").read_text(), "version two")
        self.assertEqual(studio.load_task("design-v2")["revision_of"], "design")

    def test_no_path_escape_or_duplicate(self):
        with self.assertRaises(ValueError):
            self.assign("bad", "designer", ["../outside.txt"])
        self.assign("design", "designer", ["output/team/design.md"])
        with self.assertRaisesRegex(ValueError, "already exists"):
            self.assign("design", "designer", ["output/team/other.md"])

    def test_launch_uses_one_workspace_and_two_tools(self):
        calls = []
        def mock_herdr(*args, **kwargs):
            calls.append(args)
            if args[0:2] == ("workspace", "create"):
                return '{"result":{"workspace":{"workspace_id":4},"root_pane":{"pane_id":"w4:p1"}}}'
            if args[0:2] == ("tab", "create"):
                pane = "w4:p2" if "Production" in args else "w4:p4"
                return '{"result":{"root_pane":{"pane_id":"' + pane + '"}}}'
            if args[0:2] == ("pane", "split"):
                pane = "w4:p3" if args[2] == "w4:p2" else "w4:p5"
                return '{"result":{"pane":{"pane_id":"' + pane + '"}}}'
            return ""
        studio.STATE.unlink()
        with patch.object(studio, "herdr", side_effect=mock_herdr), patch.object(studio.shutil, "which", return_value="/test/tool"):
            studio.launch(argparse.Namespace(second_tool="opencode", session="test", opencode_model="opencode/example"))
        state = studio.current_state()
        self.assertEqual(len(set(state["panes"].values())), 5)
        self.assertEqual(set(state["tools"].values()), {"opencode", "codex"})
        self.assertEqual(sum(x[:2] == ("workspace", "create") for x in calls), 1)
        self.assertEqual(sum(x[:2] == ("agent", "start") for x in calls), 5)

    def test_release_gate_requires_real_change_and_approval(self):
        self.assign("design", "designer", ["output/team/design.md"])
        self.dispatch("design")
        self.assign("build", "developer", ["output/team/index.html", "output/team/game.js", "output/team/tests.js"], ["design"])
        self.dispatch("build", note="// test fixture")
        self.assign("marketing", "marketer", ["output/team/launch.md"], ["build"])
        self.dispatch("marketing")
        studio.snapshot(argparse.Namespace(name="before-review"))
        self.assign("qa-initial", "reviewer", ["review/initial.md"], ["marketing"])
        self.dispatch("qa-initial", note="Decision: CHANGES REQUESTED")
        self.assign("build-v2", "developer", ["output/team/game.js"], ["qa-initial"], "build")
        self.dispatch("build-v2", note="// test fixture")  # Unchanged from first version.
        self.assign("qa-final", "reviewer", ["review/followup.md", "output/team/qa.md"], ["build-v2"])
        self.dispatch("qa-final", note="Decision: APPROVED")
        with self.assertRaisesRegex(ValueError, "No changed deliverable"):
            studio.release(argparse.Namespace())
        (self.root / "output/team/game.js").write_text("// revised fixture")
        with patch.object(studio, "run_tests", return_value="Exit code: 0"):
            studio.release(argparse.Namespace())

    def test_release_blocks_incomplete_run(self):
        with self.assertRaisesRegex(ValueError, "Missing completed"):
            studio.release(argparse.Namespace())


if __name__ == "__main__":
    unittest.main()
