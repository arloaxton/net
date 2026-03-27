"""
Traffic Capture Tool
====================
Menjalankan mitmproxy sebagai proxy, membuka Chrome secara otomatis,
dan menyimpan semua traffic HTTP/HTTPS ke file JSONL.

Penggunaan:
    python run.py

Pertama kali:
    - Script akan install certificate mitmproxy ke Windows cert store
    - Butuh dijalankan sebagai Administrator sekali saja

Setelah itu:
    - Jalankan biasa, Chrome akan terbuka otomatis
    - Semua traffic tersimpan di folder output/
    - Tekan Ctrl+C untuk stop
"""

import os
import subprocess
import sys
import time
from pathlib import Path

PROXY_HOST = "127.0.0.1"
PROXY_PORT = 8080

MITMPROXY_CERT_DIR = Path.home() / ".mitmproxy"
CERT_PEM = MITMPROXY_CERT_DIR / "mitmproxy-ca-cert.pem"
CERT_P12 = MITMPROXY_CERT_DIR / "mitmproxy-ca-cert.p12"

CHROME_PATHS = [
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    r"C:\Users\{username}\AppData\Local\Google\Chrome\Application\chrome.exe",
]

CHROME_PROFILE_DIR = Path.cwd() / "chrome_profile"


def find_chrome() -> str | None:
    username = os.environ.get("USERNAME", "")
    paths = [p.replace("{username}", username) for p in CHROME_PATHS]
    for path in paths:
        if os.path.exists(path):
            return path
    # Coba via where command
    try:
        result = subprocess.run(
            ["where", "chrome"], capture_output=True, text=True, shell=True
        )
        if result.returncode == 0:
            return result.stdout.strip().splitlines()[0]
    except Exception:
        pass
    return None


def generate_cert():
    """Jalankan mitmproxy sebentar untuk generate cert."""
    print("[*] Generating mitmproxy certificate...")
    proc = subprocess.Popen(
        ["mitmdump", "--quiet", "-p", str(PROXY_PORT)],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    time.sleep(3)
    proc.terminate()
    proc.wait()


def is_cert_installed() -> bool:
    try:
        result = subprocess.run(
            ["certutil", "-verifystore", "Root", "mitmproxy"],
            capture_output=True,
            text=True,
            shell=True,
        )
        return "mitmproxy" in result.stdout.lower()
    except Exception:
        return False


def install_cert() -> bool:
    if not CERT_PEM.exists():
        print("[!] Certificate belum ada, generate dulu...")
        generate_cert()

    if not CERT_PEM.exists():
        print("[!] Gagal generate certificate. Pastikan mitmproxy sudah terinstall.")
        return False

    print("[*] Install certificate ke Windows cert store (butuh Administrator)...")
    result = subprocess.run(
        ["certutil", "-addstore", "-f", "Root", str(CERT_PEM)],
        capture_output=True,
        text=True,
        shell=True,
    )

    if result.returncode == 0:
        print("[+] Certificate berhasil di-install!")
        return True
    else:
        print(f"[!] Gagal install certificate.")
        print(f"    Error: {result.stderr.strip()}")
        print()
        print("    Solusi: Jalankan script ini sebagai Administrator:")
        print("    Klik kanan Command Prompt -> Run as Administrator")
        print(f"    Atau install manual: certutil -addstore Root \"{CERT_PEM}\"")
        return False


def open_chrome():
    chrome_path = find_chrome()
    if not chrome_path:
        print("[!] Chrome tidak ditemukan di lokasi default.")
        print("    Pastikan Chrome sudah terinstall di Windows.")
        sys.exit(1)

    print(f"[*] Membuka Chrome: {chrome_path}")
    CHROME_PROFILE_DIR.mkdir(exist_ok=True)

    subprocess.Popen(
        [
            chrome_path,
            f"--proxy-server=http://{PROXY_HOST}:{PROXY_PORT}",
            f"--user-data-dir={CHROME_PROFILE_DIR}",
            "--no-first-run",
            "--no-default-browser-check",
            "--disable-sync",
        ]
    )
    print("[+] Chrome terbuka dengan proxy settings aktif")


def run_proxy():
    print(f"[*] Menjalankan mitmproxy di port {PROXY_PORT}...")
    subprocess.run(
        [
            "mitmdump",
            "-p", str(PROXY_PORT),
            "-s", "addon.py",
            "--set", "connection_strategy=lazy",
        ]
    )


def main():
    print("=" * 50)
    print("  Traffic Capture Tool")
    print("=" * 50)
    print()

    # Pastikan addon.py ada
    if not Path("addon.py").exists():
        print("[!] addon.py tidak ditemukan. Pastikan dijalankan dari folder yang benar.")
        sys.exit(1)

    # Generate cert jika belum ada
    if not CERT_PEM.exists():
        generate_cert()

    # Install cert jika belum
    if not is_cert_installed():
        print("[*] Certificate mitmproxy belum terinstall di sistem.")
        success = install_cert()
        if not success:
            print()
            print("[!] Lanjut tanpa install cert. HTTPS mungkin tidak ter-capture dengan benar.")
            print("    Install cert manual dan jalankan ulang untuk hasil optimal.")
            print()
    else:
        print("[+] Certificate sudah terinstall.")

    # Buka Chrome
    open_chrome()
    print()
    print("[*] Capturing traffic... Tekan Ctrl+C untuk stop.")
    print("[*] Semua traffic tersimpan di folder: output/")
    print()

    try:
        run_proxy()
    except KeyboardInterrupt:
        print()
        print("[*] Stopped. Cek folder output/ untuk hasil capture.")


if __name__ == "__main__":
    main()
