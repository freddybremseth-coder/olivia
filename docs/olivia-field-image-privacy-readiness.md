# Olivia field image privacy and offline recovery

Read-only production inventory, 2026-12-13:

- Existing `olivia-field-observations` bucket is public. Its upload, update and delete policies require an internal Olivia role. Public object URLs are not an authorization boundary.
- 15 objects were found, all under agent-evidence. The media evidence table has 10 field_consultant and 5 pruning references to this bucket. No offline-v1 objects were present at inspection.
- No direct references were found in farm_observations.image_urls, olive_variety_references.image_urls or commerce_products.image_url. These counts do not prove that no other references exist in JSON, old client caches, public pages or external systems.
- No image contents, addresses or credentials are recorded in this inventory.

## Migration criteria

1. Keep public, intentionally published website media separate from internal field evidence. Do not copy internal evidence to public editorial media.
2. Inventory all uploaders and consumers, including field consultant, pruning, AI requests, exports and offline recovery. Use an internal-only private bucket with tested Storage RLS for read and insert; no anonymous or B2B access. Avoid broad overwrite grants.
3. Persist stable object references, not expiring signed URLs. Resolve internal images at authorized read time; ensure image previews, maps, existing AI functions and export workflows work. Signed URLs are temporary bearer links, not permanent storage identifiers.
4. For interrupted uploads use stable content hashes and verify downloaded bytes using authorized Storage reads. Preserve committed local checkpoints. Do not place signed URLs in offline records.
5. Copy existing objects via supported Storage API only, verify content and every reference, switch readers, then assess removal of the public copies separately. No destructive migration without verified backup, publication rights review and rollback plan.
6. Test real farmer and B2B roles, signed URL expiry, session switch, offline restart, interrupted upload and mobile display before switching the bucket. Existing public URLs remain public until the migration is complete.

## Offline recovery

The legacy unowned IndexedDB rows cannot be reliably attributed to a user from local metadata. Do not silently adopt or synchronize them. A recovery workflow needs explicit provenance review and account confirmation, with a durable recovery receipt and duplicate detection. Existing data remain untouched.

Current session gate coordinates ordinary logout and field save/sync within a tab only. It does not prevent external session revocation, guarantee cross-tab exclusion on all browsers, or encrypt IndexedDB. Logout does not erase pending local entries; unknown queue counts are disclosed. Forced browser termination, device storage eviction and network failures still need real-device testing.
