"""Read-only lookup of a stock gift after the operator verifies payment separately."""

import argparse
import hashlib
import json
from itertools import product
from pathlib import Path


HERE = Path(__file__).resolve().parent
REVIEW = HERE.parent / ".wonderpost" / "stock" / "v2" / "review"
MANIFEST = HERE / "v2-manifest.json"

# Issued WB codes are permanent. Do not derive them from the storefront's display order.
NAMES = ("Mia", "Avery", "Oliver", "Emma", "Noah", "Olivia", "Liam")
SCENES = ("help", "tidy", "brave", "effort", "eve", "turns")
CHOICES = {
    f"WB-{i}{j}": (name, scene)
    for i, name in enumerate(NAMES, 1)
    for j, scene in enumerate(SCENES, 1)
}
PLANS = {1: "One child (single) | USD 4.99", 2: "Family set | USD 7.99"}


def validate_codes(codes):
    if len(codes) not in PLANS:
        raise ValueError("supply one or two stock gift codes")
    if any(code not in CHOICES for code in codes):
        raise ValueError("expected WB- followed by a name digit 1-7 and a scene digit 1-6")
    if len(codes) == 2 and CHOICES[codes[0]][0] == CHOICES[codes[1]][0]:
        raise ValueError("family gifts require two different names, even for different scenes")


def verified_pair(code, manifest):
    name, scene = CHOICES[code]
    key = f"{name}-{scene}"
    expected = manifest.get(key) if isinstance(manifest, dict) else None
    if not isinstance(expected, dict):
        raise ValueError(f"{code} {key} missing from inventory manifest")
    folder = REVIEW / key
    paths = folder / "video.mp4", folder / "certificate.pdf"
    for path in paths:
        digest = hashlib.sha256()
        try:
            with path.open("rb") as stream:
                for block in iter(lambda: stream.read(1024 * 1024), b""):
                    digest.update(block)
        except OSError as exc:
            raise ValueError(f"{code} {key} cannot read {path.name}") from exc
        if digest.hexdigest() != expected.get(path.name):
            raise ValueError(f"{code} {key} failed SHA-256 verification for {path.name}")
    return {path: expected[path.name] for path in paths}


def check_distinct(codes, inventory):
    hashes = {digest for code in codes for digest in inventory[code].values()}
    if len(hashes) != 2 * len(codes):
        raise ValueError(f"duplicate file contents for {' '.join(codes)}")


def check_all(manifest):
    # Hash the 84 stock files once, then reuse those verified digests for all pairings.
    inventory = {code: verified_pair(code, manifest) for code in CHOICES}
    valid = rejected = 0
    for codes in product(CHOICES, repeat=2):
        same_name = codes[0][3] == codes[1][3]
        try:
            validate_codes(codes)
        except ValueError:
            if not same_name:
                raise
            rejected += 1
        else:
            if same_name:
                raise ValueError("accepted a same-name family set")
            check_distinct(codes, inventory)
            valid += 1
    if (len(inventory), valid, rejected) != (42, 1512, 252):
        raise ValueError("unexpected stock or family combination counts")
    print(f"SHA-256 verified for all {len(inventory)} MP4/PDF pairs.")
    print(f"{valid} ordered family sets have four distinct files. "
          f"Rejected all {rejected} same-name pairs.")


def main():
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    parser.add_argument("codes", nargs="*", metavar="CODE", help="e.g. WB-11 or WB-11 WB-73")
    parser.add_argument("--check-all", action="store_true", help="verify all stock and family sets")
    args = parser.parse_args()
    if args.check_all and args.codes:
        parser.error("use --check-all without choice codes")
    if not args.check_all:
        try:
            validate_codes(args.codes)
        except ValueError as exc:
            parser.error(str(exc))
    try:
        manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
        if args.check_all:
            check_all(manifest)
            return
        inventory = {code: verified_pair(code, manifest) for code in args.codes}
        check_distinct(args.codes, inventory)
    except (OSError, ValueError) as exc:
        parser.exit(1, f"Inventory check failed. {exc}\n")

    print(f"Expected gift and total | {PLANS[len(args.codes)]}")
    print("Payment status unknown. Independently verify payment before delivery.")
    for code in args.codes:
        name, scene = CHOICES[code]
        video, card = inventory[code]
        print(f"{code} | {name} | {scene} | SHA-256 verified")
        print(f"Video    {video}")
        print(f"PDF card {card}")


if __name__ == "__main__":
    main()
