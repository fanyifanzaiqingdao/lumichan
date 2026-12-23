# Loading optimization — 2026-11-23

Baseline: 5084154. Target: test.lumichan.com.cn.

- Defer conversation code until the first chat-launcher click. No chat requests before opening; existing session, consent and handoff behavior retained.
- Generate 800px WebP derivatives for known bundled photos. `scripts/optimize-mobile-images.py` requires Pillow. Custom uploads are not rewritten; explicitly configured mobile photos take priority. Desktop keeps its original sources. Derivatives add deployment files but reduce phone downloads.
- Remove the nested homepage `<picture>` so the browser reliably chooses its mobile source.
- Replace the truncated Newsreader TTF (invalid table offsets beyond file end) with a valid local WOFF2, weight 400 / optical size 32. Latin and Latin Extended subset. Source: https://github.com/google/fonts/tree/main/ofl/newsreader ; SIL OFL retained beside the font. Non-Latin text continues to use fallback fonts.

## Measured comparison

Headless installed Chrome, production staging builds served locally with gzip, cache disabled, 150ms network latency and 750,000 bytes/s download; 390 or 1440 CSS px, DPR 2. One cold run each, API seed fixtures; numbers are diagnostics, not guaranteed real-user timings.

| Measure | Before | After |
| --- | ---: | ---: |
| Initial compressed JS | 141,810 B | 94,748 B |
| Phone resource transfer (initial observation window) | 1,180,171 B | 742,208 B |
| Phone LCP | 1,384 ms | 972 ms |
| Desktop LCP | 1,356 ms | 1,284 ms |

Chat open/close/reopen passed. Phone home, Services, Journeys, About and Chinese home had no horizontal overflow. Font status changed from error to loaded.

The live site's sampled public content APIs were already gzip compressed, about 3–7 KB each; the page renders seed content without blocking on them. Sample first-byte latency was around 1.9 seconds including connection overhead. Client file reductions do not eliminate server/network latency. No server security, database, CMS freshness or cache rules were weakened.
