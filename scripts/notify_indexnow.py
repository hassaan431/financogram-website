import json
from pathlib import Path
import subprocess
import sys
from urllib.parse import unquote, urlsplit
from urllib.request import Request, urlopen
from xml.etree import ElementTree


HOST = "financo-gram.vercel.app"
ORIGIN = f"https://{HOST}"
KEY_FILE = Path("5f39497e54e48bb909bde43f44ff551a.txt")
ENDPOINT = "https://www.bing.com/indexnow"


def sitemap_urls(xml):
    return {
        node.text.strip()
        for node in ElementTree.fromstring(xml).findall("{*}url/{*}loc")
        if node.text
    }


def urls_to_submit(urls, previous_sha):
    if not previous_sha:
        return urls

    previous_sitemap = subprocess.run(
        ["git", "show", f"{previous_sha}:sitemap.xml"],
        capture_output=True,
        check=False,
    )
    if previous_sitemap.returncode:
        return urls

    changed_files = set(subprocess.check_output(
        ["git", "diff", "--name-only", "-z", previous_sha, "HEAD"], text=True,
    ).split("\0"))
    changed_urls = {
        url for url in urls
        if (unquote(urlsplit(url).path).lstrip("/") or "index.html") in changed_files
    }
    return (urls - sitemap_urls(previous_sitemap.stdout)) | changed_urls


def notify(previous_sha):
    key = KEY_FILE.read_text(encoding="utf-8").strip()
    if key != KEY_FILE.stem:
        raise ValueError("The IndexNow key must match the filename.")

    urls = sitemap_urls(Path("sitemap.xml").read_bytes())
    if not urls or any(
        (urlsplit(url).scheme, urlsplit(url).netloc) != ("https", HOST)
        for url in urls
    ):
        raise ValueError(f"The sitemap must list HTTPS URLs on {HOST}.")

    # Check production before even a no-op run can become the comparison point.
    key_location = f"{ORIGIN}/{KEY_FILE.name}"
    with urlopen(key_location, timeout=20) as response:
        if response.read().decode("utf-8").strip() != key:
            raise ValueError("The IndexNow key file on production does not match.")
    with urlopen(f"{ORIGIN}/sitemap.xml", timeout=20) as response:
        if sitemap_urls(response.read()) != urls:
            raise ValueError("The production sitemap differs from this deployment.")

    selected = sorted(urls_to_submit(urls, previous_sha))
    if not selected:
        print("No new or modified sitemap URLs.")
        return

    for start in range(0, len(selected), 10000):
        batch = selected[start:start + 10000]
        request = Request(
            ENDPOINT,
            data=json.dumps({
                "host": HOST,
                "key": key,
                "keyLocation": key_location,
                "urlList": batch,
            }).encode("utf-8"),
            headers={"Content-Type": "application/json; charset=utf-8"},
        )
        with urlopen(request, timeout=20) as response:
            if response.status not in (200, 202):
                raise RuntimeError(f"Unexpected IndexNow response: HTTP {response.status}")
            print(f"IndexNow received {len(batch)} URL(s), HTTP {response.status}.")


if __name__ == "__main__":
    notify(sys.argv[1] if len(sys.argv) > 1 else "")
