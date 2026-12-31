# 0001. PostgreSQL repositories with SQL migrations

**Status:** accepted

**Context.** The specification allows Prisma or PostgreSQL repositories with versioned migrations.
The model depends on composite foreign keys, partial unique indexes and an immutability trigger.

**Decision.** Use `pg` with parameterised SQL inside repositories, and plain SQL migrations with
checksums.

**Consequences.** The database rules are visible and tested as written. Row types are maintained by
hand, and integration tests with a real database are what detects a mistake in them.
