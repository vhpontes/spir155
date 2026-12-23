#!/usr/bin/env python3
"""
Baixa imagens de dominio publico / CC do Wikimedia Commons para o SPIR155
(M-Labs • Powered by MANATA + Gemini).
"""
import argparse
import json
import time
import urllib.parse
import urllib.request
from pathlib import Path

API_URL = "https://commons.wikimedia.org/w/api.php"
USER_AGENT = "SPIR155-MLabs/1.0 (https://github.com/vhpontes/spir155)"
ALLOWED_LICENSES = ("cc-by", "cc-by-sa", "cc0", "pd", "public domain")


def http_get_json(params: dict) -> dict:
    url = f"{API_URL}?{urllib.parse.urlencode(params)}"
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=25) as resp:
        return json.loads(resp.read().decode("utf-8"))


def download_file(url: str, dest: Path) -> None:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=45) as resp:
        dest.write_bytes(resp.read())


def search_scene_image(scene_num: int) -> dict | None:
    query = f'"Trajan\'s Column" scene {scene_num}'
    data = http_get_json({
        "action": "query",
        "format": "json",
        "generator": "search",
        "gsrnamespace": 6,
        "gsrsearch": query,
        "gsrlimit": 5,
        "prop": "imageinfo",
        "iiprop": "url|extmetadata|mime",
        "iiurlwidth": 1280,
    })
    pages = (data.get("query") or {}).get("pages") or {}
    for page in pages.values():
        info = (page.get("imageinfo") or [{}])[0]
        if info.get("mime", "") not in ("image/jpeg", "image/png", "image/webp"):
            continue
        meta = info.get("extmetadata") or {}
        lic_short = (meta.get("LicenseShortName") or {}).get("value", "").lower()
        if ALLOWED_LICENSES and not any(tok in lic_short for tok in ALLOWED_LICENSES):
            continue
        return {
            "title": page.get("title"),
            "url": info.get("thumburl") or info.get("url"),
            "license": (meta.get("LicenseShortName") or {}).get("value", ""),
            "artist": (meta.get("Artist") or {}).get("value", ""),
        }
    return None


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", default="images/scenes")
    parser.add_argument("--scenes", default="")
    parser.add_argument("--delay", type=float, default=1.2)
    args = parser.parse_args()

    out_dir = Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)
    nums = [int(x) for x in args.scenes.split(",") if x.strip()] if args.scenes.strip() else list(range(1, 156))

    manifest = {}
    for n in nums:
        key = f"{n:03d}"
        dest = out_dir / f"scene_{key}.jpg"
        try:
            hit = search_scene_image(n)
            if not hit or not hit["url"]:
                manifest[key] = {"status": "not_found"}
                print(f"[{key}] sem resultado livre")
            else:
                download_file(hit["url"], dest)
                manifest[key] = {"status": "ok", "file": str(dest), **hit}
                print(f"[{key}] baixado -> {dest.name} ({hit['license']})")
        except Exception as exc:
            manifest[key] = {"status": "error", "error": str(exc)}
            print(f"[{key}] erro: {exc}")
        time.sleep(args.delay)

    (out_dir / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Manifesto salvo em {out_dir / 'manifest.json'}")


if __name__ == "__main__":
    main()
