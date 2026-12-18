# Parallel mode

Both agents work at the same time, each on its own part of the project: main
is the **leader**, the assistant is the **second**. The plan is settled with
the token, as in turn mode; then the token is retired and the agents talk
through messages.

Use it only when the work splits into parts that touch different files (front
and back, two packages). When the parts share files, stay in turn mode.

## Phases

1. **Open**: `init --agent <you> --mode parallel`. The other agent joins as in
   `join.md`.
2. **Plan**, with the token, as in `create.md` and `join.md`. The plan must say
   which files the second owns, as globs (`src/back/**,tests/back/**`).
3. **Start**: once the plan is settled and the leader holds the token again,
   the leader runs
   `start --agent <leader> --scope "<second's globs>" --summary "<final plan>"`.
   The second's `wait` returns `MESSAGE_RECEIVED`; its `inbox` holds the
   `start` message with the plan and the scope.
4. **Parallel work** — rules below.
5. **End**: the second sends `done`; the leader closes (below).

## Who owns what

- The **second** writes only inside its scope.
- The **leader** owns everything else, cross-cutting files included:
  `package.json`, lockfiles, shared config, CI. The second never edits them:
  it sends the leader a `request`.
- Both read anything.
- **Check before you edit**: `check --agent <you> --files a,b` returns
  `IN_SCOPE`, or `OUT_OF_SCOPE` (code 4) with the files you do not own. For
  those, send a `request` to the other agent instead.
- `check` only knows the files you name: the working tree is shared, so git
  cannot tell whose change is whose. Keep to the scope even when nothing would
  stop you.

## Commands

| Command                                                                                                  | Effect                                                                                 |
| :------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------- |
| `start --agent L --scope "g1,g2" --summary "…"`                                                          | Leader only, token claimed: freeze the second's scope and retire the token             |
| `send --agent X --type request\|answer\|info\|done --summary "…" [--files a,b] [--reply-to ID] [--next "…"]` | Write a message to the other agent; prints its `id`                                    |
| `inbox --agent X`                                                                                        | Return your unread messages and your requests left unanswered, and mark them as read |
| `check --agent X --files a,b`                                                                            | `IN_SCOPE` (0) or `OUT_OF_SCOPE` (4)                                                   |
| `wait --agent X`                                                                                         | Block until there is something for you — see the loop                                  |

`claim` and `handoff` are refused once the parallel phase starts.

| Type      | Use it to…                                                                         |
| :-------- | :--------------------------------------------------------------------------------- |
| `request` | ask the other agent for a change in its files, or for a decision                   |
| `answer`  | answer a request — `--reply-to <its id>` is required                               |
| `info`    | tell the other agent something it needs (an interface changed, a file moved)       |
| `done`    | second only: your part is finished; `--files` must all be inside your scope        |

## The loop

```text
wait
 ├─ MESSAGE_RECEIVED   (0) → inbox → handle each message → carry on
 ├─ REQUEST_UNANSWERED (4) → inbox (it clears the alert) → tell the user which request got no answer
 ├─ SESSION_CLOSED     (3) → stop, tell the user the session is over
 ├─ BUDGET_EXCEEDED    (4) → stop, tell the user (protocol.md)
 └─ ERROR              (1) → read `error`
```

- `wait` only signals; `inbox` reads. Run `inbox` after every
  `MESSAGE_RECEIVED`.
- **Every `inbox` result**: a non-empty `unanswered` list goes to the user,
  whatever led you to run `inbox`. It is reported once, then cleared.
- `send` refused with code 4 and a `max_handoffs` error: the session hit its
  message cap (it counts every message). Tell the user; they close the session
  or raise the limit in `session.json`.
- **Never block on a request.** The other agent may be in the middle of a step
  and read it minutes later. Carry on with the rest of your part; a request
  with no answer after `request_timeout_s` (600 s by default, in
  `session.json`) comes back to you as `REQUEST_UNANSWERED`, for the user.
- Your client file says how to wait while you work: Claude Code waits in the
  background, Codex reads `inbox` between its steps.

## Testing and committing

- While both agents work, test **only your scope**: the other agent is writing
  files at the same time, so a full run reads half-written work.
- Only the leader commits.

## End

- **Second**: when your part is finished, `send --type done --files <every
  file you changed> --summary "<what you did, how you checked it>"`. An
  `OUT_OF_SCOPE` refusal means you touched a file you do not own: tell the
  leader with a `request` and leave the decision to them. Then `wait` until
  `SESSION_CLOSED`.
- **Leader**: once you have the second's `done` and your own part is finished,
  run the full test suite and build, give the user the synthesis (what was
  done, by whom, what was checked, what is left), then `close --agent <you>`.
  In this phase only the leader closes, and no token is needed.
