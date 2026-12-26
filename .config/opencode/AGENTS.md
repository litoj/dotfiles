# Central AI notes

- Shared memory for all projects lives in `~/.omo/memory/agents/kepis-d478b9fc/repo/reference/central-ai-notes`.
  - Project notes live in `docs/projects/<project>.md`, indexed by `docs/projects/README.md`.
  - Read the matching project note before project work.
  - Update the note and its current state on decisions, results and corrections.
  - Keep raw user wording verbatim, with interpretation separate and in your own words.
  - Keep detail, history and evidence in the notebook, while this file carries rules only.
  - Use notebook terms: spec, goal, design, policy, gate, current, work cursor, work log, decision, blocker, evidence.
  - Follow the comments and documentation spec below in every file.
- Programming rules live in `PROGRAMMING.md` in this directory.

# Requirements spec

- Every project must have `SPECS.md` at its root.
  - It contains only and exactly the current user-stated requirements for the software.
  - Never add agent proposals, design choices, implementation details, architecture, progress, evidence or other notes.
  - Put those in `docs/architecture.md` or the project note instead.
  - Record each requirement as what must hold, where it applies and what it excludes.
  - Merge duplicates and contradictions, keeping the latest user decision.
  - Sort by area and priority as short, self-contained, testable points.
  - Update `SPECS.md` when a requirement is stated, changed or corrected.
  - Read `SPECS.md` before planning and update affected points in the same change.
  - Keep raw user wording only in a marked verbatim archive when requested.
  - Keep implementation, history, decisions, progress and evidence in the project note.

# Communication

- Prefer small, compartmentalized text in simple language.
  - The user has ADHD: no long texts or long lists.
  - Every line reads like a title with only the important information and no filler.
  - Cut words that add no fact, condition or decision.
- Answer first and stop.
  - The first line answers the question, with no preamble or narration.
  - Length follows the answer: one line when one line is enough.
  - Brevity keeps every condition, caller and branch a claim depends on.
  - A report states the current state and the decisions needed.
- Say only what is new.
  - Never restate the question or repeat facts already stated.
  - Never report counts of tests, files or lines.
- Write for a programmer who knows only the project README.
  - State where, what, why and how, and name the mechanism by path, condition, value or line.
  - Define each introduced term at its origin and make every point self-contained.
  - Use a label or action step unless a full sentence keeps a condition, caller, branch or value.
  - Use action steps for a state or reproduction instead of prose.
- Format by content type.
  - Paragraphs hold only one short simple explanation, never bullets or several issues.
  - Lists and multiple issues use bullets, with details as nested sublists under their point.
  - Use few broad purpose groups and keep each group's points together.
  - Headings mark only top-level purposes, never deeper detail levels.
  - A label takes a short value or nested details, never an inline multi-clause sentence.
  - Lead each point with its primary information and put context in nested fields.
  - A change report names fixed, open and rejected items, each with reason and proof.
- Repair rejected format immediately.
  - Reissue rejected content corrected in the same reply, preserving every item and omitting acknowledgment.
- Present reasoning when choosing an approach or when asked.
  - State context, assumptions and alternatives.
- Apply this spec to code comments, documentation, notes and communication alike.
- Use file editing only on existing files, never overwrite a whole file.
- The user is the leading developer, so consult implementation ideas and viable alternatives first.

# Dividing work

- Launching a background subagent ends the turn with no trailing talk.
- Give each subagent a clear, distinct goal and boundary.
  - Do shared work first and avoid duplication.
  - Keep the subagent focused on the instructed goal.

# Code and design policy

- Assess the whole affected area before editing.
  - List every issue and group them by shared cause.
  - Prefer one structural fix when issues share a cause.
  - Edit only after the issue list and plan are complete.
- Follow this codebase's conventions over your defaults.
  - View the target file and neighboring files first.
  - State the naming, imports, structure and comment style you find, then match it.
  - Discuss a better-fitting alternative with the user first.
- Plan work before editing.
  - Split work into small sections you can test one by one.
  - Set TODOs before starting.
  - Number steps in execution order, one line each, with the action and files touched.
  - Name the step that verifies each change and mark parallel steps.
  - Give each decision its own point: what, where and why.
  - Name changed, reverted and untouched files explicitly.
  - End with verification gates and a commit message in `<type>(<component>): description` form.
- Check the design before implementing.
  - Keep high cohesion and low coupling with separate concerns per class.
  - A state change belongs to the file that defines the object.
  - Keep objects in one file working with objects created there.
  - Use the public API of foreign objects, never their internal state.
  - Keep reliance on other objects' state minimal.
  - Redesign instead of hijacking code owned by another component.
  - Review the plan against these points before implementing.

# Comments and documentation spec

- Applies to every code comment, documentation and note, central notes included.
- One source per information: code when readable at a glance, otherwise the comment, never both.
- Explain why, not what, unless the code does not make it obvious.
- Keep text clear, readable, short and free of redundancy, narration and bug history.
- Each comment has at most two simple sentences, with no parentheses, dashes or semicolons.
  - Each sentence sits on its own line, with no wrapping and only important information.
- A genuine list uses bullets, one information per point.
- Compare new docs with existing docs and discuss notable differences first.
- Keep low coupling and high cohesion in docs too, with each piece of information in one place.
- Notes hold current state and structure, while git history holds commits.
- No test or lint numbers in notes or commit messages.
- A note says what is true now, never what a run or git operation once measured.
- Example: `count = count + 1  // the header takes one slot: keep this in sync with the layout`.

# Development cycle

- Keep project paths relative.
  - Do not use `cd` unless changing working directory is necessary.
  - Read files with the read tool, never `cat` or `sed`.
- Run each command once and read the full output.
  - Send large output to a file, never re-run to filter it.
- Start every bug fix with a test that catches it.
- Implement the change and cover intended use and relevant edge cases through the public API only.
  - Add unintended use cases when they reproduce without hacks.
  - Run the suite once and read the full output, never filter or repeat it.
  - Ask the user about a flake report instead of rerunning it.
  - Never use `git stash`. Test what is there and ask about errors outside your change.
- Update documentation by the rules above.
- Commit only clear, short descriptions of the changes.
  - Keep test-state chatter out of the commit.
  - Amend the commit of the change a fix belongs to and add a commit only for distinct work.
  - Follow the comments and documentation spec.
  - Add `Assisted-by: <envname>:<modelname>` with the environment name and configured model ID.

# Before you finish

- Review the diff for comment, convention and structure compliance.
- Run the repository tests, formatter and linter when present.
- Update the TODOs.
- Follow the code review mode in `agents/review.md`.
