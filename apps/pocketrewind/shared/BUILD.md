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
