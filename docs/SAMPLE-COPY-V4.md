# Revised sample copy — 2026-11-24

Source: `Lumichan_4.0_程序员交接包_含部署素材_2026-11-20 新/样稿/Lumichan_4.0_Samples`.

Homepage, Services, Journey listing/detail copy, About and inquiry headings use the approved samples. Fictional review copy remains explicitly illustrative and cannot become an approved customer review. Journey route IDs remain stable. Existing verified booking policies and legal pages retain their separate approval records.

`public/api/data/sample-copy-v4.json` contains the explicit text-only upgrade paths. PHP and frontend fallbacks apply it when `sampleCopyRevision` differs. Collections are matched by stable IDs, slugs or order fields, preserving custom images, hidden/draft status and unrelated content. The response includes the revision; the next normal CMS save persists it in MySQL. Subsequent edits are preserved. This release does not itself connect to or write the shared live database. Deploy the helper, patch JSON, seed JSON, PHP consumers and built frontend together.

Font evidence: both old and new handoff deployment copies of `Newsreader.ttf` are 28,953 bytes, SHA256 `c7848b69e8747dd0861cb5b1fc6f660ce52434931b74266fe0428be758b1d9a1`. Their sfnt directories reference data through byte 451,664; e.g. GPOS starts at 89,108. They are incomplete. The source of truncation cannot be inferred. Source files were not modified. Existing valid WOFF2 remains in use.

Validation: PHP and JavaScript migration checks cover repeat application, reordered records, custom media, draft status and later CMS edits. Staging build and browser checks use seed API fixtures, not live MySQL. Simplified Chinese translations were added for the principal changed strings; other locales retain existing translations and source-text fallback for new keys.
