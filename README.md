# was-game

Indie Games Studio Repository #2 — dedicated to **AppleID-2** (isolated packaging, CI/CD, signing secrets, bundle ID namespace, privacy domain, and visual architecture).

## Repository Rules

- **Single Source of Truth**: The studio game roster, lock table, research archive, and shared factory skills live in the central hub (`noobclaw/laura`). See [`GAME_MATRIX.md`](./GAME_MATRIX.md).
- **Branch Isolation**: Each game lives on its own branch `game/<slug>` under `apps/<slug>/` with dedicated GitHub Actions workflows under `.github/workflows/`.
- **Strict Isolation**:
  - Dedicated Apple Developer account (`AppleID-2`) signing certificates and App Store Connect API keys only.
  - Independent Bundle ID prefix, independent privacy policy domain, independent UI architecture and art direction.
  - Zero cross-account key reuse or template cloning.
- **Lock Before Coding**: Always pull the latest central `GAME_MATRIX.md`, claim `[IN_PROGRESS YYYY-MM-DD]` and push the lock before creating any `game/<slug>` branch here.
