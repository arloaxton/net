import json
from datetime import datetime
from pathlib import Path

from mitmproxy import http

OUTPUT_DIR = Path("output")
OUTPUT_DIR.mkdir(exist_ok=True)

SESSION_FILE = OUTPUT_DIR / f"traffic_{datetime.now().strftime('%Y%m%d_%H%M%S')}.jsonl"

SKIP_CONTENT_TYPES = (
    "image/",
    "video/",
    "audio/",
    "font/",
    "application/octet-stream",
    "application/pdf",
    "application/zip",
    "application/x-font",
    "application/vnd.ms-fontobject",
)


def should_skip_body(content_type: str) -> bool:
    ct = content_type.lower()
    return any(ct.startswith(skip) for skip in SKIP_CONTENT_TYPES)


def safe_decode(data: bytes) -> str:
    if not data:
        return ""
    try:
        return data.decode("utf-8", errors="replace")
    except Exception:
        return "[binary]"


class TrafficCapture:
    def __init__(self):
        print(f"[*] Output file: {SESSION_FILE.resolve()}")

    def response(self, flow: http.HTTPFlow):
        content_type = flow.response.headers.get("content-type", "")

        req_body = safe_decode(flow.request.content)

        if should_skip_body(content_type):
            resp_body = f"[skipped: {content_type}]"
        else:
            resp_body = safe_decode(flow.response.content)

        entry = {
            "timestamp": datetime.now().isoformat(),
            "request": {
                "method": flow.request.method,
                "url": flow.request.pretty_url,
                "headers": dict(flow.request.headers),
                "body": req_body,
            },
            "response": {
                "status_code": flow.response.status_code,
                "content_type": content_type,
                "headers": dict(flow.response.headers),
                "body": resp_body,
            },
        }

        with open(SESSION_FILE, "a", encoding="utf-8") as f:
            f.write(json.dumps(entry, ensure_ascii=False) + "\n")

        print(f"  [{flow.response.status_code}] {flow.request.method} {flow.request.pretty_url}")


addons = [TrafficCapture()]
