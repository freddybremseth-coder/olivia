# Verified legacy image migration — copy stage only

Production read-only inventory on 2026-12-13:
- 15 legacy JPEG objects, 0 private objects at inspection.
- 30 direct references, 15 distinct URLs: 15 farm_media_evidence and 15 pruning_history.images. No unmatched object or reference.
- All 15 media URLs use the expected project and legacy public Storage path.
- No matches in farm_observations.image_urls, olive_variety_references.image_urls, pruning_history.after_images, or the checked website_posts, donaanna_products, content_publication_media, media_assets, farm_agent_assessments, farm_knowledge_items, farm_issues and farm_questions rows. External clients, caches, backups and other fields are not proven free of references.

## Copy-only operator procedure

Use a trusted local shell with the repository dependencies installed, an authorized super_admin session, and a secure directory outside the repository. Set OLIVIA_PUBLIC_KEY (publishable/anon key) and OLIVIA_ACCESS_TOKEN (short-lived user JWT) locally via your approved secret handling procedure. Do not send tokens to chat, use service-role credentials, commit manifests or upload them as CI artifacts. The connector used during development has SQL metadata access but no authenticated object upload/download action.

1. Run `node scripts/olivia-private-media-copy.mjs --plan --manifest /secure/path/olivia-media.json`. This is read-only against Storage and database; it creates a restricted local manifest. The program fails closed unless the expected 15 objects and 30 references match. It hashes every original.
2. Review the manifest and confirm the exact migration snapshot. Re-audit if any objects or references change. The script does not use arbitrary external URLs.
3. Run `node scripts/olivia-private-media-copy.mjs --copy --manifest /secure/path/olivia-media.json` only after review. It rebuilds and compares the full manifest, copies via Storage API with upsert:false, and verifies the private copy's byte length and SHA-256. A lost acknowledgement is recovered only by matching bytes. The local .verified.json receipt is produced only when all 15 copies pass. Retrying after a partial run reuses destination paths; no public copies are removed.
4. Stop. The script intentionally cannot modify database references or make the legacy bucket private. Before switching references, recheck the complete inventory, verify the receipt against Storage, and use an atomic compare-and-swap migration of the exact old media and pruning history references with audit and rollback. Validate all authorized readers and B2B/anonymous isolation. Only then assess removal of the legacy public access separately.

The existing public bucket remains public. Existing files are not moved or deleted by this phase. A private copy is not evidence that the source has become private.

## Olivia administrator workspace

After the administrator panel and its legacy-bucket SELECT migration are deployed, sign in as a super_admin, open Innstillinger → Bildepersonvern · eldre gårdsbilder, and choose Kartlegg og kontroller originaler. The browser reads the full expected snapshot and hashes the originals. Review the counts and approve Kopier og verifiser. Do not leave the page during the operation. On interrupted copy, re-plan and repeat; the destination is identical to the CLI path and previously verified copies are not overwritten. The UI displays only counts, not object URLs or credentials.

The legacy-bucket SELECT policy was tested in a rolled-back SQL transaction: super_admin sees all 15 object metadata rows; farmer, B2B and anon see zero. This is metadata/API inventory access, not a change to the already public object URLs. The new private bucket retains its existing internal-role upload and read authorization. No automatic copy or reference replacement occurs when opening settings. A success message verifies copies in that session; the database reference switch still needs fresh verification and an audited transaction.

## Production reference cutover — 2026-12-14

The administrator reported completion of the copy-only operation. Read-only catalog checks confirmed exactly 15 originals and 15 private copies; every expected source scope matched one target, all 15 MIME types and lengths matched, and original update timestamps preceded target creation. The operator reported the client-side verified copy complete; the SQL connection cannot independently download object bytes.

Executed `scripts/sql/olivia-legacy-media-reference-switch.sql` as a one-time transaction after a rolled-back forward test (15 files / 30 references) and a rolled-back combined forward/reverse test (30 restored references). It preserves array order and other history fields, checks exact old references and target metadata, creates a restricted rollback mapping, and refuses inventory drift. Post-commit readback: 15 private objects, 30 private references, zero legacy references in the affected image fields, 15 verified mapping joins. All 15 originals still exist; the old bucket is still public. No publication records were changed. Authenticated and anon roles have no SELECT privilege on the private audit table.

The rollback script is `scripts/sql/olivia-legacy-media-reference-rollback.sql`; use only after review, while original links remain public, and only if all mapped positions and originals still match. No automatic rollback or further migration is performed. These scripts are intentionally outside general schema migrations because they depend on the exact live data snapshot.

Before closing the public bucket: confirm authorized display of migrated pruning history and GEO-linked photos on a real device, re-audit other consumers and any legacy queue entries, and review public access separately. An old cached page may still hold original URLs. No claim is made that previously disclosed URLs or cached bytes can be recalled.
