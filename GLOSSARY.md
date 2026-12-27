# Lift & Ride

A personal training log that replaces the traditional one-week training cycle with a nine-day one.

## Language

**Cycle**:
Nine consecutive days: the unit of training. It replaces the seven-day week because an older athlete needs more recovery between sessions. Cycles follow one another without gaps or overlaps, so every day belongs to exactly one cycle. The nine days stay readable as one unit however they are laid out on screen.
_Avoid_: Week, block, row (when meaning the training unit)

**Mark**:
A record of what was done on a day: a ride or a lift, never both. A mark is never a plan.
_Avoid_: Entry, plan, state

**Rest**:
A day with no mark.
_Avoid_: Empty, blank, skipped

**Log**:
The complete collection of marks, across all cycles.
_Avoid_: State, data, history

**Shared log**:
The one log that all connected devices keep in step with. Each device holds a working copy of it.
_Avoid_: Remote, server, cloud, backup

**Key**:
What connects a device to the shared log. It is pasted once on each device, and expires.
_Avoid_: Token, password, login

**Check-in**:
The gym's record of one arrival. A day with any check-ins counts as one lift.
_Avoid_: Visit, session

**Backfill**:
Adding marks for past days from outside records: rides from Strava, lifts from check-ins. When a day has both, the mark is the lift.
_Avoid_: Bootstrap, import, sync
