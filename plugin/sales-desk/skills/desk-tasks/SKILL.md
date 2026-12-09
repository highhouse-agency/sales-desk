---
name: desk-tasks
description: Open, reassign, finish, and cancel sales desk tasks, keep them on the shared task calendar, and create a fresh private dashboard. Use when someone assigns a follow-up ("have Freddie call Nora Thursday"), reports one done ("I already called Nora"), reassigns a buyer or a task, asks what is due, what to do today, or what can wait, or asks to show, open, pull up or refresh the dashboard.
---

# desk-tasks

Rules version: 2026-12-08. If the `desk` skill shows a different version, say so and make no writes.

Follow `desk` for access, identity, Schema, one approved Save and Undo; `desk-log` owns safe writes, matching, event/field rules, buyer cards, optional missing-details tasks and read-back. This skill owns task state, task Calendar and dashboard publication. Task IDs are internal. Every open, move, reassignment, completion and cancellation appends a decision before updating current state. Resolve dashboard names against fresh records and preview every linked effect together.

Questions and tasks follow desk's wording rule, naming the concrete sales action. Ask the logger who knows before assigning fact collection elsewhere. Data repairs follow desk-review's owner-only routing, never Tasks; preserve affected saved work while the owner reconciles it.

## Task owners

Follow [Task owners](../desk/references/operator-settings.md#task-owners): configured roster minus exclusions, no invented fallback. Owner permissions, roster setup and Calendar safeguards there are mandatory.

## Open a task

1. Gather buyer/partner, action, confirmed roster owner and due date; due time only if supplied. Bundle missing facts as supported choices, retaining Other. Never guess owner/date. Read open tasks and clarify move, close or keep both if work overlaps. Write a short verb-first task in English, with the buyer's full name once, no owner prefix: “Call Nora Lind about the Casita price sheet.”
2. Follow desk-log Before I save and desk's one-yes rule.
3. After approval append Interactions: `record_type=decision`, `event=task_opened`, source channel (`chat note` here), linked `person_id`, `partner_id`, `property_id`, summary identifying task/owner/action/due/assigner, `next_step`, `next_step_due`, `logged_by`, `source_key=task:<task_id>:opened:e1`.
4. Append Tasks with next T number, links, `task`, `owner`, `due_date`, `due_time`, `status=open`, `created_by`, offset `created_at`, `opened_interaction_id`, `property_id`. Create Calendar and save `calendar_event_id`; sync Pipeline below. Read back all effects before confirming. Claim invitation only after verifying the owner guest.

## Reassign a task or a buyer

Reassignment choices use the same eligible roster minus exclusions, never the excluded logger or an unknown owner. If the target and new owner/date are clear, preserve other confirmed values and show one save preview. For buyer reassignment, include a task move only when explicitly requested; otherwise keep existing task owners. Ask whether to move open tasks only if the request is ambiguous, together with other missing facts.

- **A task:** append `event=task_reassigned` (summary identifies task, old/new owner and assigner), `source_key=task:<task_id>:reassigned:<now, YYYY-MM-DDTHH:MM:SS>:e1`. Update the Tasks `owner`. On the calendar, add the new owner as a guest (only if they have an email), remove the old one, and change the color. Read back.
- **A due date:** the same, summarizing old/new dates; update `due_date` and the event's date.
- **A buyer:** follow the `desk-log` skill's "Buyer owner" rule (`event=owner_set`). Reassigning a buyer alone does not move their open tasks. An explicit request to move both is one preview and one yes for all listed reassignments.

## Finish or cancel a task

1. Match open work by buyer, action, owner and date. If ambiguous, offer wording/date choices, never request an ID. Reuse confirmed next work; an active buyer without another owned dated task needs “What's next for Nora Lind?” with stage-based choices. Nothing for now needs a reason; closed/lost exceptions need no invented task.
2. For linked visit-host cancellation, clarify whether the visit also cancels only if unspecified. Offer visit plus task, task only (visit remains booked with unresolved host coverage), or keep both. Match by verified opening evidence, never wording. Preserve other visits; task date edits are not bookings, use the reschedule workflow.
3. Preview completion/cancellation, real buyer touch, next action and Calendar together under desk. After yes, log an actual conversation first as a touch using desk-log, with its date; task completion alone is not a buyer touch.
4. Legacy “Ask <buyer> how they heard about OCN” tasks follow normal done/cancel rules, with no required source answer. If the operator supplies the answer while closing, preview and save People `source` too (Other needs a few words, kept in the summary). Do not create replacement work or a Review item for an unanswered source.
5. Append `task_done`, `source_key=task:<task_id>:done:e1`, or `task_cancelled` with reason and `source_key=task:<task_id>:cancelled:e1`; summary records action and closer. Set Tasks `status`, `closed_by`, `closed_at`, `closed_interaction_id`. Done Calendar titles start “Done: ”, color Graphite; cancelled events are deleted. Never delete for open work. Apply the approved next action, sync Pipeline and read back every effect.

Before handling approval waits, partial results or reminders, read [task effects and reminders](../desk/references/session-effects.md#task-effects-and-reminders). Keep saved and unfinished effects explicit, reconcile before retry, and never promise exact-time chat delivery.

## The calendar event

Use the project-pinned calendar when supplied; it wins over Settings `task_calendar`. Report disagreement only to the desk owner as data repair. Otherwise use configured `task_calendar`. Calendar operations require its working connector. If it is blank or fails, keep the task in the sheet, leave `calendar_event_id` empty, and say so; route missing Calendar confirmation to the desk owner as data repair, not operator work.

- **Calendar:** the pinned calendar, otherwise `task_calendar`. Never substitute a personal calendar.
- **Title:** Verb first; full buyer name once; no owner/ID/contacts/budget/notes. Strip "<Owner> to ". Training prefix "Training: "; status: "Training: Done: "/"Training: Overdue: ". Replace status prefixes; never stack "Overdue: Done: ".
- **When:** Reporting zone: all-day `due_date`/30-minute `due_time`. Overdue open events move today: "Overdue: "; description retains due date; sheet unchanged.
- **Guest:** Live: `task_owners` owner email receives invitations/reminders; absent: no guest; say "<Name> needs an email for calendar reminders."
- **Color:** the owner's color ID.
- **Description:** one line of context the owner needs at a glance ("Tour stage. Last talked Wed, Sep 30."), then the plain line "Ask Claude to show your dashboard." for every task owner, including reassignment. Add "Tell Claude when it's done." All updates happen in chat; never direct anyone to a dashboard button or ask for an ID.
- **Heads-up:** when a task needs someone else first or is a tour, meeting, call, or visit (the same test as "Today and can wait"), give the event a popup reminder at 9:00 am on the working day before, so the owner starts in time.
- **Quiet changes:** Live overdue moves/retitling: no email; chosen owner/date/completion may notify.
- Read/verify Settings `mode` before writes; mode missing: no Calendar writes until the owner sets mode. Unknown/unverified: no writes. Training: read project-pinned calendar (otherwise Settings `task_calendar`), verify training ID/purpose, never title alone; pin/configured disagreement: no Calendar write/switch. No attendees/add/remove, including reassignment. Before update/delete read events; attendees present/unverified: owner repair, skip. Training create/update/delete: `notificationLevel=NONE`/`sendUpdates=none`; no guest email reminders. Unverified calendar/unsupported controls: no writes. Verify titles/attendees/reminders by read-back. Failures preserve sheet tasks/event links: "Task saved; calendar unchanged." Never invite buyers/partners.

## Pipeline next step

Pipeline `next_step` and `next_step_due` show the buyer's earliest open task by `due_date` (then `due_time`, then `task_id`). After any task change for a buyer, re-read their open tasks and set those two cells; with no open task, write `clear` in both. Re-read the Pipeline row before writing, as `desk-log` says.

## Today and can wait

Read fresh open Tasks and sales Review assigned to the person answering, excluding data repairs. Today includes overdue (oldest first), today (time order), then next-working-day work requiring an answer/document/approval or tour/meeting/call/visit preparation (earliest deadline first). Working days are Monday-Friday. Include other work demonstrably needing an early start and explain why. An undated blocker keeps its urgency and unknown date.

Can wait lists other work due within seven days, by date. Lead with the Today count; use numbered verb-first actions naming buyer and why today. Name owners for team lists, omit them for personal lists. Offer rescheduling only as a choice. Never reset overdue dates to clear work. Empty Today says “Nothing needs you today” and names the next item. Show legacy excluded/unknown buyer and task ownership as Needs owner without automatic reassignment or data rewrite; do not count those tasks as anyone's personal work. Include actual missing buyer owner/next-action sales decisions and offer to show the current dashboard through the own-account build. Repairs never count as sales actions.

## The dashboard

Dashboard replies use the named localized link only. Follow mandatory own-dashboard input for page context, initial view, capability states and training isolation.

“Show me the dashboard”, “open the dashboard” and “pull up the dashboard” in any language use the same path for every operator: fresh full-tab reads in this chat, deterministic build, then a new private artifact in the caller's own account in this same turn. No hidden side threads. Normal calls never read, edit or republish the desk owner's saved shared artifact, and never need desk-owner permission. Do not adopt a private page for another operator or another mode.

Read [own-dashboard input](references/own-dashboard-input.md) before building. Run `node ${CLAUDE_SKILL_DIR}/scripts/build-own-dashboard.cjs completed-reads.json dashboard.html`. Pass `contacts:"show"` and authenticated `caller`; pass `view_as` when the operator explicitly requests another roster-listed person’s view. The selected view never changes authenticated authority; follow the input contract. Reuse the maintained design and privacy pruning; failed/incomplete reads never become zeros. Never invent receipt facts or relabel practice as live.

Use the actual artifact tool, private to the caller; publish the entire generated HTML as one whole file in one call, never text edits, line patches or old/new pairs. Prefer the generated file as input when the actual tool supports file input; inspect its schema, never invent an upload or attachment API. Large content or approvals may still occur; file input and phone rendering need acceptance. Use maintained Georgia/Arial fallbacks, no embedded or remote fonts. Artifact creation in the real app is UNVERIFIED. If code execution is unavailable, the builder cannot run or refuses, no artifact tool is available or creation fails, say “I couldn't create your dashboard here.” Then give Today counts and numbered Your day only from verified complete relevant reads: Settings, Schema, Tasks, People, Review, Pipeline, Interactions. Otherwise say current data is unavailable; never fabricate freshness or zero counts. Another dashboard tab's failure need not block verified chat answers. If approval routes elsewhere, link or name that approval in this chat. Never claim published/updated or return links without a real tool receipt. Verify embedded run_id/as_of and private access first. Reconcile uncertain creation before retrying; never loop or duplicate.


Never write a personal page link into Settings `dashboard_link` or `report_artifact`, never store per-person links in shared Settings and never share automatically. The page is an offline snapshot: “As of <completed-read time>”, no live claims, connector reads, external resources or browser data overriding embedded data. The completed-read label stays on the page, not in the chat reply. Reopening preserves the old time. Training alone shows Practice. Keep Reporting navigation only for a valid configured private Claude report link with verified matching mode/sheet metadata for training; it is navigation only, never read or edit that report artifact during the dashboard build.

After a save that wrote rows, confirm the save first in one short line under desk’s concise completion rule, then optionally offer one choice to see the current dashboard through this own-account build. Do not auto-refresh after saves or attempt a shared refresh. Skip the offer when nothing was written. The save stands independently of page creation.

Legacy owner path: the desk owner's existing shared page, Settings `dashboard_link` and scheduled morning publication stay intact. Only authenticated desk_owner sets up/adopts that shared private destination, with a verified URL preview and Save before writing Settings; preserve unrelated values and read back. For owner first publication compile `assets/dashboard.html` with `scripts/build-dashboard.cjs` and build pruned `snapshot.json` with `scripts/snapshot.cjs`. First publication contains index.html plus snapshot.json. Scheduled morning updates only the whole snapshot.json at the same saved URL, never creates a page; verify exact `run_id` and `as_of`. Never send it as text edits, line patches or old/new text pairs. Named sharing uses the owner's Share controls. This separate legacy/owner path is never a normal operator call or post-save effect. Do not migrate existing artifacts. Sharing requires `contacts:"mask"`; never reuse a contact-visible page.

On the legacy owner path only, with blank Settings, only authenticated `desk_owner` may adopt an existing private dashboard URL or first publish. Verify the existing page, both files and private access. Without a provided URL, create privately, retaining unsaved created artifacts for resumption; never duplicate. Unsupported multi-file or private tools leave setup pending. Say once on first publication: “Open Share and add the named people who should see this page, with edit access so it refreshes when they open it. Claude cannot share it for you.” Select **Can edit** for each named person. Never use a public link.

Preview the verified URL with Save / Change / Cancel before saving `dashboard_link`. Change revises; Cancel writes no Settings. Re-read Settings and preserve unrelated values; newly nonblank target stops for reconciliation, never overwrite; other changes need new preview/Save. Append missing keys through the connector, read back the exact saved URL and reconcile uncertain writes before retrying. No other Settings permission follows. Morning only updates the saved page's data, never creates a page.

The board keeps ordered stages, including empty stages, with buyer temperature, owner and next action. Missing stages need a question. Filters confer no authority; all changes use authenticated chat and desk-workflows validation.

The two-business-day alert to Alix is an escalation, never reassignment. Preserve original deadlines and explicit reschedule reasons in append-only history. Never reset Sheet deadlines just to clear overdue work. Reconcile any earlier partial save in chat before retrying.

## Journeys, booking and verified effects

Use desk-workflows and its event contract/checklist for readiness, handoffs and visits. Run shared `DeskJourney.state` with fresh Tasks and the selected pinned/configured calendar; unavailable reads mean unverified coverage. Show sales decisions first: sender for unaccepted handoffs, confirmed visit owner for missing recaps, missing owned next action. At day end give a short named list of these and unfinished commitments. Proposals are not saved or completed tasks; explicit buyer-plan confirmation/read-back is required. Unknown responsibility needs a named decision. Background delivery stays unverified until tested.

Missing/ambiguous legacy task links or Calendar acknowledgements are desk-owner data repairs, excluded from operator lists. Never link by matching wording or create replacement work automatically. Preserve existing tasks, deadlines and uncertain provider outcomes until reconciled. Journey opening keys are stable and linked through `Tasks.opened_interaction_id`; reuse only the verified same episode, following effective corrections.

Qualification is a touch only for an actual confirmed buyer conversation. Review known readiness without inventing a threshold. Booking proposes Tour only from Lead, Contact and discovery or Presentation; preserve later stages/side outcomes. Preview confirmed host, appointment-local instant with zone/offset, host task, stage and Calendar together. For a new host task use “Host Nora Lind for the confirmed tour,” identical in preview/history/task/Calendar, buyer name once; resolve missing name first. Existing labels stay unchanged. Opening key is `DeskJourney.hostTaskKey(personId,tourId)` (`journey-host:<person>:<tour>`). Recover partial work from verified opening evidence. Reschedule updates that task/event; completion/cancellation closes only that visit's linked task.

Compute Task date/time in reporting zone from the saved appointment instant; show appointment-local offset and explain Calendar viewers may see their own zone. Never apply today's offset to future dates. Completion/no-show passes actual/practice `now`, confirmed zone and, for same-day outcomes, actual `occurred_at` after start and no later than now. Reconcile earlier appointments and timing gaps explicitly.

Verify history, stage and Task separately before each next effect, then read actual Calendar create/update/delete results. An ID alone is not proof of content. Only explicit absence/cancelled status confirms deletion; network/permission failure is unknown. Preserve verified work/event IDs, report remaining effects and reconcile before retrying; changed scope needs a new preview. No buyer messages; Freddie's drafts require verified availability or a question for it.

## Dashboard reads

Own-account pages read only the embedded validated snapshot. No fetch, connector reads, write tools or browser storage override. All tabs are present at first paint, with their completed-read time in As of. Unknown viewer identity defaults to team view; filters grant no authority. Chat resolves fresh records under desk-log. The separate legacy owner page may retain its published snapshot and live reads under the scheduled morning path.



Include open sales Review price confirmation, fact sheet and commission gaps; exclude all data repairs. Unconfirmed Dec 1 prices, rental returns and ocean-facing claims stay questions. Budget/original-message/original-file/commission values remain private by column, never global text replacements. Shared pages mask contacts.

On the legacy owner path only, before updating any existing training destination, run desk-report scripts/lib/publication-target.cjs using its freshly read dashboard snapshot.json or report source.json plus status.json. Require mode training, exact configured training sheet and matching run_id/as_of. Missing/unverified metadata, a live page or another sheet stops as owner repair. Never overwrite unknown destination metadata to pass the guard. Training refreshes also publish each data file whole in one call, never as text edits. Training dashboard snapshots include sheet_id from their actual completed source receipt. Reports publish source.json with mode/sheet_id/run_id/as_of alongside the unchanged two-field status.json.

## Upgrade a saved page

On the legacy owner path, missing snapshot/source metadata stops refresh. The authenticated desk owner can perform the [one-time saved-page upgrade](../desk-report/references/legacy-page-upgrade.md), with an exact Save for a fresh rebuild at the same saved URL. Unattended runs and nonowners never bootstrap metadata. Any known conflicting mode or sheet still stops.
