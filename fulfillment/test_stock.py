import unittest
from stock import BASE, MOMENTS, NAMES, ff, plan, render, sp, tempfile, Path, json


class StockTest(unittest.TestCase):
    def test_selection(self):
        combinations = {tuple(plan(n,m)) for n in NAMES for m in MOMENTS}
        self.assertEqual(len(combinations),42)
        self.assertEqual(len(set().union(*combinations)),19)
        self.assertEqual(plan("Mia", "turns")[-1], "closing")
        self.assertEqual(len({c[-1] for c in combinations}), 6)
        for name, scene, ending in combinations:
            if scene != "turns":
                self.assertEqual(ending, "closing-" + scene)
        for bad in [('Avery','unknown'),('unknown','help')]:
            with self.assertRaises(ValueError):
                plan(*bad)

    def test_refuse_shared_farewell(self):
        from batch_stock import run
        BASE.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(dir=BASE) as tmp:
            folder = Path(tmp)
            for sub in ("raw", "matched"):
                (folder / sub).mkdir()
                for key in ("help", "closing"):
                    (folder / sub / (key + ".mp4")).touch()
            with self.assertRaisesRegex(FileNotFoundError, "Missing farewell for help"):
                run(folder)

    def test_pipeline(self):
        BASE.mkdir(parents=True,exist_ok=True)
        with tempfile.TemporaryDirectory(dir=BASE) as tmp:
            folder = Path(tmp)
            with self.assertRaises(sp.CalledProcessError):
                render("Mia","turns",folder,folder)
            for key,color in zip(plan("Mia","turns"),("red","green","blue")):
                sp.run([ff,"-v","error","-f","lavfi","-i",f"color={color}:s=704x1232:r=24:d=10",
                        "-f","lavfi","-i","sine=d=10","-c:v","libx264","-preset","ultrafast",
                        "-c:a","aac",str(folder/(key+".mp4"))],check=True)
            out = render("Mia","turns",folder,folder)
            self.assertFalse(json.loads((out/"review.json").read_text())["approved"])
            for i in range(3):
                frame = sp.check_output([ff,"-v","error","-ss",str(i*10+5),"-i",str(out/"video.mp4"),
                                        "-frames:v","1","-vf","scale=1:1","-pix_fmt","rgb24","-f","rawvideo","-"])
                self.assertEqual(frame.index(max(frame)),i)


if __name__ == "__main__":
    unittest.main()
