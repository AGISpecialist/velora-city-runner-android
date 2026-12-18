# Velora City Runner v3.0 (real 3D)

Original 3-lane endless runner for Google Play. Adult courier delivering energy cores
across an elevated neon rail network, chased by a security drone. Signature mechanic:
**Pulse Shift** — collect cores, slow time, phase through one obstacle for combo score.

- Package: `com.agispecialist.velora.cityrunner` · versionName 3.0 · versionCode 3
- targetSdk 36 (Android 16, required for new Play submissions in Dec 2026), minSdk 24
- Modes: Endless, City Tour (12 stations, stars), Daily Trial (date-seeded, medals)
- 4 districts, 4 runners, 3 trails, 8 missions, power-ups, upgrades, daily reward, revive
- English + Bangla UI, synthesized music/SFX, fully offline
- v3 monetization: **no ads, no IAP, no internet permission, no data collection**

## Build
Requires the local toolchain in `~/workspace/apk-build/tools`
(JDK 17, SDK 36 platform + build-tools 36.1, bundletool 1.18.1).
```
./build.sh
```
Outputs signed `Velora-City-Runner-v3.0.apk` (phone test) and
`Velora-City-Runner-v3.0.aab` (Play upload) into
`~/workspace/goals/play-store-endless-runner-game/files/`.

Game logic/UI: `app/src/main/assets/index.html`. Real 3D renderer: `app/src/main/assets/render3d.js`
(Three.js r160 bundled locally in `three.min.js`, MIT licence in `THREE-LICENSE.txt`; no CDN at runtime).
v2 replaced v1 pseudo-3D canvas with a true 3D scene: articulated courier, 3D trains/track/city,
lighting + shadows, fog, camera work, animated UI transitions, adaptive quality for low-end phones.
v1 source is kept in `v1-backup-app/` + `v1-backup-build.sh` (not in the source zip).
Android shell: `app/src/main/java/.../MainActivity.java` (offline WebView, no network).
Art generator: `tools_make_art.py` (icon + feature graphic).

## Signing — IMPORTANT
`velora-upload.keystore` (alias `velora-upload`) + `keystore-password.txt` live in the
project root only (chmod 600, never in the source zip). **Back both up safely.**
Play uploads/updates need this upload key forever (with Play App Signing, Google can
reset a lost upload key, but do not rely on it).

## Updating
Bump `versionCode`/`versionName` in `app/src/main/AndroidManifest.xml`, edit the game,
run `./build.sh`, test the APK, upload the new AAB.

## AdMob wiring (inactive in v3)
Mohammad opens the AdMob account himself and supplies: (1) App ID `ca-app-pub-…~…`,
(2) Rewarded unit `ca-app-pub-…/…`, (3) Interstitial unit. Never share the password.
Config point: `app/src/main/assets/admob-config.json` (empty = ads fully inactive,
no SDK, no network calls). To enable in a later version:
1. Paste the three IDs into `admob-config.json`.
2. Integrate Google Mobile Ads SDK (play-services-ads; Gradle or manual AARs),
   add INTERNET + ACCESS_NETWORK_STATE permissions and the
   `com.google.android.gms.ads.APPLICATION_ID` manifest meta-data.
3. Implement `AndroidAds` JavascriptInterface (`showRewarded(placement)`,
   `showInterstitial()`) in MainActivity; call `window.__veloraRewardCb()` on reward.
   JS (`VeloraAds` in index.html) already enforces policy-safe placement:
   rewarded opt-in only (revive / double coins); interstitial only after game over,
   max 1 per 3 runs and 90 seconds, never during gameplay; no banner.
4. Add UMP consent (EEA/UK), switch privacy policy + Data Safety to the prepared
   AdMob drafts in the store assets, test with Google test ad units, then release.

## QA performed for v3.0
Headless-Chrome (SwiftShader WebGL) automated tests + visual screenshot review (menu/game/Pulse/
train-roof/tour/runners, clearly 3D): obstacle fairness over 120,000 exact z-slices (0 fully-blocked),
bot survival runs, pause/resume, game-over/revive, tour win/stars/unlock, mission claim,
upgrade + runner purchase, 200 rapid inputs, save persistence across reload, FPS at phone
viewport, zero console errors. APK signature (v2/v3), badging (target 36/min 24, VIBRATE
only), AAB bundletool validate + universal APK generation all verified.

## v3.0 character + Profile update
- Rebuilt runner as a proportioned humanoid (pelvis/spine/chest, neck/head with face,
  hair variants, upper/forearm/hand, thigh/shin/shoe with sole, backpack core pack),
  smooth shading, soft shadow.
- Procedural gait: hip/spine counter-rotation, bob, opposite arm swing with elbow bend,
  knee flexion in swing, ankle toe-off, phase tied to ground speed. All actions
  (lane/jump/roll/stumble/crash/idle/Pulse/roof) cross-fade via pose blending.
- Profile screen from main menu: live 3D rotating/running preview, browse 4 characters
  (Velora/Nova/Kite/Orion — distinct skin tones, hairstyles, outfits), buy with
  coins/cores, select/equip, trails; selection persists and is used in game + menu.
  Existing v2 save/unlocks migrate unchanged (same save key).
- Polish: closer gameplay camera, speed streaks, landing dust, menu character prominent,
  adaptive quality pixel cap 1.35 for Redmi 13C-class hardware.
