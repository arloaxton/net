"""
Convert JSONL ke JSON array yang pretty-printed.
Penggunaan: python convert_json.py output/traffic_xxx.jsonl
"""

import json
import sys
from pathlib import Path


def convert(input_path: str):
    src = Path(input_path)
    if not src.exists():
        print(f"File tidak ditemukan: {input_path}")
        sys.exit(1)

    dst = src.with_suffix(".json")

    entries = []
    with open(src, encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if line:
                entries.append(json.loads(line))

    with open(dst, "w", encoding="utf-8") as f:
        json.dump(entries, f, ensure_ascii=False, indent=2)

    print(f"[+] Converted {len(entries)} entries -> {dst}")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        # Cari file JSONL terbaru di folder output/
        output_dir = Path("output")
        files = sorted(output_dir.glob("*.jsonl"), key=lambda f: f.stat().st_mtime)
        if not files:
            print("Tidak ada file JSONL di folder output/")
            print("Penggunaan: python convert_json.py output/traffic_xxx.jsonl")
            sys.exit(1)
        latest = files[-1]
        print(f"[*] Menggunakan file terbaru: {latest}")
        convert(str(latest))
    else:
        convert(sys.argv[1])
