# Photo, fonts and icon provenance

**PASS for documented licensing, delivery and sampled layouts.** The sole editorial image is a photograph of wrapped presents from 2016 credited to Kari Shea. The [Wikimedia Commons file record](https://commons.wikimedia.org/wiki/File:Kari_Shea_2016-12-19_(Unsplash_VfWkdMue5Jc).jpg) identifies the Unsplash work and labels the file [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The file-specific permission was checked before reuse. Provenance rests on that publication record and visual inspection. No generated artwork, paid imagery or user uploads were used.

The [original JPEG](https://upload.wikimedia.org/wikipedia/commons/5/54/Kari_Shea_2016-12-19_%28Unsplash_VfWkdMue5Jc%29.jpg) measures 4787 × 3191. Its SHA-256 is d14c2ea8e9651f45c728ab68f268e4e9c71ae5035aedff7da81f1bba36dbea6b. Local delivery derivatives use WebP quality 83 with metadata stripped.

|Asset|Bytes|SHA-256|
|---|---:|---|
|public/winter-720.webp|53562|9a2f3240ee27c14e1ca7b3e5765b2ec002cc16570b1fafb70865388155b505dc|
|public/winter-1440.webp|120944|b9de69bfe4811df39ca03f0e31a56655fa206f0a7ff09a98d9441e80621f7298|

src/Present.tsx uses srcSet, sizes, explicit dimensions, a descriptive alt and high priority for the above-the-fold image. No offscreen photos need lazy loading. CSS crops with object-fit without stretching. Chromium checked image decoding and natural dimensions. [Desktop](evidence/desktop.png) and [mobile](evidence/mobile.png) show the crop. No external image request is necessary.

DM Sans and Fraunces ship locally via Fontsource under SIL OFL 1.1. Lucide supplies inline interface icons. License texts are in public/THIRD-PARTY.txt. Refresh those notices when changing dependencies.
