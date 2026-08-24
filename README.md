# Job Tracker

AI-powered job search assistant for CS students. Connects to Gmail, automatically finds job application emails, extracts structured data, and generates interview preparation materials.

## Features

- **Gmail sync** — Fetches and classifies job-related emails (applications, interviews, OAs, rejections, offers)
- **Application dashboard** — Cards grouped by status with color-coded badges
- **Status tracking** — Auto-inferred from emails, manually editable
- **Company snapshot** — AI-generated culture, values, engineering focus, interview themes
- **Interview prep** — Process overview, stage breakdown, preparation checklist
- **Behavioral questions** — Company-specific questions with answer saving
- **Weekly Compass** — A gentle weekly focus, balanced Apply/Connect/Build progress, and one supportive next action
- **Discover Jobs** — Import a JobsDB-style JSON file you are entitled to use, add a role manually, and link confirmed applications to the tracker
- **Personal account** — Keep a current resume, job-title and location preferences, job types, work arrangement, notifications, and privacy details together
- **Gmail interview progress** — A dashboard-top read-only Gmail connection card that starts scans and shows extracted job, interview, assessment, offer, and tracked-role counts
- **Authorized job sources** — User-triggered Greenhouse Job Board and Lever Postings imports, with source-run provenance and no automated job-board scraping
- **Temporary data models** — A safe, user-scoped explorer for tracking, discovery, source-run, document, evidence, requirement, and future fit-analysis records

## Tech Stack

- Next.js 16 (App Router, TypeScript)
- Prisma + SQLite (swappable to Postgres)
- Auth.js v5 (Google OAuth with `gmail.readonly`)
- DeepSeek API through its OpenAI-compatible endpoint
- Tailwind CSS

## Quick Start (Demo Mode)

No credentials needed — try the app with sample data:

```bash
npm install
npm run setup
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). `npm run setup` migrates the database, generates the Prisma client, and seeds 6 sample applications (Amazon, Google, Meta, Stripe, Databricks, Anduril). The app then skips sign-in in demo mode. Run setup once after cloning and again after Prisma schema changes; it no longer blocks every dev-server start.

Demo mode activates automatically when `GOOGLE_CLIENT_ID` is not set. Gmail sync is disabled; AI generation buttons work if you set `DEEPSEEK_API_KEY` in `.env.local`, otherwise they show an error. To use your real Gmail, follow the full setup below.

## Full Setup (Real Gmail)

### Prerequisites

- Node.js 20.19+ (Node 22 is pinned in `mise.toml`)
- A DeepSeek API key

### 1. Google Cloud Console

1. Go to [console.cloud.google.com](https://console.cloud.google.com) → create a new project
2. **APIs & Services → Library** → enable **Gmail API**
3. **APIs & Services → OAuth consent screen**:
   - User type: External
   - Add scope: `https://www.googleapis.com/auth/gmail.readonly`
   - Leave publishing status as **Testing**
   - Add your Gmail address under **Test users** (required)
4. **Credentials → Create Credentials → OAuth client ID**:
   - Application type: Web application
   - Authorized JavaScript origins: `http://localhost:3000`
   - Authorized redirect URI: `http://localhost:3000/api/auth/callback/google`
5. Copy the Client ID and Client Secret

### 2. Environment Variables

```bash
cp .env.example .env.local
```

