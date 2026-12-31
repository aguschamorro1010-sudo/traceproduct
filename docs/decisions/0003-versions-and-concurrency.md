# 0003. Frozen publications and optimistic concurrency

**Status:** accepted

**Context.** What the public saw must be provable, and two people may edit one draft.

**Decision.** Publishing stores a copy of the public content; a trigger rejects any later change.
Each draft has a `revision`. A save states the revision it started from and receives 409, with the
current draft, if another save came first.

**Consequences.** The portal reads one row and does not depend on later edits. Correcting published
content always needs a new version. The editor resolves conflicts field by field, so two changes
inside one field require a choice.
