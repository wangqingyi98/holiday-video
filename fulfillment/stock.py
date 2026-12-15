"""Local production rehearsal only. No external services or order writes."""
import argparse
import json
import re
import subprocess as sp
import tempfile
from pathlib import Path
from gift31 import root, ff, panel, fingerprint

NAMES = ("Mia", "Avery", "Oliver", "Emma", "Noah", "Olivia", "Liam")
MOMENTS = {
    "help": ["For helping out at home."],
    "tidy": ["For putting your toys away","all by yourself."],
    "brave": ["For trying something new."],
    "effort": ["One little step at a time."],
    "eve": ["Sweet dreams of sleigh rides","in the snow."],
    "turns": ["Try taking turns with a toy."],
}
TITLES = {
    "help": "Santa’s Helper",
    "tidy": "Santa’s Helper",
    "brave": "A Brave Step",
    "effort": "Keep Trying",
    "eve": "Christmas Eve",
    "turns": "Santa’s Mission",
}
BASE = root / ".wonderpost" / "stock"


def plan(name, moment):
    if name not in NAMES or moment not in MOMENTS:
        raise ValueError("No matching script")
    return [name.lower(), moment, "closing"]


def probe(path, frames):
    run = sp.run([ff, "-hide_banner", "-xerror", "-i", str(path), "-map", "0:v:0",
                  "-map", "0:a:0", "-f", "null", "-"], check=True, stderr=sp.PIPE)
    log = run.stderr.decode(errors="replace")
    if not ("704x1232" in log and "24 fps" in log and
            int(re.findall(r"frame=\s*(\d+)", log)[-1]) == frames):
        raise ValueError(f"Check size, frame rate and length of {path.name}")


def render(name, moment, source, destination):
    keys = plan(name, moment)
    inputs = [source / (k + ".mp4") for k in keys]
    for clip in inputs:
        probe(clip, 240)
    dest = destination / (name + "-" + moment)
    destination.mkdir(parents=True, exist_ok=True)
    if dest.exists():
        raise FileExistsError(dest)
    with tempfile.TemporaryDirectory(dir=destination) as temp:
        work = Path(temp)
        out = work / "review"
        out.mkdir()
        title = TITLES[moment]
        art = panel(name, True, MOMENTS[moment], title)
        art.save(out / "certificate.pdf", resolution=130, quality=98)
        art.save(work / "end.png")
        cmd = [ff, "-v", "error", "-nostdin"]
        graph = []
        for i, clip in enumerate(inputs):
            cmd.extend(["-i", str(clip)])
            # The toy cleanup shot moves in close. Dip to black on the cut back out.
            transition = ""
            if moment == "tidy" and i in (1, 2):
                transition = ",fade=out:st=9.75:d=0.25" if i == 1 else ",fade=in:d=0.25"
            audio = ",volume=0:enable='lt(t,0.56)',afade=in:st=0.56:d=0.12" if moment == "brave" and i == 1 else ""
            graph.extend([
                f"[{i}:v]setsar=1,format=yuv420p,setpts=N/24/TB{transition}[v{i}]",
                f"[{i}:a]aresample=48000,aformat=channel_layouts=stereo,apad,"
                f"atrim=duration=10,asetpts=N/SR/TB,afade=in:d=0.02{audio},afade=out:st=9.96:d=0.04[a{i}]"
            ])
        graph.extend(["[3:v]setsar=1,format=yuv420p,fade=in:d=0.35,fade=out:st=4.6:d=0.4[v3]",
                      "anullsrc=r=48000:cl=stereo:d=5[a3]",
                      "".join(f"[v{i}][a{i}]" for i in range(4))+"concat=n=4:v=1:a=1[v][a]"])
        sp.run(cmd + ["-loop","1","-framerate","24","-t","5","-i",str(work/"end.png"),
                      "-filter_complex",";".join(graph),"-map","[v]","-map","[a]",
                      "-c:v","libx264","-preset","veryfast","-crf","17","-c:a","aac",
                      "-b:a","160k","-movflags","+faststart",str(out/"video.mp4")],check=True)
        probe(out/"video.mp4",840)
        (out/"review.json").write_text(json.dumps({"clips":keys,"files":json.loads(fingerprint(out)),
            "approved":False},indent=2),encoding="utf-8")
        out.rename(dest)
    return dest


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("name", choices=NAMES)
    p.add_argument("moment", choices=MOMENTS)
    args = p.parse_args()
    print(render(args.name,args.moment,BASE/"clips",BASE/"review"))
