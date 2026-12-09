"""Download immutable OpenFootball snapshots; verify every byte before use."""
import hashlib
import json
from pathlib import Path
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / 'data/manifest.json'


def download():
    manifest = json.loads(MANIFEST.read_text())
    for item in manifest['files']:
        path = ROOT / item['path']
        if not path.exists():
            content = urlopen(item['url'], timeout=60).read()
            if hashlib.sha256(content).hexdigest() != item['sha256']:
                raise ValueError(f"Source checksum mismatch: {item['path']}")
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(content)
        if hashlib.sha256(path.read_bytes()).hexdigest() != item['sha256']:
            raise ValueError(f"Cached checksum mismatch: {path}; remove and download again")
        print(f"Verified {item['path']}")


if __name__ == '__main__':
    download()
