---
name: task-start
description: Procedure for starting any Stampy task that will modify files - check Docker, create the isolated worktree (own branch, database and ports) with worktree-start.sh, and handle failures. Use it BEFORE the first edit of every task that changes files, never for read-only questions or analysis, and never work on main instead.
---

# Starting a task (worktree)

Every task that modifies files runs in its own worktree, with its own branch, database `stampy_wt_<id>` and ports.
The main folder stays on `main`: it is only for merges and for the owner. Read-only tasks need no worktree
and no status change.

## 1. Pick the id

`<id>` is the backlog id in lowercase (`b3`, `c21`). If the task is a new item, find the first free number
in `docs/BACKLOG.md` **and** with `gh issue list --state all` before naming it; never reuse an existing id.

### Creating the issue of a new item

If the task has no issue yet, create it in the same format as the existing ones, then check it is in the Project
"Stampy" (usually it is added automatically; `item-add` on an issue already there fails with «Content already exists»,
which is harmless):

```bash
gh issue create --title "<ID> — <title>" --label TODO --label <area> --body "<text>"
gh issue view <n> --json projectItems --jq '.projectItems[].title'     # must print: Stampy
gh project item-add 1 --owner gianlucarigoni --url <issue url>         # only if the line above printed nothing
```

`worktree-start.sh` moves it to `In Progress` only if it is in the Project.

## Reading the issue

`gh issue view <n>` without `--json` **fails** («Projects (classic) is being deprecated»). Always read an issue as JSON:

```bash
gh issue view <n> --json number,title,body,state,comments --jq '.title,.state,.body,(.comments[]?.body)'
```

Read the whole body **and** the comments: later decisions are often in a comment, not in the body.

## 2. Check Docker yourself, before the script

```bash
docker ps --filter name=stampy-db --format '{{.Names}} {{.Status}}'
```

If the container is not listed as `Up`, **stop and tell the user** (they can run `! docker start stampy-db`),
then wait. Do not discover it from the script's error.

## 3. Start

```bash
.claude/scripts/worktree-start.sh <id> <slug> [feat|fix|docs|chore] [issue-number]
# e.g. .claude/scripts/worktree-start.sh b3 cors-origin feat 12
```

The script installs dependencies and migrates a new database: it often takes **more than 120 s**, the default Bash
timeout. Run it with a timeout of **600000 ms** (10 minutes) so it stays in the foreground and you see its exit code.
If it still ends up in the background, wait for its completion notification and read the exit code before doing
anything else in the worktree.

The worktree's backend `.env` gets `OTP_PROVIDER=console`: from a worktree no real email is ever sent. Do not change it.

If `../stampy-wt/<id>` (or its slot or branch) already exists, the script does not stop: it uses `<id>-2`, `<id>-3`, …
and prints a `⚠` line with the id it chose. From then on **use that id** (folder, `worktree-finish.sh <id>-N`, report
name), and say in the report that the backlog id was already taken by another worktree: the owner decides whether
to renumber.

Result: worktree in `../stampy-wt/<id>`, branch `<type>/<id>-<slug>`, database `stampy_wt_<id>`, ports and
`DATABASE_URL` written in the worktree's `.env`, report template at `docs/reports/<id>-<slug>.md`, and the
issue moved to `In Progress` if you passed its number. If the task has no issue, omit the number and say so.

## 4. Work only there

- `cd` into the worktree and stay there. Read ports and `DATABASE_URL` from **its** `.env`, never write them in code.
- Tests and `npm run dev` use only your database. Never `stampy_dev`, never another agent's.
- The TDD test proposal is made inside the worktree with the issue already `In Progress`; no production code
  is committed before the owner approves the tests.

## If something fails

Do not patch ports, `.env` or the database by hand, and do not create the worktree manually. Re-run the script once;
if it fails again, or leaves a half-created worktree/database, **stop and report the exact output** to the user.
