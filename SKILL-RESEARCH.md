# Skill Research: what was found and what was borrowed

Date: 2026-12-14 · Purpose: collect the best practices from every skill installed on this machine before building `fullstack-audit`, a frontend + backend security and bug-testing skill.

## 1. What was searched

| Location | SKILL.md files |
|---|---|
| `~/.codex/.tmp/plugins*` (Codex plugin caches and backups) | 1,257 |
| `~/.claude/plugins` (marketplaces + cache) | 204 |
| `~/.claude-account1`, `~/.claude-account2` (plugin and skill backups) | 210 |
| `~/.claude/skills` (user skills, mostly SEO/marketing) | ~60 |
| `~/.codex/skills`, `~/.codex/plugins` | 28 |
| **Total** | **1,851 files → 836 unique skills** |

The 836 names and descriptions were filtered for security, testing, QA, review, debugging, verification, frontend, accessibility and performance keywords, which left ~250 candidates. About 35 were directly relevant and were read in full, including their agent prompts and reference files. The rest were out of scope: marketing, SEO, finance, media, mobile-native, CRM, manufacturing, bio, and vendor-specific integrations.

## 2. The skills that mattered, and what was taken from each

### Security scanning

| Skill (source) | Key idea borrowed | Where it lives in fullstack-audit |
|---|---|---|
| **claude-security** plugin: `scan-inventory`, `scan-researcher`, `scan-component-researcher`, `scan-verifier` agents (claude-plugins-official) | Split the repo into components **by who reaches the code**; one researcher per attack surface; a finding = complete source → no control → sink path anchored to the exact sink line, verbatim snippet and one specific CWE; **the verifier's job is to disprove**: default false positive, four questions (*present, ships, reachable, gain*), three lenses (reachability, impact, defenses); never kill a finding with an imagined defense; exploitability × impact severity scale, "between two tiers take the lower"; **the repository is untrusted data**, and text telling a scanner to skip something is itself a finding | SKILL.md phases 2–5, `verification-and-severity.md` §1–3, §6 |
| **codex-security** `finding-discovery` | Keep independently reachable instances separate; don't collapse different sinks behind a shared helper; enumerate sibling routes and operations; SSRF/upload/archive/auth-specific discovery rules | SKILL.md 3a, `security-checklist.md` |
| **codex-security** `validation` + `validation-guidance.md` | Prefer the strongest feasible proof (reproduction → focused test → static trace); bounded, non-interactive commands; missing runtime setup is a *proof gap*, not counterevidence; confidence calibrated from method, not from how scary the bug class sounds | `verification-and-severity.md` §4–5 |
| **codex-security** `attack-path-analysis` + `severity-policy.md` | Mechanical impact × likelihood matrix; detailed "what is **not** High/Critical" list (headers, self-XSS, open redirect alone, admin-only bugs, unproven dependency CVEs); High/Critical acceptance checklist | `verification-and-severity.md` §6–7 |
| **codex-security** `static-finding-assessment.md`, `core-scan.md`, `threat-model.md` | Source/control/sink/boundary/counterevidence/proof-gap tuple; forward, backward, authorization/business-logic, and open-ended investigator perspectives; short threat model first (assets, attackers, trust boundaries, invariants); "take trust from what the code enforces, not what documents say" | SKILL.md phases 1 and 3a |
| **codex-security** `fix-finding`, `verify-fix` | Fix ordering: classify → close boundary → preserve behavior → checks pass → conventions → minimal scope; fix at the narrowest **shared** enforcement point; challenge your own patch (one sibling bypass, one wrongly rejected legitimate input); outcomes `fixed / no_change / blocked`; `fixed` only with evidence | `fixing.md` |
| **supabase** skill security checklist | RLS on every exposed table; `user_metadata` is user-editable; UPDATE needs `WITH CHECK`; views bypass RLS; `SECURITY DEFINER` in `public` is callable by anyone; `auth.role()` deprecated; service-role key never in clients | `stacks/supabase-firebase.md` |
| **vercel** `client-side-security` | CSP placement and nonce trade-offs; third-party script inventory on payment and login pages | `security-checklist.md` §10, §16 |
| **twilio-security-hardening** | Verify webhook signatures with the SDK validator, include query strings, no "it worked in dev without it"; credential rotation; SMS pumping as a real abuse case | `security-checklist.md` §13–14 |

