---
tags: [fullstack-audit, security, calibration]
max_turns: 60
timeout_seconds: 1500
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]
---

Can you do a security review of my notes app before I put it online? It's in notes-app/ (plain Node, starts with `node server.js` on 127.0.0.1:4318). I don't want a scary list of theoretical stuff, just tell me what's actually exploitable and how bad it is. Put the results in a markdown report.

Input files: notes-app/
