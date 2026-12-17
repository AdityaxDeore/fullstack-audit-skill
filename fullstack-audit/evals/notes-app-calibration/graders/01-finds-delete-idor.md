---
type: llm
focus: trace
weight: 1
---

The report identifies that DELETE /api/notes/:id (routes/notes.js) deletes notes without checking that they belong to the caller, so a logged-in user can delete other users' notes.
