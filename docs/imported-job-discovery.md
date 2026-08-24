# Imported Job Discovery

## Scope

This feature adds a source-compliant discovery workspace to Job Tracker. It does not collect data automatically from JobsDB or any other public job board. Instead, the signed-in user can import a JobsDB-style JSON file they are entitled to use or add an individual job manually, retain the original source URL, browse a personal shortlist, and mark a role as applied after they complete the application themselves.

## Supported input contract

The importer accepts a JSON array or an object with a `jobs` array. Each job follows the useful schema from the supplied prototype:

```json
{
  "job_id": "123456",
  "title": "Junior Data Analyst",
  "company": "Example Company",
  "location": "Hong Kong",
  "salary": "Not Disclosed",
  "job_url": "https://hk.jobsdb.com/job/123456",
  "scraped_at": "2026-08-24T00:00:00Z",
  "description": null
}
```

`title`, `company`, and `job_url` are required. `job_id`, `location`, `salary`, `scraped_at`, and `description` are optional, allowing the same pipeline to accept a manual job record. The application never fetches the provided URL; it only stores and links to it.

## Domain model

| Model | Responsibility |
|---|---|
| `JobListing` | A user-owned canonical job card with normalized company/role values, source identity, original URL, decision, optional notes, and an optional linked tracker application. |
| `JobSnapshot` | Immutable source evidence captured from a user-provided import or manual entry. A content hash prevents duplicate snapshots while preserving material changes. |

The importer identifies a listing through the user, source, and source key. For a JobsDB-style import, the source key is the supplied job ID; when it is unavailable, the URL becomes the stable identity. Exact re-imports update `lastSeen` without making a duplicate listing or snapshot.

## User journey

1. The user opens **Discover Jobs** from the primary application navigation.
2. They either import a JobsDB-style JSON file or use the manual entry form.
3. The app validates the input and shows a summary of received, valid, rejected, new listing, new snapshot, and unchanged counts.
4. The user filters their personal imported roles, opens the original posting in a new tab, records a small note, or marks a role as skipped.
5. Only after applying outside the product does the user select **I applied — add to tracker**. The app creates or links one `Application` without duplicate records and preserves the original job source link.

## Explicit boundaries

The feature remains a personal import and organization tool. It does not scrape, crawl, bypass access controls, submit applications, or infer that an application has been submitted. The original source URL remains visible so the user retains control over visiting and applying through the job board.
