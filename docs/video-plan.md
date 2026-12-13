# Video hosting and protection plan

Decided on 13 Dec 2026. Nothing here is built yet except the watermark.

## Phone app (App Store and Play Store, later)

- Videos are stored on our own backend storage (for example Cloudflare R2, which has no download fees).
- Each video is converted to HLS (short chunks) and encrypted with AES-128.
- The app only gets the key from our API when the student is logged in, owns the collection, and their access year has not ended.
- Playback links are signed and expire after a few minutes.
- The app blocks screenshots and screen recording (Android FLAG_SECURE; on iOS, hide the video while the screen is being captured).
- **Offline downloads (app only):** files are saved in the app's private storage, encrypted with a key tied to the student and the device. They can't be opened outside the app. They stop playing when access ends, or after about 30 days without going online.
- Known limit: a rooted or jailbroken phone with technical skill could still extract a video. This is acceptable for now.

## Website (PC and laptop)

- **Later: VdoCipher with DRM (Widevine and FairPlay).** It blocks downloads and most screen recorders in browsers.
  - Plans start at about $149 a year for roughly 1 TB of viewing. There is a 30-day free trial.
  - Only web viewing counts toward VdoCipher usage, because the app streams from our own storage.
  - Before paying, ask VdoCipher sales to confirm the details.
- Until then, the website uses the current HLS player.

## Watermark

- The Malazim logo and the word "Malazim" sit at the bottom right of the video at 50% opacity. They move up when the controls show.
- There is no floating username or phone watermark (decided against).

## Uploads

- Each lesson is uploaded once from the teacher dashboard. The backend sends it to our storage for the app and to VdoCipher for the website, once VdoCipher is added.

## Access rules (built)

- A purchase gives one year of access from the payment date.
- Students can extend at any time after buying, as often as they want, for 20% of the price. Each extension adds a year to the current end date.
- After expiry, renewing also costs 20%, and their progress is kept.