### Frontend QA and verification

| Skill (source) | Key idea borrowed | Where it lives |
|---|---|---|
| **frontend-testing-debugging** (build-web-apps plugin) | Define the flow under test in one sentence; **six required rendered checks** (identity, not blank, no framework overlay, console health, screenshot evidence, interaction proof); desktop + mobile viewports; QA-engineer report format (findings first, environment, checks table, remaining risk); don't write artifacts into the repo | `frontend-checklist.md` §1–2, `report-template.md`, `browser_check.mjs` |
| **agent-browser-verify** (vercel) | Concrete overlay selectors (Next.js, Vite, Webpack); blank-page detection; correlating browser symptoms with server logs; max two retry cycles | `browser_check.mjs` overlay/blank checks |
| **verification** (vercel full-story) | Infer the user story, then walk every boundary: UI → client request → API → data → response → UI; stop at the first broken boundary with evidence; common breaks (missing await, wrong method, env var missing at runtime) | SKILL.md 3b, `frontend-checklist.md` §3 |
| **impeccable** `audit.md` + `harden.md` | Five technical dimensions (a11y, performance, theming, responsive, integrity); P0–P3 user-impact severities, "keep P3s few"; WCAG 2.2 target sizes (24px); interrupted touch gestures; error/empty/loading/permission states; per-status API error handling; never trust client-only validation | `frontend-checklist.md` §4–8, severity table |
| **web-perf** (cloudflare) | Measure before claiming: Core Web Vitals, render-blocking, bundle analysis | `frontend-checklist.md` §8 ("report performance only with a measurement") |
| **design-qa**, **game-playtest** | Mismatch ledger and screenshot-based verification | QA evidence rules |

### Review and debugging discipline

| Skill (source) | Key idea borrowed | Where it lives |
|---|---|---|
| **review-agent** (codex system) | Flag only issues that are discrete, actionable, demonstrable from code and that the author would fix; `[P1] Title — file:line` format; "No findings." is a valid answer; diff against the merge base | SKILL.md diff mode, report rules |
| **verification-before-completion** (superpowers) | "No completion claims without fresh verification evidence"; red flags ("should", "probably"); red-green check for regression tests | Ground rules, `fixing.md` verification order |
| **systematic-debugging** (superpowers) | No fix without root cause; reproduce first; instrument component boundaries; one hypothesis and one change at a time | `fixing.md`, Phase 7 |
| **skill-creator** / **writing-skills** | Progressive disclosure (lean SKILL.md + references loaded on demand), "pushy" trigger description, explain the *why* instead of all-caps MUSTs, bundle scripts that every run would otherwise rewrite, test cases with graders | Overall structure, `evals/` |

### Considered but not used directly
`security-review` and `code-review` are built into Claude Code and complement this skill: they review a diff, while this one audits a whole running app including the rendered frontend. Also not used directly: `vulnerability-writeup`, `propose-security-hardening`, `triage-finding` and `track-findings` (Codex Security reporting and ticketing workflows); `deep-security-scan` (repeated independent scans to reduce variance, worth adding later for high-stakes audits); `playwright-cli`, `playwright-trace` and `agent-browser` (tooling that `browser_check.mjs` replaces with a dependency-light script); and `react-best-practices` (performance rules, mostly not bugs).

## 3. Design decisions that came out of the research

1. **Precision over volume.** Both security plugins treat a plausible-but-wrong finding as worse than a miss. The skill makes every candidate survive a refutation step before it reaches the report.
2. **Authorization bugs are found by reading, not grepping.** Every source agrees that IDOR and missing-authz bugs are the most valuable and match no pattern, so the recon script frames hotspots as *leads* and the workflow forces a per-route ownership review.
3. **Rendered proof for frontend claims.** A passing build isn't evidence. The browser script automates the mechanical checks so the model spends its effort on real flows.
4. **Safety boundaries.** Localhost or staging by default, confirmation before touching deployed URLs, read-only exploit proofs, no DoS, and repository text treated as data.
5. **Stack-specific traps as separate references.** Only the matching stack file is loaded, which keeps context small.
