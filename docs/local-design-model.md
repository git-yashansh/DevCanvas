# Local design model

## Gemini + ML

Architecture Generator and Database Designer default to **Gemini + ML**. The browser scores the brief and shows module suggestions. Add or remove modules before continuing. The requirements interview can refine the brief. The browser scores the reviewed text again, retaining manual choices, and passes compact service responsibilities, candidate entities and references to Gemini. The reviewed requirements take priority. Gemini can design outside the 12 modules and can reject irrelevant predictions. This is inference with extra context. No Gemini weights are trained.

For linked projects, the generators share a compact description of the other saved artifact. The handoff link also works on standalone designs. This context includes service names, technologies, edges or table and column names. Gemini receives the reviewed brief and these structural hints. Keep secrets out of descriptions and identifiers. Use **Local neural model** for generation without a Gemini request, or **Cloud AI** to bypass the local suggestions.

Full project generation adds model guidance to the background job prompt after the interview. The saved project description stays unchanged. Hints are omitted as needed to fit the 50,000-character job limit. Revisions use the new architecture to inform the schema, then supply both to the API generator. Full jobs use PostgreSQL. Standalone database generation honors the selected dialect.

Standalone hybrid results and revision proposals undergo structural checks before use. An invalid graph or schema can trigger one additional Gemini request. A second failure leaves the existing artifact untouched. These checks cover references, required fields and basic SQL shape. Review the output before deployment. They cannot prove business correctness or safe SQL execution.

The web build contains the hybrid workflow. Deploy the updated Supabase functions `generate-architecture`, `generate-database-schema` and `project-jobs` with their shared modules to enable the server changes. The two generators switch to Gemini 3.1 Flash-Lite after a 503 or 504 from the primary model. Set `GEMINI_DESIGN_FALLBACK_MODEL` to choose a different fallback, or set it to the primary model name to disable switching. Background jobs stop before publishing a structurally invalid architecture or schema. Use Resume to retry that stage.

## Local-only generation

Open Architecture Generator or Database Designer and select **Local neural model**. Enter a short English description, for example “An online marketplace with orders, warehouse inventory and payments”. Review the selected modules before generating. Click a module to add or remove it. Editing the prompt resets manual choices. The link on a generated design carries the module list and dialect to the other generator. Review the selection again and generate the second artifact. Changes to individual services or columns are separate edits and do not propagate through this link.

## How it works

The model predicts one or more of 12 modules using binary word indicators, 48 hidden ReLU units and independent sigmoid outputs. Modules scoring at least 0.5 are selected. The scores are uncalibrated. The browser loads the model weights on demand. Local mode skips the AI requirements interview and does not send the prompt to Gemini. Opening and saving projects still uses Supabase. A linked architecture is saved automatically after generation, with confirmation before replacement. Database designs use the existing Save action.

The architecture builder creates a client, an application API, logical modules and a relational database. It adds supporting services for selected workflows. The schema builder creates tables, indexes, foreign keys and SQL for the selected dialect. These are authored templates. The network learns module selection only. Local designs have no cost forecast. The zero and empty breakdown in the stored architecture are compatibility placeholders.

## Training and verification

Run these commands at the repository root with Python 3 and NumPy installed.

```sh
python ml/design/train.py
npx vitest run apps/web/src/features/design-ml
npm run build
```

The trainer uses a fixed seed, binary cross-entropy gradients and Adam. The vocabulary and 4,080 training rows come from synthetic phrases in the script. No customer data or feedback is collected. Training writes the vocabulary and rounded weights to `apps/web/src/features/design-ml/weights.json`. Review the diff and the evaluation output before releasing changed weights. Adding a new module requires corresponding schema and architecture support and tests.

Version 1 matched all expected labels on 18 of 20 manually written prompts. These probes share vocabulary with the training set and are a development check only. “A personal recipe book” triggered booking. “Track events in dashboards for product usage” added commerce. Test on independent, permissioned real briefs before estimating general performance.

## Limits

Word presence cannot reliably capture negation, unusual terminology, multilingual prompts, scale, tenant isolation or industry-specific constraints. The default schema assumes application-assigned IDs and user accounts. Verify permissions, tenant boundaries, retention and business constraints before deployment. Review generated SQL against a disposable database. Use Cloud AI for custom designs outside these modules. No model training occurs during regular use.
