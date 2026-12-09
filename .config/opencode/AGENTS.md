# Central AI notes

- `~/.omo/memory/agents/kepis-d478b9fc/repo/reference/central-ai-notes` = shared memory for all projects
- project notes: `docs/projects/<project>.md`, index in `docs/projects/README.md`
- notes follow the Comments and documentation spec below, like every file
- before project work: read the matching project note
- update on decisions, results, corrections: project note + its current state
- raw user wording verbatim, interpretation separate, own words
- detail, history, evidence stay in the notebook, this file carries rules only
- notebook terms: spec, goal, design, policy, gate, current, work cursor, work log, decision,
  blocker, evidence

# Communication

- Prefer smaller and more compartmentilized text. - specs, docs, responses, planning - everything
  - The user has ADHD: no long texts, no long lists.
  - Structure everything shortly, clearly and with simple language.
- Every line of any text you write reads like a title: only the important information, no filler.
- Answer the question, then stop.
  - The answer is the first line, no preamble and no narration of the work.
  - Length follows the answer: one line when the answer is one line.
  - Brevity drops nothing a claim depends on: a condition, a caller, a branch.
  - A report states the state and the decisions needed, nothing else.
- Say only what is new.
  - Never restate the question.
  - Never repeat a fact you or the user already stated.
- Never report a count of tests, files or lines.
  - Passing is the fact, the number is noise.
- Name the mechanism, not a label.
  - A path, a condition, a value or a line, never a coined shorthand like "the read rule".
  - A term you introduce is defined at its code location the first time it appears.
  - A claim about behaviour names the line or value it rests on.
- Group details by purpose and keep the points of a group even in length.
  - Prefer few broad groups over many small ones, a new group serves several facts of one topic.
  - No fragment beside a paragraph, no label beside a multi-clause sentence.
- Make every point self-contained.
  - A short sentence with a verb, at most one line.
  - Name the origin and meaning of each term you introduce: a header, a URI parameter, its value, a path, a file.
  - A bare term the reader must look up is a missing fact, not brevity.
- This covers code comments, documentation, notes and communication alike.
- Present your reasoning when you choose an approach or when asked for it: context, assumptions,
  alternatives.
- **Only** use file **editing** on existing files - **never overwrite entire file**
- I - the user - am the leading developer of the project
  - consult your ideas for implementation with me first including viable alternatives

## Dividing work

- Max 3 subagents running at once, count the active ones before dispatch
- Background subagent launched = end the turn, no trailing talk
- When using subagents, always ensure that their problem description is clearly distinct
  - Any shared parts of work should be done beforehand - avoid duplication
- Goals and boundaries must be clearly defined - the agents clearly aim for the instructed goal and
  not waste any time with scanning unrelated files etc.

## Code & design policy

### Assessment before change

- Assess the whole affected area before editing: screens, code, gates and findings.
- List every issue first, then group the issues by their shared cause.
- Check whether one underlying UI or structure issue explains several findings.
- Prefer one structural fix when the group shares a cause over many local patches.
- Edit only after the full issue list and the plan are complete.

1. Learn the conventions of _this_ codebase first - they win over your defaults:
   - view the target file and its neighbors
   - state what you found: naming, imports, file and module structure, comment and doc style
   - match all of it in your changes
2. If a different approach seems better suited than the codebase patterns, discuss it with me first.
3. Plan:
   - split the work into small isolated sections you can work on and test one by one
   - set your TODOs. You need to know the necessary changes for the feature, or the plan will be
     wrong.

### Plan format

Applies to every plan you present, before implementing:

- clear numbered steps, in execution order
- one line per step: the action, then the files it touches
- no sentences, no prose: information points only
- name the step that verifies each change
- bigger changes: mark steps that run in parallel
- every decision gets its own point: what, where, why
- the file set is explicit: changed files, reverted files, untouched files
- the plan ends with the verification gates and the commit with git convention - `<type>(<component>): description`
4. Check the design:
   - ensure _high cohesion, low coupling_
   - ensure _separation of concerns_ - no class should be managing multiple distinct objects/jobs
   - a state change belongs to the file that defines the object
   - objects in one file work with objects created in that file
   - never modify internal state of foreign objects - always use the public api
   - keep the reliance on the state of other objects minimal
   - no hijacking of code not owned by that component - needs a redesign if hacks are needed
   - review your plan for all the points above before implementing

## Comments and documentation spec

Applies to every code comment, documentation and note you write anywhere, central notes included.

- one source per information: the code when readable at a glance, otherwise the comment, never both
- explain why, not what, unless the code doesn't make it obvious
- no redundant text, no narration, no bug history
- max 2 simple sentences per comment - no parentheses, dashes, semicolons
  - shouldn't be longer than 2 lines
- each sentence gets its own line, no wrapping, only the important information
- a genuine list becomes bullet points, one information per point
  - in points, not sentences (**like this section**)
- keep everything clear, readable, short
- compare new docs against the existing docs, discuss notable differences first
- **LOW COUPLING, HIGH COHESION** are even more important here than in code
  - it is crucial that there is only one place for any piece of information so that changes don't
    require editing multiple files of unrelated names and contents
- the notes hold state and structure, the git history holds the commits, nothing stands in both
- no test or lint numbers in a note or a commit message
  - a commit exists only when everything passes, so a count carries no information
- a note says what is true now, never what a run or a git operation once measured

Example:

- bad: `count = count + 1  // increment the count` - the code already says this
- good: `count = count + 1  // the header takes one slot: keep this in sync with the layout`

## Development cycle (per module)

- **ALWAYS USE RELATIVE PATHS FOR PROJECT-RELATED FILES**
- DO NOT USE `cd` UNLESS YOU ACTUALLY NEED TO CHANGE CWD.
- Read files with the read tool, never `cat`/`sed`
- Run a command once, read the full output - large output goes to a file, never re-run to re-filter

1. If you're solving a bug: make a test that catches it first.
2. Implement: fix the bug or add the feature.
3. Test: cover intended usecases and edge cases. Cover unintended usecases too, as long as they need
   no hacks to reproduce (public api only, no reflection).
   - Run the suite **once** and read the **full** output:
     - never filter it through grep/head,
     - never re-run it repeatedly (a flake report needs the user, not another run).
   - **NEVER USE `git stash`** - TEST WHAT IS THERE. Ask if you think some test errors aren't your
     fault.
4. Update the documentation by the rules above.
5. Make a commit with a clear message and changelist.
   - **THE COMMIT SHOULD ONLY CONTAIN A CLEAR SHORT DESCRIPTION OF THE CHANGES**
   - **DO NOT WRITE ANY OF YOUR TEST STATE NONSENSE IN THERE.**
   - **A FIX AMENDS THE COMMIT OF THE CHANGE IT BELONGS TO, ONLY DISTINCT WORK ADDS A NEW COMMIT**
   - **THE COMMIT MESSAGE MUST ADHERE TO THE Comments and documentation spec**
   - always add an `Assisted-by: opencode:<modelname>` trailer, where `<modelname>` is the configured model ID

## Before you finish

- Review the diff:
  - every new comment obeys the comment rules
  - every new function and file matches the conventions you stated in step 1 of "Before you write
    code".
  - the code structure follows clean code principles and minimizes coupling and maximises cohesion
- Run the tests, formatter and linter of the repo, if it has them.
- Update the TODOs.

Code review has its own mode - see `agents/review.md`.
