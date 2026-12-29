# How the phone and the desktop stay in sync

Both devices keep in step with one **shared log**: a file, `log.json`, in a private GitHub
repo, `turner/lift-and-ride-log`. Each device holds a working copy and talks directly to
GitHub's API. There is no server of our own in between.

```
iPhone (working copy)  <-->  log.json on GitHub  <-->  Desktop (working copy)
```

## Connecting a device

Do this once on each device.

1. On GitHub, create a fine-grained personal access token that covers only
   `turner/lift-and-ride-log`, with **Contents: read and write**. This is the key. Never
   commit it or put it in an issue.
2. In the app, open the menu, choose **Connect…** and paste the key.

**Connect the device with the main log first.** Its log becomes the shared log. On every
later device, the shared log replaces the device's own, after a confirmation.

On the iPhone, Safari and the Home Screen app store things separately, so each needs the key.

## What happens day to day

**Sending.** A mark is saved on the device first, then sent. With no network it waits, and is
sent when the network returns or the app is next opened.

**Receiving.** The app checks for changes when:

- it opens
- you return to it
- the network comes back

It also picks up changes whenever it sends a mark. It does not check on a timer, so a mark
made on the phone won't appear in a desktop window you are already looking at until you
switch away and back.

**When both devices have changed:**

| Change | Result |
| --- | --- |
| Different days | All are kept |
| The same day | The latest change wins, by the devices' clocks |
| One device cleared the day | Clearing counts as a change, so the latest still wins |
| A mark from the backfill | Loses to any change made on a device |

## When something looks wrong

- **The devices show different marks.** Open the menu on each and compare when they last
  synced. Switching away from the app and back makes it check again.
- **The app says the key has expired or was refused.** Keys last a year at most. Create
  another and choose **New key…** in the menu. Marks waiting to be sent are kept.
- **A mark was lost or changed by mistake.** The log repo's history holds every earlier
  version of the file.

## Marks sync; the app itself updates separately

A push to `main` deploys a new version of the app. After a deploy, open the app online and
leave it open for a few seconds. It still shows the old version while it fetches the new one;
the launch after that shows the new version.

## Where this lives in the code

- `src/js/sync.js`: when to check, and one exchange with the shared log
- `src/js/state.js`: the working copy, and `mergeLogs`, which decides which change wins
- `src/js/github.js`: reading and writing the file on GitHub
- `test/sync.test.js` and `test/connect.test.js`: the behaviour above, as tests

The README describes the file's format, and
[ADR 0002](../docs/adr/0002-log-is-shared-through-a-private-github-repo.md) records why it
works this way.
