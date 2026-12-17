#!/usr/bin/env python3
"""Build the standalone signed Pocket Rally APK with the Android SDK, offline."""
import argparse
import hashlib
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import xml.etree.ElementTree as ET
import zipfile

ROOT = Path(__file__).resolve().parent
MANIFEST = ROOT / "AndroidManifest.xml"
APP = "jp.farm.pocketrally"
CERT = "08fa5a8075426d7c9cbfefe49c9b5fa2bf00212fa6bb419fb13e0a1a228aef1a"
ANDROID = "{http://schemas.android.com/apk/res/android}"


def run(*args, capture=False):
    return subprocess.run([str(arg) for arg in args], check=True,
                          stdout=subprocess.PIPE if capture else None).stdout


def bundle_game(target, version, code, args):
    from cryptography.hazmat.primitives.serialization import pkcs12
    from cryptography.hazmat.primitives import hashes
    from cryptography.hazmat.primitives.asymmetric import padding
    page = (ROOT.parent / "games/pocket-rally/index.html").read_bytes()
    if len(page) > 4 * 1024 * 1024 or b"pocket-rally:update" not in page or b"farm.pocket-rally.v1" not in page:
        raise ValueError("Check the update button, file size and save format")
    key, cert, _ = pkcs12.load_key_and_certificates(
        args.keystore.read_bytes(), args.password_file.read_bytes().strip())
    if cert.fingerprint(hashes.SHA256()).hex() != CERT:
        raise ValueError("Mismatched certificate")
    digest = hashlib.sha256(page).hexdigest()
    record = f"{APP}\n{code}\n{version}\n{digest}\n".encode("ascii")
    signature = key.sign(record, padding.PKCS1v15(), hashes.SHA256())
    cert.public_key().verify(signature, record, padding.PKCS1v15(), hashes.SHA256())
    index = record + signature.hex().encode("ascii") + b"\n"
    release = ROOT / "release.txt"
    if not release.exists() or release.read_bytes() != index:
        if not args.publish_index:
            raise ValueError("Increment the version and use --publish-index for a new release")
        if release.exists() and int(release.read_bytes().splitlines()[1]) >= code:
            raise ValueError("Increase versionCode before signing new content")
    target.write_bytes(page)
    return index


def main():
    sdk = Path(os.getenv("ANDROID_HOME") or os.getenv("ANDROID_SDK_ROOT") or ".")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--tools", type=Path, default=sdk / "build-tools/35.0.0")
    parser.add_argument("--platform", type=Path, default=sdk / "platforms/android-35/android.jar")
    parser.add_argument("--keystore", type=Path, required=True)
    parser.add_argument("--password-file", type=Path, required=True)
    parser.add_argument("--publish-index", action="store_true")
    parser.add_argument("--out", type=Path, default=ROOT / "out")
    args = parser.parse_args()
    tools, platform = args.tools, args.platform
    for path in [tools / "apksigner", platform, args.keystore, args.password_file]:
        if not path.is_file():
            parser.error(f"Missing {path}")
    if not args.password_file.read_bytes().strip():
        parser.error("Empty password file")
    manifest = ET.parse(MANIFEST).getroot()
    version = manifest.get(ANDROID + "versionName")
    code = int(manifest.get(ANDROID + "versionCode"))
    if manifest.get("package") != APP or code < 10500:
        parser.error("Unexpected package name or version")
    minimum = manifest.find("uses-sdk").get(ANDROID + "minSdkVersion")
    password = args.password_file.resolve()
    certificate = run("keytool", "-exportcert", "-alias", "pocketrally", "-keystore",
                      args.keystore, "-storepass:file", password, capture=True)
    if hashlib.sha256(certificate).hexdigest() != CERT:
        parser.error("Wrong signing key for Pocket Rally")
    with tempfile.TemporaryDirectory(prefix="pocket-rally-") as tmp:
        work = Path(tmp)
        assets, classes, dex = [work / folder for folder in ("assets", "classes", "dex")]
        for folder in (assets, classes, dex):
            folder.mkdir()
        index = bundle_game(assets / "index.html", version, code, args)
        res, apk = work / "resources.zip", work / "base.apk"
        run(tools / "aapt2", "compile", "--dir", ROOT / "res", "-o", res)
        run(tools / "aapt2", "link", "-o", apk, "-I", platform, "--manifest", MANIFEST,
            "-A", assets, res)
        javac = ["javac"] if shutil.which("javac") else ["java", "com.sun.tools.javac.Main"]
        run(*javac, "-encoding", "UTF-8", "-source", 8, "-target", 8, "-Xlint:-options",
            "-bootclasspath", platform, "-d", classes, *sorted((ROOT / "src").rglob("*.java")))
        run(tools / "d8", "--release", "--min-api", minimum, "--lib", platform,
            "--output", dex, *sorted(classes.rglob("*.class")))
        with zipfile.ZipFile(apk, "a") as archive:
            archive.write(dex / "classes.dex", "classes.dex", compress_type=zipfile.ZIP_DEFLATED)
        aligned, signed = work / "aligned.apk", work / "signed.apk"
        run(tools / "zipalign", "-f", "4", apk, aligned)
        run(tools / "apksigner", "sign", "--ks", args.keystore, "--ks-key-alias", "pocketrally",
            "--ks-pass", "file:" + str(password), "--v1-signing-enabled", "true",
            "--v2-signing-enabled", "true", "--v3-signing-enabled", "true",
            "--v4-signing-enabled", "false", "--out", signed, aligned)
        log = run(tools / "apksigner", "verify", "--verbose", "--print-certs", signed, capture=True).decode()
        print(log, end="")
        if CERT not in log:
            raise ValueError("Incorrect signing certificate")
        run(tools / "zipalign", "-c", "4", signed)
        info = run(tools / "aapt2", "dump", "badging", signed, capture=True).decode()
        for tag in (f"package: name='{APP}'", f"versionCode='{code}'", f"versionName='{version}'",
                    f"launchable-activity: name='{APP}.MainActivity'"):
            if tag not in info:
                raise ValueError(f"Missing {tag}")
        if [line for line in info.splitlines() if line.startswith("uses-permission:")] != [
                "uses-permission: name='android.permission.INTERNET'"]:
            raise ValueError("Unexpected Android permission")
        with zipfile.ZipFile(signed) as archive:
            if archive.testzip() or archive.read("assets/index.html") != (assets / "index.html").read_bytes():
                raise ValueError("Damaged assets")
            if [s for s in archive.namelist() if s.startswith("assets/")] != ["assets/index.html"]:
                raise ValueError("Only the standalone game may be bundled")
        tests = work / "tests"
        tests.mkdir()
        (work / "release.txt").write_bytes(index)
        run(*javac, "-d", tests, "-encoding", "UTF-8", ROOT / "test/ReleaseTest.java",
            ROOT / "src/jp/farm/pocketrally/Release.java")
        run("java", "-cp", tests, APP + ".ReleaseTest", signed, work / "release.txt", code, version)
        args.out.mkdir(parents=True, exist_ok=True)
        result = args.out / f"PocketRally_{version}.apk"
        shutil.copyfile(signed, result)
        if args.publish_index:
            (ROOT / "release.txt").write_bytes(index)
        print(hashlib.sha256(result.read_bytes()).hexdigest(), result)


if __name__ == "__main__":
    main()
