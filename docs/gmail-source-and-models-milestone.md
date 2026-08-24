# Gmail, Authorized Sources, and Data Models Milestone

## Gmail dashboard module

A top-of-dashboard card will show the Gmail connection state, last sync, processing status, interview/assessment/offer message counts, and a visible **Scan Gmail now** action. The existing OAuth scope remains read-only and the existing extraction pipeline remains authoritative. Demo mode will explain how to configure Google OAuth instead of attempting a scan.

## Authorized job discovery

The new **Job Sources** page will support one-off imports from two documented public ATS feeds:

1. **Greenhouse Job Board API**: user supplies an employer board token and company name. The server requests the documented public jobs feed, converts records to the existing import contract, and links to the source posting.
2. **Lever Postings API**: user supplies an employer site name and company name. The server requests published postings in JSON mode, converts records to the existing import contract, and links to Lever's hosted posting/application URL.

Each run is manually initiated, bounded to 100 results, uses validated site tokens only, and does not submit applications. JobsDB and CTgoodjobs remain file-import/manual-link only because their terms do not permit the requested automation without written authorization.

## Data-model scaffold

The schema will add:

| Model | Purpose in this milestone |
|---|---|
| `SearchProfile` | User-owned reusable source configuration; scheduling remains disabled. |
| `SearchRun` | Provenance for manual Greenhouse/Lever imports: source, query payload, status, counts, and errors. |
| `CandidateDocument` | Version-aware reference to a private uploaded resume; text extraction remains pending. |
| `CandidateEvidence` | Reviewed evidence schema scaffold for later CV extraction and fit explanations. |
| `JobRequirement` | Structured responsibility/qualification/constraint scaffold linked to a job snapshot. |
| `JobAnalysis` | Transparent future fit-analysis scaffold linked to a job snapshot. |

## Temporary inspection pages

- `/sources` provides the research-backed adapter interface and source-policy cards.
- `/data-models` displays model purposes, record counts, and safe, user-owned samples for inspection. It is explicitly labelled as a temporary development explorer.
