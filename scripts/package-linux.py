"""Package the offline Naffidh editor for browsers and Debian desktops."""

import argparse
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "build/web"
NAME = "naffidh"
VERSION = json.loads((ROOT / "package.json").read_text())["version"]
CHANNEL = "preview1"
FILES = (
    "index.html",
    "studio.css",
    "naffidh.js",
    "naffidh.svg",
    "LICENSE.txt",
    "preact-LICENSE.txt",
    "fonts/Cairo-arabic.woff2",
    "fonts/Cairo-latin.woff2",
    "fonts/OFL.txt",
)
DESKTOP = """[Desktop Entry]
Type=Application
Name=Naffidh
Name[ar]=نَفِّذْ
GenericName=Flowchart and pseudocode editor
GenericName[ar]=مُحَرِّرُ الْمُخَطَّطَاتِ وَالْخَوَارِزْمِيَّاتِ
Comment=Edit and run algorithms offline in your browser
Comment[ar]=حَرِّرِ الْخَوَارِزْمِيَّاتِ وَنَفِّذْهَا فِي مُتَصَفِّحِكَ دُونَ إِنْتَرْنِت
Icon=naffidh
Exec=xdg-open file:///usr/share/naffidh/index.html
Terminal=false
Categories=Education;ComputerScience;
"""


def write(path, text):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")
    path.chmod(0o644)


def package(out, stage):
    out.mkdir(parents=True, exist_ok=True)
    app = stage / "usr/share" / NAME
    # GitHub replaces '~' with '.' in asset names. Keep '~' in the control
    # file so dpkg orders this preview before the final release.
    deb = out / f"{NAME}_{VERSION}.{CHANNEL}-1_all.deb"
    portable = out / f"{NAME}-{VERSION}-portable.zip"
    actual = {p.relative_to(WEB).as_posix() for p in WEB.rglob("*") if p.is_file()}
    if actual != set(FILES):
        raise ValueError(
            f"Review web package contents: {actual.symmetric_difference(FILES)}"
        )
    for filename in FILES:
        dest = app / filename
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(WEB / filename, dest)
        dest.chmod(0o644)
    write(stage / f"usr/share/applications/{NAME}.desktop", DESKTOP)
    write(
        stage / f"usr/share/icons/hicolor/scalable/apps/{NAME}.svg",
        (WEB / "naffidh.svg").read_text(encoding="utf-8"),
    )
    write(
        stage / f"usr/share/doc/{NAME}/copyright",
        (WEB / "LICENSE.txt").read_text(encoding="utf-8")
        + "\nPreact: see /usr/share/naffidh/preact-LICENSE.txt\n"
        "Cairo: see /usr/share/naffidh/fonts/OFL.txt\n",
    )
    size = sum(
        (p.stat().st_size + 1023) // 1024 for p in stage.rglob("*") if p.is_file()
    )
    write(
        stage / "DEBIAN/control",
        f"""Package: {NAME}
Version: {VERSION}~{CHANNEL}-1
Architecture: all
Section: education
Priority: optional
Maintainer: nexus-scholar <233639653+nexus-scholar@users.noreply.github.com>
Homepage: https://github.com/nexus-scholar/naffidh
Installed-Size: {size}
Depends: xdg-utils
Description: Offline flowchart and pseudocode editor (public preview)
 The desktop entry opens the local application in the default browser.
 Requires a modern graphical web browser with JavaScript enabled.
""",
    )
    for folder in [stage, *stage.rglob("*")]:
        if folder.is_dir():
            folder.chmod(0o755)
    subprocess.run(
        ["dpkg-deb", "--root-owner-group", "-Zxz", "--build", stage, deb], check=True
    )
    with zipfile.ZipFile(portable, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        for filename in FILES:
            archive.write(app / filename, filename)

    # Inspect the actual archives, keeping an unpacked copy for offline tests.
    review = ROOT / "build/qa/archives"
    for folder in (review / "deb", review / "portable"):
        if folder.exists():
            shutil.rmtree(folder)
        folder.mkdir(parents=True)
    subprocess.run(["dpkg-deb", "-x", deb, review / "deb"], check=True)
    with zipfile.ZipFile(portable) as archive:
        archive.extractall(review / "portable")
    for folder in [review / "deb/usr/share" / NAME, review / "portable"]:
        for filename in FILES:
            if (folder / filename).read_bytes() != (WEB / filename).read_bytes():
                raise ValueError(f"Unpacked file differs: {folder / filename}")
    write(
        out / "SHA256SUMS",
        "".join(
            f"{hashlib.sha256(p.read_bytes()).hexdigest()}  {p.name}\n"
            for p in [deb, portable]
        ),
    )
    print(f"Verified both archives against {WEB}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, default=ROOT / "dist" / f"v{VERSION}")
    args = parser.parse_args()
    with tempfile.TemporaryDirectory(prefix="studio-deb-") as temp:
        package(args.out.resolve(), Path(temp))
