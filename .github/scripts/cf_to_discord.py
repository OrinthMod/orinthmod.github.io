#!/usr/bin/env python3
"""Post new CurseForge files to #releases and their changelogs to #changelog."""
import html, json, os, re, urllib.request
from pathlib import Path

API = "https://api.curseforge.com/v1"
KEY = os.environ["CF_API_KEY"]
PROJECT = os.environ["CF_PROJECT_ID"]
RELEASES = os.environ["WEBHOOK_RELEASES"]
CHANGELOG = os.environ["WEBHOOK_CHANGELOG"]
STATE = Path(__file__).with_name(f"seen_{PROJECT}.json")
PING = os.environ.get("PING_ROLE_ID", "").strip()  # optional
AGENT = "cf-to-discord/1.0"

def cf(path):
    req = urllib.request.Request(API + path, headers={
        "x-api-key": KEY, "Accept": "application/json", "User-Agent": AGENT})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)["data"]

def post(url, embed):
    message = {"embeds": [embed], "allowed_mentions": {"parse": []}}
    if PING:  # pings only work in "content", not inside an embed
        message["content"] = f"<@&{PING}>"
        message["allowed_mentions"]["roles"] = [PING]
    body = json.dumps(message).encode()
    req = urllib.request.Request(url, data=body, headers={
        "Content-Type": "application/json", "User-Agent": AGENT})
    urllib.request.urlopen(req, timeout=30).close()

def to_markdown(s):
    s = re.sub(r"\s*\n\s*", " ", s)
    s = re.sub(r"<li[^>]*>", "\n- ", s)
    s = re.sub(r"<h[1-6][^>]*>(.*?)</h[1-6]>", r"\n**\1**\n", s)
    s = re.sub(r"<br\s*/?>|</p>|</ul>|</ol>", "\n", s)
    s = html.unescape(re.sub(r"<[^>]+>", "", s))
    return re.sub(r"\n\s*\n+", "\n\n", s).strip()

def main():
    mod = cf(f"/mods/{PROJECT}")
    files = sorted(cf(f"/mods/{PROJECT}/files?pageSize=50"), key=lambda f: f["fileDate"])
    if not STATE.exists():  # first run: remember what exists, post nothing
        STATE.write_text(json.dumps([f["id"] for f in files]))
        print(f"Initialized with {len(files)} existing files.")
        return
    seen = set(json.loads(STATE.read_text()))
    for f in files:
        if f["id"] in seen:
            continue
        url = f"{mod['links']['websiteUrl']}/files/{f['id']}"
        title = f"{mod['name']}: {f['displayName']}"[:256]
        kind = {1: "Release", 2: "Beta", 3: "Alpha"}.get(f["releaseType"], "File")
        notes = to_markdown(cf(f"/mods/{PROJECT}/files/{f['id']}/changelog"))
        if len(notes) > 4000:
            notes = notes[:4000] + "\n..."
        post(RELEASES, {"title": title, "url": url,
                        "description": f"{kind} | {', '.join(f['gameVersions'])}"})
        post(CHANGELOG, {"title": title, "url": url,
                         "description": notes or "No changelog."})
        seen.add(f["id"])
        STATE.write_text(json.dumps(sorted(seen)))
        print("Posted", title)

if __name__ == "__main__":
    main()
