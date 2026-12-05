# .ai — AI Development Material

This directory is the tool-agnostic home for reusable AI-development material.
It is not documentation for humans (that is `README.md`) and it is not
repository rules for agents (that is `AGENTS.md`). It is a collection of
reusable procedures — _skills_ — that can be invoked to accomplish common tasks.

---

## Conceptual distinction

| File / location      | Audience                             | Purpose                                                                                              |
| -------------------- | ------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| `AGENTS.md`          | AI coding agents                     | Persistent context and rules for this repo. Always in effect. Read it at the start of every session. |
| `.ai/skills/`        | AI coding agents (invoked on demand) | Reusable task-specific procedures. Not always in effect — invoke them when the task matches.         |
| `README.md`          | Humans                               | Setup, usage, and overview.                                                                          |
| Inline code comments | Humans and agents reading that file  | Explanation of non-obvious local decisions.                                                          |

Think of `AGENTS.md` as standing orders and `.ai/skills/` as standard operating
procedures you pull out when you need them.

---

## Skills

| File                             | When to use                                                                    |
| -------------------------------- | ------------------------------------------------------------------------------ |
| `skills/agent-swarm.md`          | Practicing multi-agent development on an explicitly requested feature          |
| `skills/adversarial-review.md`   | Read-only, evidence-based review of a change or integrated feature             |
| `skills/feature-builder-spec.md` | Explicitly invoked to plan substantial work or prepare an optional swarm brief |
| `skills/new-extension.md`        | Starting a new Chrome extension in `apps/`                                     |
| `skills/port-to-browser.md`      | Shipping an existing app for another browser (for example Firefox)             |
| `skills/review-manifest.md`      | Auditing a `manifest.config.ts` for correctness and minimal permissions        |
| `skills/validate-before-done.md` | Final checklist before declaring a task complete                               |

---

## Tool-specific adapters

If a specific coding tool has a native convention for loading skills or prompts
(e.g. Claude Code slash commands, Codex system prompts), a thin adapter may live
alongside or reference the canonical `.ai/` material. The canonical version
always lives here. Do not maintain two separate copies of the same instructions.

---

## Adding new skills

Add a skill only when:

1. You have performed the task manually at least once in this repo.
2. The procedure is non-obvious enough that you would not want to derive it from scratch next time.
3. The skill is reusable across multiple future tasks, not a one-off.

Keep skills short and action-oriented. A skill is a checklist or a step-by-step
procedure, not an essay.
