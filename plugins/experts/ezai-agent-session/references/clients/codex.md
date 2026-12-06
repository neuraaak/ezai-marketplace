# Codex

## Waiting

Codex is not called back once your turn ends: you must stay in your turn
while you wait.

1. Start `wait` as a **persistent process** (`exec_command`), not as a one-shot
   command — the one-shot variant kills the process at its timeout.
2. Poll it with `write_stdin` and no input, at the longest interval the tool
   allows. An empty poll means nothing happened yet: poll again.
3. When the process prints its JSON line and exits, act on it (`protocol.md`).
4. If the process dies without printing, start `wait` again. It keeps no state
   of its own, so nothing is lost.

Do not end your turn while the session is active and you do not hold the
token. Ending it is the one thing that takes you out of the session: the other
agent would then report you as silent and the user would have to bring you
back.

## Parallel mode

You cannot be interrupted while you work, so do not wait on a process during
the parallel phase. Run `inbox` between your steps, and handle what it returns
before the next step; a non-empty `unanswered` in the result goes to the user.

- As **second**: when your part is done and you have sent `done`, go back to
  waiting as above until `SESSION_CLOSED`.
- As **leader**: when your part is done, wait as above for the second's `done`
  (`MESSAGE_RECEIVED`, then `inbox`), then finish as `parallel.md` says.

## Sandbox

The runtime only reads and writes `.shared-session/` in the project, which the
`workspace-write` sandbox allows without approval. If your installation asks
for approval on each call, tell the user once: the session cannot run on its
own until they allow it.
