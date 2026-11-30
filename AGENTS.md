# AI use policy

This is a CS 4750 (Database Systems) project. Course rules limit what AI may write. Follow these rules in every session, for every agent (Claude, Copilot, Cursor, etc.).

## Off limits: humans write these

1. **SQL.** Every SQL statement: `sql/schema.sql`, `sql/seed.sql`, `sql/crud.sql`, `sql/advanced.sql`, any new `.sql` file, and SQL strings embedded in JavaScript (queries passed to `db.query`, `execute`, etc.). This includes table design, constraints, indexes, views, triggers, stored procedures, and the queries themselves.
2. **Application code.** The database application in `server/` (`index.js`, `db.js`, `auth.js`, and any new server files): routes, request handling, data access, auth logic.

For these files, do not write, generate, rewrite, refactor, or "fix" code, and do not hand back code meant to be pasted in. That includes partial snippets, pseudo-SQL close enough to copy, and edits made via shell commands.

You **may**:
- Read these files to understand the project.
- Explain concepts in general terms (how a JOIN works, what an index does, what an Express middleware is).
- Point out that something looks wrong and describe the problem in words, so a human can fix it.
- Run existing code and queries to test them, and report the results.

If a task needs a change to SQL or `server/`, stop and tell the user what needs to change and why, in prose. Let them write it.

## AI allowed: everything else

- The React frontend in `client/` (pages, components, styling, mock data, client-side helpers)
- Documentation: `README.md`, this file, comments in non-restricted files
- Config and tooling: `package.json`, `vite.config.js`, ESLint, `.claude/`, `.env.example`, `.gitignore`
- Commit messages, PR descriptions, code review, debugging help (subject to the rules above)

## When it's unclear

If a change touches both allowed and off-limits code (for example, a new frontend feature that needs a new API route and query), do the allowed part and describe the off-limits part for the user to write. If you can't tell whether something counts as application code or SQL, ask before writing it.
