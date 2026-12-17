# Discovery, publishing and measurement

The GitHub Pages workflow publishes the `source` branch. It builds the apps, runs Zola, adds shared navigation, then generates the public index, Updates feed, social images and favicon. The Cloudflare Worker serves only `https://dhilipsiva.dev/_counts`. Worker releases are independent of Pages.

## Publish an update

1. Add a dated entry at the top of `data/updates.toml` linking to the canonical path. Each combination of date and path identifies one feed entry. The homepage, Updates, all-updates RSS and monthly draft use that list. The existing Musings and tag feeds still publish automatically.
2. For related reading, add a path and one or more destination and label pairs in `data/reading.json`. A lesson uses the same number for its weight and extra number and includes its verified video URL.
3. Prepare a monthly draft with `python3 scripts/discovery.py --digest 2026-12`. Review the copy separately. The command only prints Markdown. Leave `extra.buttondown` empty until the owner has verified the hosted signup URL, confirmation email, double opt-in and unsubscribe flow. The site never collects addresses for the digest.

## Preview a release

Use Zola 0.22.1, Python 3.11+, Node 22.13+ and Chrome. Set CHROME_PATH if Chrome is outside /usr/bin. The partial build tolerates missing external app bundles. The CI build requires them all.

```sh
npm ci --ignore-scripts --no-audit
zola build
python3 scripts/gen_llms_txt.py
python3 scripts/inject_nav.py
python3 scripts/discovery.py --partial
node --test tests/counts.test.mjs
node tests/discovery.cjs
```

Search loads its static JSON only on the search page. It reads rendered public content and titles, with only public descriptions for private apps. Search terms, saved pages and reading positions stay in the browser. Navigation, reading recommendations, RSS and the site index work with JavaScript disabled.

## Read the results

Run `python3 scripts/audience.py` with a signed-in Wrangler profile. Add `--search-console /path/to/Chart.csv` for a local English-language daily Search Console export. Search Console is an independent source of search clicks and impressions. Missing referrers do not establish zero search traffic.

Cloudflare daily uniques count the zone and may include automation. Daily counts cannot be added up to get distinct monthly visitors. The report also splits recent sampled HTML requests by verified bot category. Other requests still include unknown bots. Recent per-path detail expires, so save periodic reports outside the website repository if a historical breakdown is needed.

First-party measurement is voluntary. It can be affected by low participation, device changes, blocked requests, cleared browser storage and fabricated events. The counter table stores only UTC day, event name and total. It has no public read endpoint. The Worker does not log request data. As with ordinary page requests, the hosting provider processes network traffic.

- Active means a participating browser spent ten focused seconds on a public page or used a counted link that UTC day.
- Engaged means sixty focused seconds on one reading page or two distinct qualifying reads that UTC day. Each browser counts at most once per day under normal storage conditions.
- First counts the initial active day. Return counts once on day one through seven and is credited to the first day. The rate uses mature first-day cohorts. Turning off counts clears the local measurement state.
- Explore, demo, RSS, YouTube and email count clicks. Clicks do not confirm subscriptions, plays or demo completion.

The first full 28-day baseline starts 18 December 2026. The next 28 days start 15 January 2027. Both return windows mature on 19 February 2027 UTC. The comparison reports relative targets of +25% active browser-days, +20% engaged browser-days and +15% seven-day return rate. Report participation alongside the results. Use `--baseline YYYY-MM-DD` to compare another pair of consecutive windows.

## Update the counter

```sh
wrangler d1 execute dhilipsiva-site-counts --config counters/wrangler.toml --remote --file counters/schema.sql
wrangler deploy --config counters/wrangler.toml
```

The table creation is idempotent. Keep the route exact, observability disabled and the database binding private. Test changes against the local SQLite schema. No site-wide Worker or new DNS entry is needed.
