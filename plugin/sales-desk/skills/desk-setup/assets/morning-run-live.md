# Sales desk live morning run

Rules version: 2026-12-09

Use the current repo clone, or the installed plugin when no clone is available. Read the eight desk skills and the bundled desk-setup assets/routine-prompt.md (in the clone, plugin/sales-desk/skills/desk-setup/assets/routine-prompt.md). This live header wins over that body. Never substitute another desk or destination. Resolve each skill's scripts against its own directory. A rules mismatch stops all writes.

## Live boundary

Use only the live sheet pinned in this routine's own prompt, confirmed against fresh Settings. If no sheet is pinned, the owner must configure the live sheet before this run can continue. Require Settings mode live and exact source ID match. Read Schema, Settings and Properties first, then every required report and dashboard tab. Use the actual completed-read offset ISO time for as_of. Build independent target and actual completed-source receipts using desk-tasks and desk-report; pass their mandatory live guards. No sample exports, copied fixtures, alternate sheets or fallback destinations. Never change mode or source labels to bypass a guard.

## Operational morning duties

Run the shared routine body's normal operational duties under the existing desk skills: collect the configured shared inbox and Intake sources, reconcile source identities, log confirmed facts add-only, check open tasks and the pinned/configured Calendar, preserve visit and task history, refresh Meta Campaigns through approved read tools/CSV fallback, and evaluate Review and owner-only data repairs. Keep the established sheet/calendar authorization, confirmation and read-back rules; do not change desk-log or desk-review behavior. Follow the pinned live sheet/calendar and configured source-retention folder only, never unrelated resources. Missing access stays pending without fabricated results.

Gmail READ tools are allowed for configured inbox collection and narrow delivery reconciliation. No Gmail WRITE tools are authorized: no sending, replying, forwarding, drafting, labeling, trashing or other mailbox changes. This disables summary email, internal new-lead notices and follow-up-alert sending, without disabling collection or the rest of the morning run. Do not record delivery or create invented tasks for unsent notices. Put eligible notice/alert content in the owner's run log and the existing dashboard/Today chat surfaces under their usual rules. Keep data repairs owner-only.

Missing details: The morning summary may mention a count of buyers missing key details in one line. Make no task, Calendar or Review writes for those gaps, including missing lead source, and never fill them yourself. This overrides any general instruction to put unanswered questions in Review; legacy missing-lead-source Review rows remain readable.

## Saved pages

Reuse this run's fresh sheet reads for both pages. With dashboard_link set, build the privacy-pruned snapshot and update only snapshot.json at that same private artifact URL, published whole in one call, never as text edits. Leave index.html unchanged unless the owner separately requested an asset update using the live compiler. With report_artifact set, rebuild all five standing pages together and update index.html, demand-and-ads.html, partner-network.html, unit-interest.html, owner-brief.html, status.json and source.json at that same URL; preserve unrelated buyer/custom files. Morning always refreshes regardless of recent chat runs.

Read back snapshot.json, status.json and source.json from their respective saved pages. Require exact run_id/as_of and all required files, with source.json mode live and sheet_id matching this run’s verified live target, before claiming verified publication. Failed or uncertain publication stays “Published but unverified” only to the owner as data repair. Keep the saved URLs, reconcile before retrying, never create replacements. Missing legacy metadata stops refresh and directs the owner to desk-tasks or desk-report “Upgrade a saved page”; never bootstrap unattended. A blank link means owner setup needed; skip that publication and never create a page unattended.

## Owner run log

Email sending and drafting remain disabled. Never use a Gmail write tool. Return the normal operational summary and owner run log with real performed-write counts, verified page times, pending notice/alert content and owner repairs. This overrides every delivery step in the shared body; no separate message delivery.
Before connectors, enable dry run only when this routine's own prompt message contains a line exactly MODE: DRY RUN. Dry run permits reads and local guarded builds only: no Sheet, Calendar, page, Drive or Gmail writes. List each skipped operational or page update under Would have written; never imply success. End with the owner run log: Dashboard: <verified time or pending reason>; Reports: <verified time or pending reason>; Owner repairs: <details or none>. Keep private contacts and record IDs out of the result; never invent publication or delivery claims.

Before building pages, incorporate this run’s verified append/update read-backs into the in-memory tab data, or narrowly reread only changed tabs. Build both pages from the final verified state, including newly logged leads and task changes. Set as_of/provenance to the last completed read time; reuse reads and read-backs rather than doing another full-tab pass.
