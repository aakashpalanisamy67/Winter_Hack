# Responsive verification

Playwright exercised Chromium on Linux using CSS viewport dimensions. The larger workflow resized 16 real interface states through nine widths. A separate production-build script resized the four cloud-only forms. Local checks examined root width, control bounds and broken image elements. The cloud form check measured document width. Physical touch devices and mobile system keyboards were not used.

|Viewport|16 local state checks|4 cloud form layout checks|
|---|---|---|
|1920 × 1080|PASS|PASS|
|1440 × 900|PASS|PASS|
|1366 × 768|PASS|PASS|
|1024 × 768|PASS|PASS|
|768 × 1024|PASS|PASS|
|430 × 932|PASS|PASS|
|390 × 844|PASS|PASS|
|375 × 812|PASS|PASS|
|320 × 568|PASS|PASS|

The 144 local checks cover home, login, registration, empty dashboard, creation, edit, preview, participant event, join, wishlist, roster, dialog, reveal, completed event, profile and request failure. No overflow above one CSS pixel or broken image was detected. The hero is a self-hosted responsive WebP photograph. The 36 additional checks cover request reset, new password, verification and resend.

The complementary interaction script also used 1440 × 950, 820 × 980 and 390 × 844. It followed section links and exercised scrolling, membership and controls. Buttons, selects, modal dismissal and profile disclosure were operated across the suite. Resizing a view does not mean every action was repeated at that width.

[Desktop](evidence/desktop.png) · [320 px](evidence/mobile.png) · [Measured states](evidence/browser.json)

An additional nine document-width checks passed for the dashboard with 20 loaded cards and a paging action. [Creation on mobile](evidence/create-mobile.png) · [Creation on desktop](evidence/create.png)
