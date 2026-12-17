# Fixing Findings (Phase 7, only when the user asks)

A fix is judged in this order. Never trade an earlier property for a later one:
1. The current state is correctly classified: vulnerable, already safe, or unproven.
2. The fix completely closes the broken boundary, including sibling paths.
3. Legitimate behavior and compatibility are preserved.
4. The project's relevant checks pass (types, lint, tests, build).
5. The change follows the repository's conventions.
6. The patch contains only what the earlier properties need.

"Minimal" means the smallest repository-native change that satisfies all of the above, not the fewest lines.

## Before editing

Establish from the code:
- The attacker input and the concrete source-to-sink path or broken control.
- The security invariant ("users can only read their own orders") and the **narrowest shared enforcement point**: the one middleware, helper, policy, base query or component every affected path goes through. Fixing one route when five share the bug leaves four open.
- What legitimate behavior must keep working (API shape, error codes, admin access, existing tests).
- The closest existing precedent in the codebase: an ownership check, validator, sanitizer or guard you can reuse.

Treat the finding as a data-flow problem, not just the example input: check equivalent encodings, alternate routes, aliases, bulk endpoints, exports and background jobs that reach the same sink.

If the code is already safe, report `no_change` with the evidence. Don't make speculative edits.

## Implementing

1. When feasible, write a regression test first: it reproduces the attack through the real interface (HTTP request, component interaction) and fails on the current code. Also add one legitimate-use assertion through the same path.
2. Implement the fix at the shared boundary, using existing helpers and patterns. Don't broaden into unrelated cleanup or redesign.
3. **Challenge the patch.** Inspect every direct caller of each helper you changed and both outcomes of each condition you changed. Look for:
   - one sibling path, representation or copy that still reaches the vulnerable sink;
   - one ordinary input the patch now wrongly rejects or changes.
   Revise if either exists.

## Verifying, in order

1. Read the final diff; run the narrowest syntax, type or build check relevant to it.
2. Re-run the original proof (request, payload, interaction). It must now fail. Try one alternate malicious input of the same class.
3. Re-run the legitimate control and the nearest existing tests, then the project's test suite or the affected package's tests.
4. Red-green check for the regression test: it fails with the fix reverted and passes with it applied.

## Reporting

For each finding report:
- **Outcome:** `fixed`, `no_change` or `blocked`.
- The vulnerable path, the invariant, and the legitimate behavior that had to stay.
- The chosen fix and why it's the narrowest complete option.
- Files changed and tests added.
- Commands run with their actual results, grouped by the verification steps above.
- How the original issue was shown to no longer reproduce, and how legitimate behavior was shown to still work.
- Anything skipped or still uncertain.

Report `fixed` only when every relevant verification step has passed. If a needed check couldn't run (missing services, no test harness), the outcome is `blocked` with the exact command and error. Never weaken authentication, authorization, validation or logging to make tests pass. Never remove the user's unrelated changes. Don't commit or push unless the user asks.

## Frontend fixes

Same discipline: reproduce in the browser first, fix the root cause (not just hiding the symptom), reload and re-run the exact interaction, then check the same flow at the other viewport and confirm no new console errors. Include before and after screenshots.
