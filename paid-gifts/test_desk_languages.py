"""Exercise local code selection. No delivery or payment requests are made."""
import os
from pathlib import Path
import runpy
import sys
import unittest
from unittest.mock import patch

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))


@unittest.skipUnless(os.name == "nt", "The Wonderpost desktop app is distributed on Windows.")
class DeskSelection(unittest.TestCase):
    def test_reserve_standard(self):
        from types import SimpleNamespace
        from dispatch.operator_cli import request
        self.assertTrue(callable(request))
        ui = runpy.run_path(str(HERE / "desk.pyw"))
        idle = dict(stage="manual", wait=0, receipt=False, issued=False, revoked=False)
        calls = []
        def run(state, code=200):
            def fake(route, payload, timeout):
                calls.append((route, payload))
                return SimpleNamespace(status_code=code, json=lambda:state)
            ui["reserve_standard"]("test-order", fake)
        run(idle)
        self.assertEqual(calls,[("/hold", {"order":"test-order","onlyUntracked":True})])
        for change in (dict(stage="queued"), dict(stage="retry"), dict(stage="sending"),
                       dict(stage="accepted"), dict(wait=1), dict(receipt=True), dict(issued=True),
                       dict(revoked=True), dict(reason="refund"), dict(stage="revoking"),
                       dict(stage="revoked"), dict(stage="untracked")):
            with self.assertRaises(ui["ManualHold"]):
                run({**idle, **change})
        for body,code in (({},200),(dict(stage="manual"),200),(idle,503),(None,200)):
            with self.assertRaises(ui["ManualHold"]):
                run(body,code)

    def test_catalog_and_confirmation(self):
        # Construct widgets without opening a window. The confirmation always declines.
        ui = runpy.run_path(str(HERE / "desk.pyw"))
        self.assertIsNotNone(ui["deliver"])
        window = ui["tk"].Tk()
        window.withdraw()
        self.addCleanup(window.destroy)
        app = ui["Desk"](window)
        self.assertEqual(len(ui["LABELS"]), 4 * 7 * 6)
        app.order.set("test-order")
        app.email.set("fixture@example.org")
        with patch.object(ui["messagebox"], "askyesno", return_value=False) as confirm, \
             patch.object(app, "start", side_effect=AssertionError("No uploads in this test")):
            for suffix, language in ui["LANGUAGES"].items():
                app.plan.set("single")
                for i, name in enumerate(ui["NAMES"], start=1):
                    for j, scene in enumerate(ui["SCENES"], start=1):
                        code = f"WB-{i}{j}{suffix}"
                        app.codes[0].set(code.lower())
                        self.assertIn(f"{language} · {name} · {scene}", app.summary.get())
                        self.assertFalse(app.checked.get())
                        self.assertTrue(app.generate.instate(["disabled"]))
                        app.checked.set(True)
                        app.issue()
                        confirm.assert_called_once()
                        self.assertIn(code, confirm.call_args[0][1])
                        self.assertEqual(confirm.call_args[1]["default"], "no")
                        confirm.reset_mock()
                app.plan.set("family")
                app.codes[0].set("WB-11" + suffix)
                app.codes[1].set("WB-23" + suffix)
                app.checked.set(True)
                app.issue()
                confirm.assert_called_once()
                self.assertIn("WB-11" + suffix, confirm.call_args[0][1])
                self.assertIn("WB-23" + suffix, confirm.call_args[0][1])
                self.assertIn("7.99", confirm.call_args[0][1])
                confirm.reset_mock()
                for bad in ("WB-16" + suffix, "WB-22-JA" if suffix != "-JA" else "WB-22",
                            "WB-77", "WB-23-EN", "WB-23-JP", ""):
                    app.codes[1].set(bad)
                    app.checked.set(True)
                    app.issue()
                    confirm.assert_not_called()
                app.plan.set("single")
                self.assertEqual(app.selected_codes(), ["WB-11" + suffix])
                self.assertTrue(app.second.instate(["disabled"]))
            app.plan.set("custom")
            self.assertEqual(app.custom_lang.get(), "en")
            with patch.object(Path, "is_file", return_value=True):
                app.video.set(str(HERE / "demo.mp4"))
                app.card.set(str(HERE / "demo.pdf"))
                for lang, name in [("es", "María"), ("de", "Jürgen"), ("ja", "ミア"), ("en", "June")]:
                    app.checked.set(True)
                    app.custom_lang.set(lang)
                    self.assertFalse(app.checked.get())
                    app.name.set(name)
                    app.checked.set(True)
                    app.issue()
                    confirm.assert_called_once()
                    self.assertIn(name + " · 邮件和来电页 " + lang.upper(), confirm.call_args[0][1])
                    self.assertIn("demo.mp4\ndemo.pdf", confirm.call_args[0][1])
                    confirm.reset_mock()
                app.name.set("ミア")
                app.checked.set(True)
                app.issue()
                confirm.assert_not_called()
                app.custom_lang.set("ja")
            app.clear()
            self.assertEqual(app.custom_lang.get(), "en")
            self.assertFalse(app.checked.get())
            self.assertFalse(app.email.get())


if __name__ == "__main__":
    unittest.main()