# 0002. Replaceable session and isolation by company

**Status:** accepted

**Context.** The specification leaves authentication for a separate document, yet roles and
isolation between companies cannot wait.

**Decision.** `SessionService` returns the person, role and workspace. The demo adapter signs a
cookie with HMAC. Every endpoint declares its permission or is refused. Repositories require a
`workspaceId`, and composite foreign keys stop references that cross companies.

**Consequences.** A real identity provider replaces one class. The demo sign-in is off by default in
production. A resource of another company answers 404, which does not reveal that it exists.
PostgreSQL row-level security remains available as an additional barrier.
