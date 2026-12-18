# Performance and accessibility

One isolated loopback sample on Linux, with no network shaping. The HTTP timings are from a separate uninstrumented pytest run, measured from sending the request through reading and parsing JSON, including connection overhead. This mixes success and intentional error paths. Percentiles use nearest-rank p95.

|Measurement|Observed|
|---|---|
|Chromium Vite landing navigation, loadEventEnd|1395.5 ms|
|All 182 loopback requests|Median 1.33 ms, p95 49.18 ms|
|156 application requests excluding development authentication|Median 1.30 ms, p95 6.70 ms|
|22 login and registration requests including rejected inputs|Median 44.55 ms, p95 59.85 ms|
|Production JavaScript|416.99 kB raw, 128.32 kB gzip|
|Production CSS|13.38 kB raw, 4.20 kB gzip|
|Largest sampled sum of non-input layout shifts on one document|0.094 rounded|
|Main browser workflow|154 API responses, including expected 400, 409 and two 404s. No unexpected console or page errors recorded|

These snapshots do not measure a production SLO, field CLS, concurrent throughput or an improvement over a prior build. The dashboard reads up to 21 pointers and at most 20 events per page. Event mutations trigger a follow-up detail fetch and the organizer roster uses batch reads. This favors freshness, with potential read costs for large groups. No deployed Lambda latency, database tracing or React profiler measurement was available.

## Accessibility

axe-core scanned 16 sampled states at the narrow viewport using WCAG 2.0 and 2.1 A/AA tags. No rule violations were reported in those scans. Direct testing identified an unnamed confirmation dialog outside the sampled rules. The fix was verified by accessible name. Tab produced a visible focus outline on the first link. Escape dismissed the modal. Native validity, label lookup, status and alert messaging were exercised. Reduced motion was enabled for local workflow automation. No manual screen-reader, exhaustive contrast review or assistive-device certification was performed.

See [browser measurements](evidence/browser.json) and [HTTP timing rows](evidence/http.json).
