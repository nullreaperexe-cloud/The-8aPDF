# Private health monitor

Open `/health` in the same tab as the admin session, or sign in on the private screen. The public shell contains the canvas and a form. The Node handler authenticates both reads and chat through a Supabase RPC **before** reading any cached result. The calendar entry point dispatches the reserved health route so Hobby needs no additional function. The normal calendar handler has no monitoring side effects.

## Access and recovery

Install `db/health.sql` once, in one transaction, on a new environment. It is already installed for the primary project. The private singleton accepts one verified auth UUID. Set it privately from a trusted SQL console. Never commit the owner's ID or email. Only an enabled super-admin with a matching, live Supabase session passes. There is no password fallback during a Supabase outage. A missing owner row locks the route. No existing account or RLS policies need changing.

To revoke access, remove the private singleton in the SQL console and end the active Auth session. To undo the feature, revert the health commits or redeploy the previous main commit. Once no version uses the RPC, the only database objects added are the public function `public.orb_health_metrics()` and the dedicated schema `orb_health` containing its helper and owner table. Do not remove unrelated objects.

## Automation

Automation reads the public Library Sync workflow, the running job and individual steps from GitHub. The timer derives from the start and completion timestamps. The job poll runs only while the view is open and visible, every 120 seconds with public access or 20 seconds with a token. The run listing uses a separate five-minute cache without a token. The last completed report is independent of the running job. No automation configuration or jobs are changed by the monitor.

## Production settings

Configure these optional values only in Vercel server environment settings, then redeploy. Never prefix them for browser access. No provider key is required to sign in.

- `GROQ_API_KEY` enables GPT-OSS 20B ranking. The server converts chat into a topic and intent, sends only structured signals and maps validated IDs to local evidence and fixes. Chat and daily review are on demand. A failed model call leaves the other checks available.
- `HEALTH_GITHUB_TOKEN` enables automatic sync artifact reads. Use a fine-grained token limited to read-only Actions and Contents on the two repositories. Only the small count report matching the current completed run and GitHub SHA-256 digest is parsed. `HEALTH_SYNC_RECEIPT` optionally holds a base64 copy of a verified sync-counts ZIP. It cannot match another report unless the bytes are identical. It can be removed when automatic access is available. A green workflow does not verify Drive copies.
- `HEALTH_VERCEL_TOKEN` enables latest production deployment details. Use only a token scoped to the intended team with the minimum available read access. Leave disconnected if suitable access is unavailable.
- `HEALTH_USAGE_JSON` accepts an owner-provided billing snapshot. Supported keys are ISO `at`, numeric `egressGB`, `cachedGB`, `transferGB`, `invocations`, ISO `supabaseReset` and `vercelReset`. Include a `previous` object with an earlier `at` and comparable counters in the same cycle for a simple rate projection. Values expire after 24 hours. A deployment token does not automatically connect billing. Never estimate usage from database or PDF file size.

## Interpretation and validation

Each measured node contributes one point for OK, half for warning or zero for critical. Unconnected systems do not earn points. Always check the coverage beside the score. A green node speaks only for its listed measurements. Session availability counts noncritical samples among the last 60 measured samples. The timeline holds the last 300 events in memory. Times on individual checks may differ from the scan time. This monitor does not run when closed. No timers run external jobs.

The public build snapshot supplies search input and eligible URLs. At most eight unique approved links enter a rolling round every four minutes per cache. HEAD never follows redirects, never reads file bodies and excludes Supabase Storage. A header check does not validate PDF contents. Title search tests the shared ranker. The site check does not collect visitor analytics. Local console performance readings are labeled separately. Upload and secret indicators are source checks, not a security audit. No log text is sent to Groq.

Run `node --test tests/health.test.mjs` and `node tests/health-browser.mjs` with Playwright Chromium or set `CHROME_PATH`. Browser tests intercept network calls in an isolated test context. Run the regular performance build and check the preview shell, unauthorized health endpoint, calendar, admin and public routes before release.
