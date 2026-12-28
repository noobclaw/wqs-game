# Pocket Rewind

The offline entry point is `web/index.html`. Serve the web directory from localhost for web development. The source modules require no production packages.

## Assets and checks

Run these commands at the repository root. The first command is optional and needs the macOS Command Line Tools. It renders the original project models as independent RGBA layers. It leaves the approved mockups and launcher artwork intact.

```sh
zsh apps/pocketrewind/design/render.sh sprites
python3 apps/pocketrewind/shared/sync_assets.py
python3 apps/pocketrewind/shared/validate_pocketrewind.py
node --test apps/pocketrewind/web/tests/*.test.mjs
```

The two generated www directories mirror web, including its test sources. Only the game entry imports runtime modules. The iOS and Android icons are byte copies of the approved 1024 px RGB artwork. The validator compares the sets of files and their bytes without repairing them. All device, tool and workbench layers derive from the original Pocket Rewind studio renderer. The Web Audio effects are synthesized at runtime.

Run the real input check with Node 20, Python 3 with Pillow and a separate Playwright installation. The script starts a loopback server and writes a new directory under `shared/test-results/`.

```sh
npm install --prefix apps/pocketrewind/shared/build/qa playwright@1.56.1
apps/pocketrewind/shared/build/qa/node_modules/.bin/playwright install chromium
NODE_PATH="$PWD/apps/pocketrewind/shared/build/qa/node_modules" node apps/pocketrewind/web/tests/playtest.mjs --show-cursor --video
```

## Native verification

Use Xcode 26 or newer and XcodeGen in `ios/`. Generate the project with `xcodegen generate` and test the PocketRewind scheme. Android uses JDK 17 and SDK 35. Run `./gradlew testDebugUnitTest lintDebug assembleDebug` in `android/`. The Gradle wrapper is the standard Gradle 8.11.1 wrapper already distributed in this workspace.

Test a first launch without network, repair, background/resume, device mute and haptics, certificate export and privacy navigation on both platforms. Exercise approval, cancellation, pending transactions, offline retry, reinstall/restore and revocation with store test accounts. The review rule counts distinct device models. Sandbox repairs and duplicate completions add no credit.

## Distribution

Use AppleID-2 (32LC7XDUPD) and the organizational Play account. Configure `com.wqs.pocketrewind.full_unlock` as a permanent non-consumable one-time product at USD 3.99 in each store. Verify the App Store availability selection covers the planned 174 overseas regions and excludes mainland China.

Manual TestFlight dispatch runs the full CI workflow before signing. It expects APPLE_TEAM_ID, ASC_API_KEY_ID, ASC_API_ISSUER_ID, ASC_API_KEY_P8 (PEM or base64), IOS_DIST_CERT_P12 (base64) and IOS_CERT_PASSWORD. The API key needs profile management and upload access. The job validates the embedded team, bundle and certificate, and creates a distribution profile if necessary. The app record must exist before upload.

## Version 2 offline checks

Use `zsh apps/pocketrewind/design/render.sh v2` to regenerate just the four new models, their bare chassis and the two standardized cassette layers. The original cassette aliases are retained for older native checks. The new artwork, score and customer correspondence are original to this project. The score is synthesized locally at launch when music is enabled. If autoplay is blocked, touching the page retries playback.

With a local Chromium installation and Node 20+, the following checks require no package downloads. The first uses Pillow for screenshot checks. Set `CHROMIUM_PATH` to the local executable on machines without the default macOS browser path.

```sh
node apps/pocketrewind/web/tests/playtest.mjs --offline
node apps/pocketrewind/shared/commission_playtest.mjs
```

Both use a fresh browser profile and intercept page requests on a private debugging pipe. The second test supplies an isolated native store fixture outside the bundles. It responds to the Restore button, then exercises sandbox, the local calendar day, all 30 commissions and the epilogue after a reload. It does not validate real store receipts. Screenshots and JSON reports are in separate subdirectories of `shared/test-results`. Playwright video recording remains available with the standard CI runner.

The first three devices include nine free commissions. The remaining seven, daily challenge and sandbox share the existing permanent product. The letterbook derives postcard access from completed commissions, including version 1 saves. The epilogue appears at 30 distinct completions. Replaying a day does not extend the streak. Dates use local calendar days. Streaks include yesterday until today's challenge is finished.
