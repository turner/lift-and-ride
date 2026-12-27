---
status: accepted
---

# The log is shared through a private GitHub repo

The phone and the desktop must show the same log without exporting and importing, so the log is kept as a JSON file in a private GitHub repo, separate from this public one. The app reads and writes it directly through GitHub's API, using a key pasted once on each device. This supersedes ADR 0001: the browser now holds a working copy, not the only log.

## Considered Options

- **A JSON file hosted with the app.** Rejected: the app can read it but not write to it, so marks made on one device would never reach the other. It would also be public.
- **A Cloudflare Worker with a database.** Rejected: it adds an account, and server code to maintain.

## Consequences

- Marks are saved on the device first and sent when there is a network, so the app still works offline.
- When both devices change the same day, the latest change wins, including clearing it. Changes to different days are all kept. The shared log therefore records when each day last changed, and remembers cleared days. Marks added by the backfill have no time of change, so that any change made on a device wins over them.
- Anyone who gets a key can read and change the log. Each key opens only the log's repo and expires after one year, when a new one must be pasted.
- Import is removed, because one wrong file would replace the log on both devices. Export stays as a backup, and the repo's history holds earlier versions.
