# Game Matrix Pointer

> **This repository does NOT maintain a local copy of the studio game matrix.**

The single source of truth for all game statuses, multi-machine anti-collision locks, account mappings, and release tracking is maintained centrally at:

- **Central Game Matrix**: https://github.com/noobclaw/laura/blob/main/GAME_MATRIX.md
- **Central Game Plan**: https://github.com/noobclaw/laura/blob/main/GAME_PLAN.md
- **Shared Research Archive**: https://github.com/noobclaw/laura/tree/main/research-games

## Before Starting Any Game on `wqs-game`

1. Pull the latest `noobclaw/laura` (`git pull --rebase`).
2. Verify the target game is not already `[DONE]`, `[IN_REVIEW]`, `[SUBMITTED]`, or `[IN_PROGRESS]` on another machine.
3. Claim the lock in `noobclaw/laura/GAME_MATRIX.md` with `[IN_PROGRESS YYYY-MM-DD]`, machine (`Mac-2`), target account (`AppleID-2`), repo/branch (`noobclaw/wqs-game@game/<slug>`), and independent bundle ID.
4. `git push` the lock to `noobclaw/laura` successfully **before** creating `game/<slug>` in this repository.
