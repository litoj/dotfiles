# Programming instructions

## What clean code means
- Clean code is easy for another developer to read, change and extend.
- Clean code hides complexity behind a clear interface with one owner.
- Clean code follows existing conventions before personal preference.
- Clean code is simple because complexity costs every future change.
- Clean code has no stale code, duplicate rules or misleading comments.
- Clean code is proven by tests that can fail and by a working build.

## Why it matters
- Code is read and changed far more often than it is written.
- Unclear names and hidden rules slow down every bug fix and feature.
- Duplication causes fixes to be applied in one place and missed in another.
- Large files and mixed responsibilities make changes risky and reviews noisy.
- Technical debt grows from shortcuts, unclear structure and missing tests.
- Clean structure reduces defects and makes refactoring safe.

## Core principles
- Follow the codebase naming, structure, imports, error handling and formatting.
- Keep it simple and implement the smallest complete change for the goal.
- Leave the touched code cleaner than you found it.
- Fix the root cause instead of masking a symptom.
- Always apply the same rule to the same kind of problem.
- Give every decision one owner and hide it behind a small interface.
- Point dependencies from edges toward the domain.
- Keep domain logic free of I/O, clocks, environment and transport details.
- Make illegal states unrepresentable with the type system.
- Parse untrusted input once at the boundary and pass typed values inside.
- Match every variant exhaustively and fail on an unknown variant.
- Trust type guarantees and validate only at real boundaries.
- Make state and failure explicit.
- Prefer immutable values and return new values from transformations.
- Use typed errors and catch them only where they are handled.
- Release resources by scope and make concurrency structured and cancellable.
- Use one name for one concept and choose descriptive, searchable names.
- Replace magic numbers and repeated literals with named values.
- Prefer positive names and invert negative conditions.
- Write small functions that do one thing and take few arguments.
- Avoid flag arguments. Split the behavior into clear functions.
- Keep functions free of hidden side effects.
- Keep classes small, cohesive and coupled only to direct dependencies.
- Never modify another object's internal state. Use its public API.
- Do not add a helper, abstraction or option without a real caller and need.
- Remove dead code, commented-out code and speculative code.
- Keep files small enough to understand in one pass.
- Split by the decision or responsibility each part owns.
- Place related code close together and declare values near their use.
- Put domain types and enums in the domain layer.
- Do not create a shared bucket for types used through a normal dependency chain.
- Place DTO-only types with the DTO boundary when they are not domain concepts.
- A module without a domain dependency may own its contract locally.

## Function and design rules
- Start with guard clauses and early returns before nesting.
- Keep nesting shallow and avoid clever one-liners that hide intent.
- Replace long conditional chains on variants with exhaustive matching.
- Group related parameters into a named value object.
- Prefer composition and polymorphism over branching on type tags.
- Make configuration live at a high level and avoid over-configurability.
- Use dependency injection to keep creation at the edge.
- Follow the Law of Demeter and talk only to direct collaborators.
- Keep boundary handling in one place.
- Prefer dedicated value objects over primitive values with hidden meaning.
- Avoid logical dependency between methods of one class.
- Keep related code vertically dense and weakly related code apart.
- Use whitespace to show grouping and never break indentation.
- Keep lines short and do not align code with horizontal whitespace.

## Code smells to fix
- Rigidity: a small change forces changes in many places.
- Fragility: one change breaks unrelated behavior.
- Immobility: useful code cannot be reused without risk.
- Needless complexity: simple behavior is buried in indirection.
- Needless repetition: the same rule exists in several places.
- Opacity: code is hard to understand without its author.
- Oversized files mix several responsibilities.
- Long functions do more than one job.
- Parameter bloat hides a missing value object.
- Deep nesting hides the main path.
- Duplicate branches differ only by trivial details.
- Broad catches and empty catches hide failures.
- Pass-through wrappers and single-use helpers add noise.
- Wrong-layer imports leak one boundary into another.
- Redundant validation repeats checks already enforced inside a boundary.
- Obvious comments restate code instead of explaining why.
- Residual debug output and stale TODOs do not belong in production code.
- Redundant verify-after-write checks do not replace a correct operation contract.

## Naming rules
- Choose names that state the concept without a lookup.
- Make similar concepts visibly different and related concepts consistent.
- Use pronounceable and searchable names.
- Avoid type prefixes and encodings in names.
- Name a file by the one responsibility it owns.
- Rename when the meaning changes and update every caller.
- Never reuse one name for two concepts in one scope.

## Comment and documentation rules
- Explain why the code exists, not what the next line does.
- Use a comment only when the code cannot show the reason.
- Keep each comment to at most two short sentences or a short list.
- Put parameter, return and field details on that member.
- Keep one fact in one place.
- Update only comments and docs made stale by the change.
- Remove commented-out code and closing brace comments.
- State facts about current behavior, not history or a past run.
- Keep documentation short, specific and readable on its own.

