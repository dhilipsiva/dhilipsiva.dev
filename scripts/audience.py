"""Read-only Cloudflare and opt-in daily totals, using the logged-in Wrangler profile."""
import argparse
import csv
import json
import os
import subprocess
from collections import Counter, defaultdict
from datetime import UTC, date, datetime, timedelta
from pathlib import Path
from urllib.request import Request, urlopen

SITE = "dhilipsiva.dev"
CONFIG = Path(__file__).resolve().parents[1] / "counters" / "wrangler.toml"
DAY = timedelta(days=1)
BASELINE = date(2026, 12, 18)  # First whole UTC day after launch.


def wrangler(*args):
    result = subprocess.run(["wrangler", *args, "--json"], capture_output=True, text=True,
                            env={**os.environ, "WRANGLER_SEND_METRICS": "false"}, timeout=90)
    if result.returncode:
        raise SystemExit("Wrangler read failed. Check wrangler whoami and access to D1.")
    return json.loads(result.stdout)


def network(end):
    token = wrangler("auth", "token")["token"]

    def api(path, data=None):
        body = json.dumps(data).encode() if data else None
        request = Request("https://api.cloudflare.com/client/v4/" + path, body, headers={
            "Authorization": "Bearer " + token, "Content-Type": "application/json",
            "User-Agent": "dhilipsiva-site-report/1.0"})
        with urlopen(request, timeout=45) as response:
            result = json.load(response)
        if result.get("errors"):
            raise SystemExit(result["errors"][0]["message"])
        return result

    zone = next(z["id"] for z in api("zones?name=" + SITE)["result"] if z["name"] == SITE)
    start = end - 28 * DAY
    fields = f'''
      httpRequests1dGroups(limit:56,filter:{{date_geq:"{start - 28 * DAY}",date_leq:"{end - DAY}"}}) {{
        dimensions {{date}} uniq {{uniques}} sum {{requests pageViews}}
      }}
      httpRequestsAdaptiveGroups(limit:10000,orderBy:[count_DESC],filter:{{
        datetime_geq:"{start}T00:00:00Z",datetime_lt:"{end}T00:00:00Z",requestSource:"eyeball",
        clientRequestHttpHost:"{SITE}",edgeResponseStatus:200,edgeResponseContentTypeName:"html"
      }}) {{count dimensions {{clientRequestPath verifiedBotCategory}}}}
    '''
    query = 'query { viewer { zones(filter:{zoneTag:"' + zone + '"}) {' + fields + '} } }'
    result = api("graphql", {"query":query})["data"]["viewer"]["zones"][0]
    print("Cloudflare zone traffic · daily unique counts can include automation and repeat days")
    for first in (start - 28 * DAY, start):
        days = [r for r in result["httpRequests1dGroups"]
                if first <= date.fromisoformat(r["dimensions"]["date"]) < first + 28 * DAY]
        mean = sum(r["uniq"]["uniques"] for r in days) / len(days) if days else None
        print(first, "through", first + 27 * DAY, "days", len(days), "average daily uniques",
              round(mean, 1) if mean is not None else "n/a",
              "requests", sum(r["sum"]["requests"] for r in days),
              "page views", sum(r["sum"]["pageViews"] for r in days))

    groups = result["httpRequestsAdaptiveGroups"]
    paths = defaultdict(Counter)
    for group in groups:
        dims = group["dimensions"]
        bucket = "verified" if dims["verifiedBotCategory"] else "other"
        paths[dims["clientRequestPath"]][bucket] += group["count"]
    print("Sampled 200 HTML requests ·", start, "through", end - DAY,
          "· other includes unverified bots", "(truncated)" if len(groups) == 10000 else "")
    print("    Other  Verified  Path")
    for path, counts in sorted(paths.items(), key=lambda pair: -pair[1]["other"])[:20]:
        print(f"{counts['other']:9} {counts['verified']:9}  {path}")
    print("Total by bucket", dict(sum(paths.values(), Counter())))


def period(rows, start, end):
    totals = Counter()
    for row in rows:
        if start <= date.fromisoformat(row["day"]) < end:
            totals[row["event"]] += row["total"]
    return totals


def metrics(totals):
    return {
        "Active browser-days": totals["active"],
        "Engaged browser-days": totals["engaged"],
        "Seven-day return rate": totals["return"] / totals["first"] if totals["first"] else None,
    }


def compare(rows, start, end):
    print("\nOpt-in browser counts only · zero may mean no participation")
    recent = period(rows, end - 28 * DAY, end)
    print("Last 28 complete days", {k:recent[k] for k in
          ("active", "engaged", "first", "demo", "explore", "youtube", "email", "rss")})
    mature = period(rows, end - 35 * DAY, end - 7 * DAY)
    print("Previous 28 mature cohorts · first active", mature["first"], "returned", mature["return"])
    for first in (start, start + 28 * DAY):
        print(first, "through", first + 27 * DAY, "· mature on", first + 35 * DAY)
    if end < start + 63 * DAY:
        print("Comparison pending. Both periods need seven full days for returns.")
        return
    a, b = (metrics(period(rows, first, first + 28 * DAY)) for first in (start, start + 28 * DAY))
    for label, goal in zip(a, (0.25, 0.20, 0.15)):
        delta = b[label] / a[label] - 1 if a[label] and b[label] is not None else None
        def fmt(x):
            return "n/a" if x is None else (f"{x:.1%}" if "rate" in label else str(x))
        print(label, fmt(a[label]), "→", fmt(b[label]),
              f"{delta:+.1%}" if delta is not None else "no relative change available",
              f"(target +{goal:.0%})")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--baseline", type=date.fromisoformat, default=BASELINE)
    parser.add_argument("--search-console", type=Path, help="Optional English Search Console daily Chart.csv")
    args = parser.parse_args()
    today = datetime.now(UTC).date()
    rows = wrangler("d1", "execute", "dhilipsiva-site-counts", "--config", str(CONFIG),
                    "--remote", "--command", "SELECT day, event, total FROM counts ORDER BY day")[0]["results"]
    compare(rows, args.baseline, today)
    if args.search_console:
        with args.search_console.open(encoding="utf-8-sig", newline="") as file:
            days = [r for r in csv.DictReader(file) if today - 28 * DAY <= date.fromisoformat(r["Date"]) < today]
        print("\nSearch Console · available days", len(days))
        for key in ("Clicks", "Impressions"):
            print(key, sum(int(r[key].replace(",", "")) for r in days))
    else:
        print("\nSearch Console data unavailable. Search traffic remains unknown.")
    network(today)


if __name__ == "__main__":
    main()
