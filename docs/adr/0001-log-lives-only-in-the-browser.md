# The log lives only in the browser

The app is a static site on GitHub Pages, and the log is kept in the browser's `localStorage` with no backend, sign-in or sync. Moving the log between devices, or backing it up, is done by exporting and importing a JSON file. We chose this over a hosted database because the app has a single user, and sync would add accounts and a service to maintain.

## Consequences

- Each browser has its own log, and clearing site data erases it. Safari may also erase it after 7 days of browser use without a visit. Exports are the only real backup.
- Import replaces the whole log rather than merging. The log does not record deletions, so a merge could bring back marks that had been cleared.
- A change of address (such as a custom domain) is a new origin and starts with an empty log until a backup is imported.