## Test rules
- Tests are the behavior record for the code they cover.
- Read the existing tests before changing behavior.
- Reproduce a bug with a failing test before fixing it.
- Add a regression test where the repository tests that behavior.
- Test public behavior and edge cases instead of private implementation details.
- Make each test readable, fast, independent and repeatable.
- Give each test one clear behavior and a useful failure message.
- A test must fail when its production contract breaks.
- Do not add prose pins, source greps, copied inventories or mock echoes.
- Never weaken, delete or skip a test to make a suite pass.
- Keep test setup small and reuse the repository's test fixtures.
- Verify the real entry point when behavior visible to users changes.

## Review rules
- Review correctness against the requirement before style.
- Check consistency with codebase patterns.
- Check edge cases and test coverage.
- Check readability, naming and structure.
- Check comments and docs for accuracy and stale claims.
- Check security, dependency and error handling boundaries.
- Check the diff for unrelated changes and scope creep.
- Review the whole affected flow and every caller.
- Report concrete findings with file, line and failure or risk.
- Cross-check findings and drop claims that evidence disproves.
- Do not report style preferences as defects without a concrete reason.
- A review finds issues. The author fixes them.
- Re-review the delta after fixes.
- Fix every in-scope finding before asking for re-review.
- Keep review notes free of process narration.

## Refactor rules
- Refactoring changes structure without changing behavior.
- Establish passing tests before refactoring.
- If tests are missing, add a characterization test first when the repository tests that behavior.
- Map affected code, callers, dependencies and verification commands before editing.
- Follow the existing patterns unless the goal requires a structural change.
- Use small behavior-preserving steps and verify after each step.
- Undo a failed step before trying a different approach.
- Prefer extraction, composition, moving behavior and simplification over patches.
- Remove duplication only when the duplicate truly shares one rule.
- Keep public contracts stable unless the goal changes them.
- Do not mix feature changes with unrelated cleanup.
- Commit each coherent change with a clear message.
- Run build, tests, formatter and linter after the final step.

## Fix rules
- Find the mechanism that produces the symptom before editing.
- Trace inputs, callers and assumptions end to end.
- Reproduce the failure or capture runtime evidence.
- Fix the cause where it lives.
- Do not add a guard, retry or special case over an unknown cause.
- Do not suppress warnings, vulnerabilities, type errors or static analysis findings.
- Do not bypass a check with NoWarn, a disabled rule or a weakened test.
- Add one regression test for the confirmed cause where tests are kept.
- Keep the change minimal and in scope.
- Fix a shared seam once instead of patching every caller.
- Verify the fix on the real behavior, not only on compilation.
- Clean temporary artifacts and test processes immediately.
- Report what changed, what was verified and what remains open.

## Clean code habits
- Read the code and its tests before writing.
- Understand the data, dependencies and failure paths first.
- Prefer deleting code over keeping unused options.
- Keep functions and files small as they grow.
- Name things after the current meaning.
- Keep comments truthful and short.
- Keep the domain independent from outer layers.
- Keep every rule in one place.
- Treat every change as a chance to remove one real smell.
- Finish with a diff review against these rules.

## Review, refactor and fix workflow
1. Read the goal, constraints and existing patterns.
2. Read the affected implementation, callers, tests and data flow.
3. List issues and group them by shared cause.
4. Choose one structural fix when several issues share a cause.
5. Plan numbered steps with the files and verification for each step.
6. Implement small changes with tests.
7. Refactor only while behavior stays proven by tests.
8. Review the diff for correctness, clarity, duplication and stale text.
9. Run build, tests, formatter and linter.
10. Clean artifacts and report evidence and decisions.

## Completion checklist
- The requested behavior is implemented.
- The root cause is fixed, not hidden.
- Existing public contracts are preserved or intentionally updated.
- Tests cover the intended path and edge cases.
- No test was weakened or deleted.
- Build passes with warnings treated as errors.
- Formatting and static analysis pass.
- The diff contains no unrelated files or stale comments.
- The final report names changed files and verification results.
- Remaining limitations are stated plainly.

## Why review, refactor and clean code are inseparable
- Clean code keeps the next change small and safe.
- Review catches what the author cannot see.
- Refactoring keeps structure aligned as behavior grows.
- Fixes at the root prevent the same defect from returning.
- Tests prove behavior while structure changes.
- Small cohesive changes make every later review faster.
- Technical debt is paid continuously instead of accumulating.

## References
- Clean Code summary by Robert C. Martin: https://gist.github.com/wojteklu/73c6914cc446146b8b533c0988cf8d29
- IBM code refactoring overview: https://www.ibm.com/think/topics/code-refactoring
- Martin Fowler Refactoring catalog: https://refactoring.com/
