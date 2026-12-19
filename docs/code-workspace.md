# Code workspace

Open **Projects → Code workspace** on a project. The first draft contains a README and the project's existing design artifacts. Save a checkpoint before running tests or previewing the app. Each checkpoint stores up to 4 MiB of JSON. Changes remain in memory until saved.

## Review a change

1. Open **Code**, add a file, and edit it or request an AI draft. The UI and API generators also offer **Generate tests**. This imports the generated artifact into the draft and requests a test from the AI service.
2. Inspect **Changes**. AI review sends the selected file and excerpts of changed files to the configured model. Review any sensitive data first. Secret detection is heuristic.
3. Name and save the checkpoint. If another tab saved first, export the draft before reloading. Selecting an older checkpoint replaces the draft. Saving it creates another revision.
4. Open **Readiness** to inspect the current revision's test status, environment names, dependency hints and SQL warnings.

## Verify a project

For a minimal check, create `tests/example.test.ts` and save it.

```ts
import { expect, it } from "vitest";
it("normalizes a project name", () => {
  expect("  Orbit ".trim()).toBe("Orbit");
});
```

Open **Test & Verify** and run the checkpoint. Choose all Vitest files or select individual files. Only full runs count towards release checks. Playwright specs require a separate browser-enabled environment. The browser sandbox has network access and requires cross-origin isolation. Use the reload link if prompted. Run only trusted projects. Preview always uses the browser sandbox and requires an index.html file.

Under **Settings → Tests & preview**, set the execution environment, test timeout (default two minutes), preview duration (default ten minutes), coverage and console preferences. Turning off detailed reports keeps future status and counts but omits stored logs, case details and coverage. The live console retains the most recent 20,000 characters. Review logs before sharing them. Redaction is best effort. Editor and generator preferences are scoped to your account in this browser.

## Offline test runner

Use Node 24, Docker with Linux containers, and the project's existing Supabase URL and anonymous key in `.env`. From the project root run `npm run runner:build`, then `npm run runner:test`, then `npm run dev:isolated`. Open the Vite address printed in the terminal (normally http://127.0.0.1:5174). The standard `npm run dev` command keeps the browser runner available without Docker.

The runner verifies the Supabase session and reads the saved checkpoint under the caller's row-level permissions. It passes files to a disposable container over stdin. No host directories or Docker socket are mounted. The container has no external network, a read-only root filesystem, temporary working storage, 1 CPU, 768 MiB of memory and a 96-process limit. The service allows two concurrent jobs and one per user per process. It accepts up to 1,000 files, 4 MiB of JSON and 300 Vitest files. It cancels runs above 512 KiB of console output. Only the dependencies installed in `runner/Dockerfile` are available. Add reviewed packages to the image and rebuild for other frameworks.

For a hosted deployment, run `node --env-file=.env runner/start.mjs` on a dedicated runner host with the image built. Proxy same-origin POST requests for `/api/test-runner` to loopback port 8787 with buffering disabled, preserving authorization and disconnects. Set `VITE_ISOLATED_RUNNER=true` when building the frontend only after the endpoint is available. Static hosting alone cannot run Docker. Keep the runner separate from production data services. This implementation uses local process limits and user-submitted test results, so treat reports as developer feedback, not release attestations.

## GitHub and migrations

Connect a repository using owner/name and a branch. Private access and publishing require a GitHub token held in the tab's component memory. Compare the branch, select a text file and review both sides. Pull replaces that file in the draft. Save to persist it. Publishing creates a feature branch and pull request for selected files. Remote deletions require manual review.

Save the schema in Database Designer and open **Review migration**. The first comparison assumes an empty schema. Later comparisons use the last recorded schema, regardless of deployment status. Check for drift before applying scripts. Forward SQL goes into supabase/migrations and inverse SQL into rollback. Test both against a disposable copy. Inverse DDL cannot restore lost rows.

## Maintainer checks

Run `npx vitest run apps/web/src/features/studio` and `npm run build`. The tests mock GitHub and WebContainer processes. Before release, test with a disposable repository and an authenticated project, including failed tests, preview startup, PR creation and a schema round trip.
