# Hong Kong Job Source Research

Updated: 24 August 2026

## Decision

The application will not scrape JobsDB, CTgoodjobs, LinkedIn, or other public job-board pages without written authorization. It will retain the existing user-provided JSON import and manual URL workflow for those sources.

It will add user-triggered adapters for **official public ATS job feeds**. The initial adapters are Greenhouse Job Board API and Lever Postings API. These are employer-specific feeds, so the user supplies the employer's public board token/site name and may restrict results to Hong Kong.

## Findings

| Source | Access finding | Product treatment |
|---|---|---|
| JobsDB Hong Kong | Its terms prohibit data mining, robots, screen scraping and similar automated collection without prior written consent. They also prohibit copying/aggregating job content and automated querying unless a permitted technical interface applies. | Do not automate. Continue file import and manual original-URL entry only. |
| CTgoodjobs | Its terms limit content to personal, non-commercial use and prohibit copying, reproducing, storing, adapting, or changing content without prior written consent. | Do not automate. Continue manual import/URL entry only. |
| Greenhouse | The official Job Board API is designed to programmatically retrieve public job-board and posting information for a custom career site. Candidate application POST requires an employer API key. | Implement user-triggered public listing import only; link users to the official application URL. |
| Lever | The official Postings API documents public published postings under `https://api.lever.co/v0/postings/{site}?mode=json`, including location, description, hosted URL and apply URL. Lever recommends its hosted application form. | Implement user-triggered public listing import only; link users to the official application URL. |
| Hong Kong government vacancies | DATA.GOV.HK publishes hourly-updated recruitment-advertisement data for government vacancies. The public dataset page was identified, but a stable machine-readable resource URL was not exposed in the inspected page response. | List as a research candidate; do not automate until the documented resource endpoint and applicable terms are verified. |

## Implementation safeguards

1. Server-side requests only to documented Greenhouse and Lever public listing feeds.
2. User initiates each collection; no scheduled jobs or background polling.
3. Maximum response size and listing count are bounded.
4. Normalize imported records through the existing job validation, identity, snapshot, and duplicate-safe persistence pipeline.
5. Do not submit applications. Every listing links to the source's official application URL.
6. Retain source name, board/site token, original URL, and collection time in the imported record.

## References

1. JobsDB Hong Kong, [Website Terms and Conditions](https://hk.jobsdb.com/terms).
2. CTgoodjobs, [Terms & Conditions](https://www.ctgoodjobs.hk/terms-conditions).
3. Greenhouse, [API overview](https://support.greenhouse.io/hc/en-us/articles/10568627186203-Greenhouse-API-overview).
4. Lever, [Postings API](https://github.com/lever/postings-api).
5. Hong Kong DATA.GOV.HK, [Recruitment advertisements for government vacancies](https://data.gov.hk/en-data/dataset/hk-csb-csb-gov-vacancies).
