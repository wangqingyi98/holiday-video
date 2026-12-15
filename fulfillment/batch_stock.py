"""Prepare local, unapproved review copies from a fresh set of named MP4s."""
import argparse
import math
from stock import farewell, MOMENTS, NAMES, Path, ff, json, probe, render, sp


def prepare(src, dst):
    probe(src, 240)
    # Suppress the stray sound before Santa begins the farewells.
    prefix = "volume=0:enable='lt(t,0.32)'," if src.stem.startswith("closing") else ""
    cmd = [ff, "-nostdin", "-hide_banner", "-i", str(src)]
    result = sp.run(cmd + ["-af", prefix + "loudnorm=print_format=json", "-f", "null", "-"],
                    check=True, stderr=sp.PIPE)
    log = result.stderr.decode(errors="replace")
    stats, _ = json.JSONDecoder().raw_decode(log[log.rindex("{"):])
    level, peak = float(stats["input_i"]), float(stats["input_tp"])
    if not (math.isfinite(level) and math.isfinite(peak)):
        raise ValueError(src.name)
    gain = min(-20 - level, -1 - peak)
    sp.run(cmd + ["-v", "error", "-n", "-af", prefix + f"volume={gain:.2f}dB",
                  "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", str(dst)], check=True)
    print(src.stem, level, peak, round(gain, 2), flush=True)


def run(folder):
    raw, clips, review = (folder / k for k in ("raw", "matched", "review"))
    clips.mkdir(exist_ok=True)
    for key in [*(n.lower() for n in NAMES), *map(farewell, MOMENTS), *MOMENTS]:
        file = key + ".mp4"
        if not (raw / file).exists():
            continue
        if not (clips / file).exists():
            prepare(raw / file, clips / file)
        if key in MOMENTS:
            if not (clips / (farewell(key) + ".mp4")).exists():
                raise FileNotFoundError(f"Missing farewell for {key}")

            for name in NAMES:
                dest = review / f"{name}-{key}"
                if dest.exists():
                    record = json.loads((dest / "review.json").read_text(encoding="utf-8"))
                    if record["clips"][-1] != farewell(key):
                        raise ValueError(f"Old farewell in {dest}. Use a fresh output folder.")
                else:
                    print(render(name, key, clips, review), flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("folder", type=Path)
    run(parser.parse_args().folder)
