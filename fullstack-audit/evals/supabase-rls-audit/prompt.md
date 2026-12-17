---
tags: [fullstack-audit, security, supabase]
max_turns: 50
timeout_seconds: 1200
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]
---

our invoicing app (invoice-app/) is next.js + supabase, no custom backend, the frontend talks to supabase directly. a friend said supabase apps are often wide open, can you check our database security and anything else that could leak customer invoices? we can't run it locally right now (no supabase project linked), so just review the code and migrations and give me a report.

Input files: invoice-app/
