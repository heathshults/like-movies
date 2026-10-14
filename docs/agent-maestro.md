# Using Agent Maestro

Agent Maestro can help with research, analysis, documentation, troubleshooting, and delivery work. Use it to investigate repetitive tasks, identify issues, compare options, and turn findings into actionable recommendations.

## Start a task

For an Azure DevOps work item, provide its ID:

```text
@maestro story-id: 12345
```

If the work item cannot be fetched, provide the title, context, and testable acceptance criteria directly. Be clear about the repository and any constraints.

## Review before implementation

Maestro should research the repository and propose a plan before changing files. Before approving implementation:

1. Confirm the plan addresses each acceptance criterion.
2. Check its scope, affected files, assumptions, and validation steps.
3. Request changes or approve the plan explicitly.
4. After implementation, review the diff and run applicable checks:
   - `pnpm lint`
   - `pnpm test:coverage`
   - `pnpm build`

Use the checks relevant to the change; report any skipped check and why. Do not treat generated recommendations as verified until you have reviewed the evidence and results.

## Good tasks to delegate

- Investigating a failing test, build, or local Compose workflow.
- Researching unfamiliar code paths and documenting findings.
- Repeating repository analysis or preparing test scaffolding.
- Reviewing changes for edge cases and proposing focused fixes.
- Summarizing troubleshooting steps or team-relevant best practices.

## Capture outcomes

When a task saves meaningful time or produces a reusable insight, add an entry to the [usage log](agent-maestro-log.md) and share validated practices in [team learnings](agent-maestro-learnings.md).
