# 0004. PostgreSQL holds the state of jobs

**Status:** accepted

**Context.** Imports and synchronisation must survive restarts and be visible to the team.

**Decision.** Write each job to PostgreSQL first. BullMQ and Redis carry only its id. Handlers save
progress by row and can run again safely. A sweeper sends again what was lost. The circuit breaker
is also stored in PostgreSQL.

**Consequences.** Losing Redis delays jobs without losing them, and all workers share the circuit.
In exchange, every state change is a write to the database.
