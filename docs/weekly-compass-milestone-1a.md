# Weekly Compass — Milestone 1A

## Purpose

Weekly Compass is a calm dashboard anchor for the Job Tracker. It helps a signed-in job seeker choose a focus for the week, keep a gentle balance between applying, connecting, and building skills, and identify one manageable next action each day.

> Weekly Compass is a planning aid, not a punitive productivity tracker. It must never use streaks, overdue messages, red failure states, or daily quotas.

This milestone deliberately precedes the much larger PostgreSQL and job-ingestion work. It must **extend** the existing Gmail-aware application tracker and interview-preparation experience, not replace it.

## Product behavior

The authenticated dashboard contains one Weekly Compass card with the following behavior.

| Capability | Requirement |
|---|---|
| Weekly focus | The user can create and edit one concise focus statement, for example “Prioritize junior data and AI workflow roles.” |
| Three balanced lanes | **Apply** measures applications submitted; **Connect** measures recruiter or networking outreach; **Build** measures interview practice, portfolio work, or skill development. |
| Gentle targets | The user can edit weekly targets. A new plan starts at **3 Apply / 2 Connect / 2 Build**. |
| Apply progress | Apply is calculated automatically from the existing `Application.appliedDate` values that fall within the current week. It does not create duplicate activity records. |
| Connect and Build progress | The user can log concise, manually entered Connect or Build activities with an optional note and, when useful, an optional application link. |
| Current-week rule | Weeks start on Monday in `Asia/Hong_Kong`. Previous weeks remain stored and must never be overwritten. |
| Today’s anchor | The card shows a deterministic, supportive next action derived from the least-complete active lane. |
| Positive today state | After at least one meaningful action today in Hong Kong time, the card displays **“You moved forward today.”** |

## Activity model

The feature adds two durable models while retaining the existing application model as the Apply source of truth.

| Model | Required shape | Purpose |
|---|---|---|
| `WeeklyPlan` | `id`, `userId`, `weekStart`, `focus`, `applicationTarget`, `connectionTarget`, `learningTarget`, `createdAt`, `updatedAt`; unique `(userId, weekStart)` | Stores one user’s weekly intention and gentle targets. |
| `JobSearchActivity` | `id`, `userId`, `type` (`CONNECT` or `BUILD`), `note`, `occurredAt`, optional `applicationId`, `createdAt` | Records a meaningful manually logged connection or build action. |
| Existing `Application` | Existing `appliedDate` | Remains the only source for automatic Apply progress. |

All persisted timestamps remain normal UTC-backed Prisma `DateTime` values. The feature calculates Hong Kong-local days and Monday-to-Monday week boundaries explicitly with the `Asia/Hong_Kong` IANA timezone.

## Deterministic anchor rules

Progress is derived at read time rather than stored as duplicated totals.

| Lane | Completed count | Target | Anchor when selected |
|---|---|---|---|
| Apply | Current-week applications with `appliedDate` | `WeeklyPlan.applicationTarget` | “Choose one strong role and submit an application.” |
| Connect | Current-week `CONNECT` activities | `WeeklyPlan.connectionTarget` | “Send one thoughtful outreach or follow-up.” |
| Build | Current-week `BUILD` activities | `WeeklyPlan.learningTarget` | “Spend a focused block on interview practice, your portfolio, or a skill.” |

The selection logic follows this fixed order:

1. If there is an Apply, Connect, or Build action today in Hong Kong time, show **“You moved forward today.”**
2. Otherwise consider only lanes with a non-zero target that are still below target.
3. Select the lane with the lowest completion ratio: `completed ÷ target`.
4. Resolve ties predictably in this order: **Apply**, then **Connect**, then **Build**.
5. If all active targets are met but there was no action today, show a gentle optional-next-step message rather than a warning.

## Interaction and accessibility principles

The card belongs near the top of the dashboard, after the existing sync/demo notice and before application status groups. It must use the existing Tailwind visual language, remain keyboard reachable, show visible focus treatment, support narrow screens, and give immediate but unobtrusive save feedback. Manual activity submission updates progress, the anchor, and the today-completion state after a successful persisted write.

The feature uses the application’s existing authenticated server-action and `revalidatePath` convention. Every database read and write is scoped to the current user; an activity may not be linked to another user’s application.

## Exclusions

The following are specifically outside Milestone 1A:

| Excluded item | Reason |
|---|---|
| Streaks, missed-day messages, overdue tasks, failure states, daily quotas, or general task management | These conflict with the intended supportive product experience. |
| Automatic logging of all interview preparation as Build activity | The initial milestone validates the manual logging flow only. |
| PostgreSQL migration, CV intake, JobsDB import, discovery views, fit ranking, scheduled work, email sending, scraping, or automatic application submission | These are separate roadmap items and would turn this focused milestone into a much larger project. |
| Changes to Gmail access | Gmail remains read-only; Compass only reads existing application dates. |

## Definition of done

Weekly Compass is complete when a signed-in user can create and edit a current Hong Kong week focus and targets; see automatically derived applications; add durable Connect and Build records; receive a tested deterministic next action; receive a supportive positive state after an action today; revisit later weeks without losing records; and continue using Gmail sync, application tracking, interview prep, demo mode, and all existing flows unchanged.

Automated verification must cover Hong Kong week boundaries, target-zero behavior, deterministic tie-breaking, today-completion behavior, persistence, ownership checks, previous-week retention, and tracker regression checks.
