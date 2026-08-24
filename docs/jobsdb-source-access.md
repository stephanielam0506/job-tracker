# JobsDB Source Access Boundary

## Assessment date

24 August 2026

## Decision

This project must **not** automate scraping, crawling, searching, copying, or harvesting of JobsDB listings from `hk.jobsdb.com`.

JobsDB’s Hong Kong Website Terms and Conditions state that users may not use “data mining, robots, screen scraping, or similar automated data gathering, extraction or publication tools” without prior written consent. The terms also prohibit automated processes that access, query, search, copy, collect, mine, or harvest information unless JobsDB provides a specific technical interface and its applicable terms are followed. [1]

The project therefore supports JobsDB only through one of the following compliant routes:

| Route | Permitted use in this project | Requirement |
|---|---|---|
| User-provided import | The user uploads a JobsDB-style JSON/CSV export or manually pastes structured job details they are entitled to use. | Preserve source, collection time, original URL, and the user-provided payload; never fetch the listing automatically. |
| Authorized API or written approval | The application calls a documented JobsDB/SEEK interface. | The user supplies the authorization and any required credentials; implementation must follow the applicable API terms. |
| Manual handoff | The user visits JobsDB themselves and saves/pastes one job URL or job description into the tracker. | The app treats the supplied material as user-provided evidence and links back to the original posting. |

This boundary is intentional. It preserves the planned discovery, import, canonical-listing, and fit-analysis roadmap without violating the source’s published access rules. The application must never bypass access controls, CAPTCHAs, rate limits, authentication, or source restrictions.

## Reference

[1]: https://hk.jobsdb.com/terms "JobsDB Hong Kong Website Terms and Conditions, sections 7 and 9"