Fill in:
- `AUTH_SECRET` — generate with `npx auth secret`
- `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` — from step 1
- `DEEPSEEK_API_KEY` — from [platform.deepseek.com](https://platform.deepseek.com/api_keys)
- `DATABASE_URL` — keep as `file:./dev.db` for local SQLite

### 3. Install and Run

```bash
npm install
npm run setup
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Usage

1. Click **Connect with Gmail** on the sign-in page
2. Grant read-only access (you'll see a Google consent screen)
3. Click **Sync Gmail** on the dashboard
4. Wait for classification and extraction to complete
5. Click into any application to see details
6. Generate company snapshot, interview prep, and behavioral questions
7. Save your behavioral answers (autosaves on blur)
8. Use **Weekly Compass** at the top of the dashboard to set a Hong Kong-week focus and gentle Apply / Connect / Build targets
9. Apply progress is counted automatically from application dates; log Connect and Build moments manually when they are meaningful
10. Open **Discover Jobs** to import a user-provided JobsDB-style JSON file or manually save one role; use the original source link to review and apply outside the app
11. Select **I applied — add to tracker** only after applying; the app creates or links one application record without automatic submission
12. Open **Account** to upload a PDF, DOC, or DOCX resume (up to 8 MB) and set job titles, locations, job types, preferred arrangement, optional salary, notes, and reminder settings
13. Use the **Gmail interview progress** card at the top of the Dashboard to connect Google with read-only Gmail access and scan relevant job-search messages
14. Open **Job Sources** to manually import published Greenhouse or Lever employer feeds; open **Data Models** to inspect the temporary development explorer

## Gmail, Authorized Job Sources, and Data Models

The dashboard-top Gmail card uses the existing Google OAuth connection and its `gmail.readonly` scope to start the established scan, classification, extraction, and application-linking pipeline. It shows last scan status plus user-scoped counts of job messages, interviews/assessments, offers, and tracked roles. The app never sends email on the user’s behalf.

The **Job Sources** page supports manual, user-triggered imports from the documented public Greenhouse Job Board API and Lever Postings API. Each run is stored with its source, user-entered board token/site name, filter payload, status, and import summary. It does not submit applications. JobsDB and CTgoodjobs remain limited to the existing user-provided file import or manual original URL workflow because their published terms restrict automated collection without authorization. See [`docs/hong-kong-job-source-research.md`](docs/hong-kong-job-source-research.md) for research details and [`docs/gmail-source-and-models-milestone.md`](docs/gmail-source-and-models-milestone.md) for the implementation design.

The **Data Models** page is a temporary, user-scoped development explorer. It intentionally excludes Gmail message bodies, raw source payloads, and private resume storage paths while showing counts and safe listing/source-run samples.

## Personal Account and Resume Uploads

The protected **Account** page stores user-owned career settings, including a display name, professional headline, desired job titles, preferred locations, job types (including permanent and part-time), work arrangement, optional salary, notes, and notification preferences. Resume files are accepted as PDF, DOC, or DOCX files up to 8 MB. The local development setup stores the file outside public assets in the ignored `.data/resumes/` directory and stores only metadata in SQLite; the document is served only through an authenticated owner route. For a production deployment, replace the local document adapter with private persistent object storage before relying on uploads across releases.

## Discover Jobs

Discover Jobs is a private import and organization workspace. It accepts a JSON array (or an object with a `jobs` array) using the supplied prototype’s fields: `job_id`, `title`, `company`, `location`, `salary`, `job_url`, `scraped_at`, and optional `description`. `title`, `company`, and `job_url` are required. Exact re-imports do not duplicate listings or snapshots; changed records preserve a new snapshot. The app does **not** fetch, scrape, or submit to job boards. It only stores job information the user provides and keeps the original source URL available for user-controlled review.

See [`docs/imported-job-discovery.md`](docs/imported-job-discovery.md) for the data contract and workflow, and [`docs/jobsdb-source-access.md`](docs/jobsdb-source-access.md) for the published JobsDB access boundary.

## Weekly Compass

Weekly Compass is a calm planning aid rather than a streak or daily-quota system. Each week starts on **Monday in Hong Kong time** (`Asia/Hong_Kong`) and preserves past plans. A new plan begins with targets of **3 Apply / 2 Connect / 2 Build**. Apply is derived automatically from `Application.appliedDate`; Connect and Build are intentionally small manual activity logs. When an Apply, Connect, or Build action occurs today in Hong Kong time, the dashboard shows the supportive state: **“You moved forward today.”**

The demo seed creates the current Hong Kong-week plan with the focus **“Build momentum across applications, conversations, and interview preparation.”** and one Connect plus one Build moment. It is safe to re-run: the plan and activities are upserted before the existing application-data seed guard, so existing demo databases receive the current-week Compass data without duplicating it.

The complete product specification is retained in [`docs/weekly-compass-milestone-1a.md`](docs/weekly-compass-milestone-1a.md).

## Known Limitations

- **7-day token expiry**: Google's Testing-mode OAuth apps expire refresh tokens every 7 days. When this happens, sign out and reconnect. This is a Google limitation that goes away once the app is verified and published.
- **Classification quality**: The Gmail pre-filter query is intentionally broad; DeepSeek does the precise filtering. Some false positives may slip through — delete mis-identified applications from the detail page.
- **Merge accuracy**: Company/role normalization handles most variants but isn't perfect. If the same application appears twice, delete the duplicate.

## Development

```bash
# Run tests
npm test

# Run dev server
npm run dev

# Re-run one-time database setup after schema changes
npm run setup

# Requeue false/other results after a failed classifier migration
npm run classify:requeue

# View database
npx prisma studio

# Reset database
rm prisma/dev.db && npx prisma migrate dev
```

## Manual E2E Checklist

- [ ] Sign in with Google → consent screen shows `gmail.readonly`
- [ ] Dashboard shows after redirect
- [ ] Account row in Prisma Studio has both `access_token` and `refresh_token`
- [ ] Sync → progress bar advances → applications appear
- [ ] Re-sync → no duplicates
- [ ] Click into application → email timeline renders
- [ ] Edit status → survives reload
- [ ] Re-sync → manual status not overwritten
- [ ] Generate company snapshot → content appears
- [ ] Regenerate → content updates
- [ ] Generate interview prep → stages and checklist render
- [ ] Generate behavioral questions → questions appear
- [ ] Type an answer → blur → "Saved ✓"
- [ ] Regenerate questions → answered questions preserved
- [ ] Delete application → redirects to dashboard
- [ ] Sign out → redirects to sign-in page

### Weekly Compass

- [ ] In demo mode, the current-week focus and 3 / 2 / 2 targets appear above the application groups
- [ ] Edit focus and targets → reload → values persist
- [ ] Log a Connect activity → Connect progress increases and the moment appears in the current-week history
- [ ] Log a Build activity → Build progress increases and the moment appears in the current-week history
- [ ] Link an activity to an owned application → the application appears in the activity history
- [ ] Apply progress counts only applications dated in the current Hong Kong week
- [ ] A meaningful action today shows **“You moved forward today.”**
- [ ] A zero-target lane is not suggested as the next action
- [ ] Current-week planning does not remove the previous-week plan from the database
- [ ] At narrow width, controls remain visible and keyboard focus is clear
- [ ] Existing Gmail sync, application detail, and preparation flows continue to work
