# App Builder

Describe an app on Home, review the questions and continue. DevCanvas saves the revised brief and opens the project while its six design stages run. Resume a failed stage from the project. Once the designs and schema SQL are available, open **App builder** and request the first build. Opening the workspace does not spend a message.

## What gets generated

The first request sends excerpts of the six designs, the brief and the request to Gemini. The generated React interface, CSS, preview adapter, Express routes and route tests are combined with a Vite project, Supabase Auth, PostgreSQL connection, exported schema, setup instructions and design documents. Subsequent requests include those five editable source files and up to three recent conversations. They replace complete changed files and preserve unrelated files. The remaining files can be edited manually. Changes to the project blueprint do not automatically migrate a running database or rewrite exported SQL.

The preview runs in a sandboxed iframe using the generated in-memory preview adapter. It has no DevCanvas session, live database connection or authenticated backend. Use the phone control to check a narrower layout. Restarting the preview resets its example data. Supported frontend source is React JSX and CSS with React as the only imported library. Use the full code workspace for additional files or libraries.

**Code** opens the editor. Save edits before another AI request. **Changes** compares your draft with the latest saved version or two saved checkpoints. Restoring creates another checkpoint. **History**, **Tests** and **GitHub** open the existing workspace tools. Download the ZIP and follow BUILDER.md. Run the included Node route checks with npm test in a trusted development environment. The Studio Vitest runner handles separate .test files.

## Responsive preview

Open Preview and use the screen icon beside Restart to choose Phone, Tablet or Laptop. Rotate swaps the viewport dimensions without restarting the app. Scroll the preview area when the selected size exceeds the available space. Fit workspace returns to the available panel size. These presets change CSS viewport dimensions only. Test touch input and browser behavior on real devices before release.

## Metering

Each successful initial build or AI edit consumes one Builder message. Five free messages are available per account across all projects each UTC day. Manual edits, exports, interview questions, blueprint generation, and failures consume no Builder messages. The server reserves a slot before generation and writes the checkpoint, receipt and usage in one transaction. Deleting the project removes its chat but leaves the daily usage ledger. A stalled reservation expires after five minutes.

Settings → Workspace usage shows provider-reported totals for Builder requests, including any measured repair attempts. Missing provider usage is not estimated. These totals exclude unrelated AI endpoints. Accounts default to free. Only administrator-managed Supabase Auth app metadata with plan pro, team or enterprise bypasses the daily message limit. No checkout or subscription provisioning is included.

## Release review

The generated project is a code draft. Syntax and path checks do not verify business rules, tenancy, access policies, API contracts, data migrations or test coverage. Review all generated code and SQL before running them. Set up a separate Supabase Auth project and database for the generated app. Never copy DevCanvas credentials into an export. Test with multiple users and verify ownership rules, error handling and deployment configuration.

The backend requires the project snapshots and generation job migrations, the project_builder migration and the project-builder Edge Function. The function uses the existing Supabase server variables and Gemini credentials. To test locally run Deno test with environment access on supabase/functions/project-builder/generate_test.ts. No migration is executed against an end user's generated database by this feature.
