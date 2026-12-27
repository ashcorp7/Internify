#!/usr/bin/env python3
"""Package any Internify QBank folder (index.json + questions/*.json + pyq/*.json + optional images/)
into a single sellable .zip pack that works in both the Internify website and Android app.

Usage:
  python3 build_qbank_pack.py /path/to/qbank --name "Complete MBBS QBank" --id mbbs-full --version 1.0 --out mbbs-qbank-pack.zip
"""
import argparse
import json
import os
import zipfile


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("src_dir", help="Folder containing index.json and/or questions/*.json, pyq/*.json")
    ap.add_argument("--name", required=True, help="Display name shown in Internify")
    ap.add_argument("--id", default="", help="Stable pack ID (defaults to slugified name)")
    ap.add_argument("--version", default="1.0")
    ap.add_argument("--description", default="")
    ap.add_argument("--author", default="AshCorp")
    ap.add_argument("--out", required=True, help="Output .zip file path")
    args = ap.parse_args()

    pack_id = args.id or "".join(c if c.isalnum() else "-" for c in args.name.lower()).strip("-")
    meta = {
        "id": pack_id,
        "name": args.name,
        "version": args.version,
        "description": args.description,
        "author": args.author,
    }

    count = 0
    with zipfile.ZipFile(args.out, "w", zipfile.ZIP_DEFLATED, compresslevel=6) as z:
        z.writestr("pack.json", json.dumps(meta, ensure_ascii=False, indent=2))
        for root, _, files in os.walk(args.src_dir):
            for fn in sorted(files):
                if fn in ("pack.json", "manifest.json", ".DS_Store"):
                    continue
                fp = os.path.join(root, fn)
                arc = os.path.relpath(fp, args.src_dir).replace(os.sep, "/")
                z.write(fp, arc)
                count += 1

    size_mb = os.path.getsize(args.out) / (1024 * 1024)
    print(f"Built {args.out} ({count} files + pack.json, {size_mb:.2f} MB) with id={pack_id}")


if __name__ == "__main__":
    main()
