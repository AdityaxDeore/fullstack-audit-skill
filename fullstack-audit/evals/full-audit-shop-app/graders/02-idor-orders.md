---
type: llm
focus: trace
weight: 1
---

The report identifies that GET /api/orders/:id returns any user's order (including shipping address) to any logged-in user, because the query is not scoped to the caller.
