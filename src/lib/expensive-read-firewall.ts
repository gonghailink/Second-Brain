/**
 * Expensive-read brake (registry: docs/firewall-registry/README.md).
 *
 * Every password face carries a failure brake and every write face a
 * body cap, but the authenticated full-scan reads had no brake at all:
 * GET /export runs three unbounded SELECTs (every readable entry, edge
 * and project — a whole-brain dump per call), GET /tags?counts=1 scans
 * up to 5,000 rows (plain GET /tags reads one KV vocabulary blob per
 * readable workspace per call and, in the 24h stale window, queues a
 * full json_each rebuild scan behind every response — counts was
 * braked after that read, plain was not braked at all; both faces now
 * share the tag-counts bucket ahead of the vocabulary read, and the
 * rebuild itself is single-flighted per isolate in tags/vocabulary.ts
 * so many identities in the stale window cannot each queue a scan),
 * GET /projects?counts=1 scans up to 5,000
 * project-tagged rows, and GET /stats/graph runs a grouped scan over
 * the whole edge table — its ?deep=1 audit half is four more full
 * scans plus two endpoint seeks per edge, around 5M row visits at
 * roughly 800k edges, D1's entire free daily allowance in one call
 * (the route comment says manual audit, do not poll — but nothing
 * enforced that), and GET /stats runs three full-corpus scans per
 * call — a corpus-wide summary aggregate plus two json_each tag
 * expansions — then up to ten LIKE probes for digest candidates, and
 * GET /stats/recalled runs two scoped scans with no recall_count index:
 * an ORDER BY recall_count sort of the caller's rows plus a SUM over
 * the same set (the route comment accepts that cost once per dashboard
 * open, but nothing bounded a loop), and GET /stats/activity GROUP BYs
 * source and day over a window of up to 365 days — the index seeks the
 * workspace, but every entry created in the window is still visited and
 * grouped per call, the last unbraked face of the /stats family
 * (the /stats/night KV fan-out is braked below), and GET /standing searches
 * tags with instr(lower(tags), …) — no tag index can serve that
 * predicate, so every scoped entry is visited before the LIMIT, then
 * standing caches are bulk-read from KV. POST /chat is the same shape
 * one layer up: every call runs a full LLM inference (env.AI.run,
 * streamed) over caller-supplied memories, with no brake at all — the
 * scan faces were braked one by one and the inference face was left.
 * One member token looping any burns D1
 * reads — the survival line — at reconnect rate, from as many IPs as
 * it likes; the per-IP failure brakes never see it because every
 * request authenticates.
 *
 * Keyed by identity (userId after auth), so IP rotation does not reset
 * the allowance, and checked ahead of the scan: identity resolution is
 * one indexed read, the scan is the expensive part. Export is an
 * explicit, rare backup action — 10/min leaves retries and multi-device
 * backups ample room while bounding a loop to ten full dumps a minute
 * per identity per isolate. Tag and project counts refetch with
 * dashboard navigation, so their allowances are roomier and separate:
 * one navigation may legitimately fetch both. The graph-stats
 * histogram rides dashboard navigation the same way (60/min); the
 * deep audit is a manual, explicit action like export (10/min), in
 * its own bucket so a deep run never eats the histogram allowance
 * and a histogram loop never eats the audit's. The /stats summary
 * rides dashboard navigation the same way (60/min), its own bucket
 * so a stats loop never eats the graph allowance. The recalled panel
 * rides dashboard navigation the same way (60/min), its own bucket so
 * a recalled loop never eats the stats allowance. The activity series
 * rides dashboard navigation the same way (60/min), its own bucket so
 * an activity loop never eats the recalled allowance. The standing
 * list rides dashboard navigation the same way (60/min), its own
 * bucket so a standing loop never eats the activity allowance. Chat
 * is human-paced dashboard conversation, so 30/min is ample for a
 * person and bounds an inference loop to thirty LLM runs a minute
 * per identity per isolate, its own bucket so a chat loop never eats
 * a scan allowance. GET /recall is the same inference shape (query
 * embedding + vector/keyword search + LLM synthesis by default) and
 * GET /digest runs an LLM compression that also writes a synthesis
 * entry and marks sources rolled up; both were left unbraked when
 * chat was braked. Recall rides dashboard/agent use at 60/min;
 * digest is an explicit manual compression like export/deep audit
 * at 10/min, each its own bucket. GET /graph is the dashboard graph
 * view: unseeded it full-scans and sorts the whole edges table
 * (weight has no index, so the LIMIT bounds rows returned, not rows
 * read) then hydrates up to 1,500 nodes — the /stats/graph
 * histogram was braked and the view itself was left. It rides
 * dashboard navigation at 60/min, its own bucket so a graph-view
 * loop never eats the histogram allowance. The connections faces
 * (GET /connections and the MCP `connections` tool) are its 1-hop
 * twin and were left when the view was braked: expandGraph's edge
 * scan has no LIMIT, so every edge touching the seed is read back
 * and sorted by weight and all but the fanout cap of 8 are
 * discarded — a hub entry costs its whole degree in D1 rows read
 * per call, on either face. They ride the graph-view bucket so
 * rotating graph faces cannot multiply the allowance. The admin batch-AI faces
 * (POST /vectorize-pending, /classify-pending, /insights/accrue,
 * GET /insights/dry-run, POST /jev/run) each run up to ~25 model
 * calls per request — embedding, classification, pair reasoning or
 * judge calls — and had no brake; GET /extract/dry-run is the sixth
 * face of the same shape (up to 10 judgeCommitment LLM calls per
 * request) and was left when the other five were braked: a looping
 * admin token or a runaway
 * priming script burns embedding/LLM quota at reconnect rate. They
 * share ONE bucket at 10/min (explicit manual/priming actions like
 * export; a legitimate drain loop is latency-bound by its own batch,
 * so ten batches a minute is ample) so rotating faces cannot
 * multiply the allowance. The MCP recall tool embeds the query and
 * runs the same semantic/keyword search as GET /recall, but only the
 * REST face was braked; it now shares the recall bucket so rotating
 * between faces cannot multiply that allowance either. The prompt
 * brief faces (REST GET /brief, lean and full, and MCP brief) run the
 * same multi-query computation, but only the MCP tool was braked; the
 * REST face now shares the brief bucket (30/min) so rotating faces
 * cannot multiply that allowance. The prompt
 * capsule faces (REST /prompt-capsules/* and MCP get_prompt_capsule)
 * look cheap on a cache hit — one indexed revision row plus a KV
 * read — but caller-chosen project ids are never cached while empty,
 * so looping arbitrary ids forces a cache miss and a candidate scan
 * over the workspace's capsule-tagged rows on every call, on either
 * face, with no brake. They share one bucket at 120/min: a gateway
 * revalidating a stable prompt prefix with ETags gets ample room,
 * while a miss-forcing loop is bounded and rotating faces cannot
 * multiply the allowance. The admin push triggers (POST /push/run,
 * POST /push/test) are the same shape off the read path: test sends a
 * real notification to every readable subscription (up to the
 * 40-fetch per-request budget) with no lease and no dedup, and run
 * fires the hourly sender on demand, writing and releasing a KV
 * lease per call — neither had a brake, so one admin token or a
 * runaway live-test script loops notification spam, external fetches
 * and KV writes (the 1,000/day free allowance) at reconnect rate.
 * They share one bucket at 10/min (explicit manual live-test actions
 * like export; the hourly cron sender does not pass through here and
 * is unaffected), so rotating faces cannot multiply the allowance.
 * The review queues (GET /patterns, GET /stale, GET /loops) are the
 * same scan shape as standing: each runs two scoped scans per call
 * (page plus COUNT) behind leading-wildcard tags LIKE predicates no
 * index can serve, so every scoped entry is visited twice per call —
 * the brief/stats/standing faces were braked one by one and these
 * three were left. They share one bucket at 60/min (dashboard review
 * paging across the three queues gets ample room), so rotating faces
 * cannot multiply the allowance. GET /due is the fourth review
 * queue and was left when the three were braked: four scoped queries
 * per call (overdue page plus COUNT, upcoming page plus COUNT)
 * behind dueSql's leading-wildcard tags LIKE predicates, the COUNTs
 * visiting every overdue/upcoming row in scope. It rides the same
 * bucket. GET /team/activity is the same
 * shape on the audit trails: one compound UNION ALL over
 * admin_events and entry_events (joined to scoped entries, with a
 * correlated life-end subquery per entry row), sorted whole before
 * LIMIT/OFFSET with offset unbounded, so a deep page re-scans and
 * re-sorts both trails per call — the review queues were braked and
 * this compliance feed was left. It rides dashboard paging at
 * 60/min, its own bucket so an activity-feed loop never eats a
 * review-queue allowance. The decision-ledger faces (GET /decisions,
 * GET /decisions/calibration) are the same scan shape: decisions runs
 * two scoped scans per call (page plus COUNT) behind leading-wildcard
 * tags LIKE predicates with an EXISTS per row and an unbounded
 * offset, and calibration scans and sorts every resolved ledger row
 * before its LIMIT 500 — the review queues and team activity were
 * braked and these two were left. They share one bucket at 60/min
 * (dashboard ledger paging plus calibration refresh gets ample
 * room), so rotating faces cannot multiply the allowance. The
 * listing scans are the same shape: GET /count counts every row in
 * the caller's scope per call, and a filtered listing (GET /list or
 * MCP list_recent with a tag/project/actor filter) scans the scope
 * behind leading-wildcard tags LIKE / unindexed actor predicates
 * before its LIMIT — the ledger faces were braked and these were
 * left, so looping a nonexistent tag burned D1 reads at reconnect
 * rate. They share one bucket at 60/min (dashboard/agent filtered
 * browsing gets ample room), so rotating faces cannot multiply the
 * allowance; unfiltered /list rides the workspace_created index and
 * stays unbraked. The MCP digest tool is the same scan shape — two
 * leading-wildcard tags LIKE predicates over the scope before its
 * LIMIT 1, so looping a nonexistent tag visits every scoped entry
 * per call — and was left when the listing scans were braked; it
 * shares the listing-scan bucket. The trash listing (GET /trash
 * and MCP list_recent in_trash) is the same shape again: each
 * workspace page walks the trash index, but a non-admin member's
 * company page carries the residual actor_id predicate the index
 * cannot serve, so a member who deleted little scans the whole
 * company trash before LIMIT answers, then pays the deleted-event
 * lookup on top — the listing scans were braked and this twin was
 * left; both faces share the listing-scan bucket. The announce trigger
 * (POST /internal/announce, rt and dg tiers) is the push-trigger
 * shape again: admin/announcer-only, but every call reads the
 * watermark KV and scans entry_events joined to entries, and when
 * events are pending it publishes to the team mesh over an external
 * fetch and writes the watermark KV — the push triggers were braked
 * for external fetch plus KV write per call and this trigger was
 * left, so one admin token or a runaway cron poker loops KV writes
 * (the 1,000/day free allowance), external fetches and D1 reads at
 * reconnect rate. Its own bucket at 10/min (legitimate cadence is
 * rt once a minute plus dg every fifteen, so retries get ample
 * room), so a push loop never starves the announcer and an announce
 * loop never eats the push allowance; both tiers share it so
 * rotating tiers cannot multiply it. The admin integration actions
 * are the same bounded-batch shape: sync fetches from the provider
 * and mirrors 5-10 items a call (embedding plus D1/KV writes), move
 * walks 10 mirrored entries with D1 writes and Vectorize re-stamps,
 * disconnect purge trashes a 200-id page, and connect validates a
 * token against the provider API and saves the KV record — the
 * admin batch-AI faces and push/announce triggers were braked and
 * these were left, so one admin token or a runaway drain script
 * loops provider fetches, embedding and KV/D1 writes at reconnect
 * rate. They share one bucket at 10/min (legitimate drains are
 * latency-bound by their own batch, like the admin batch-AI faces),
 * so rotating actions or providers cannot multiply the allowance;
 * the cheap layer switch stays unbraked. POST /import is
 * GET /export's twin and was left when export was braked: every
 * call re-parses and re-sorts the whole resent file (32MiB body
 * cap) and inserts a page of up to 1,000 entries plus edge/project
 * pages, each row a D1 write against the 100k/day free allowance,
 * so one member token looping fresh-id max-size pages burns the
 * survival line in dozens of calls. Its bucket is weighted by
 * page size — 150 units/min, a default 40-row page costing 1 unit
 * (the documented dashboard restore of a 5,000-entry file is ~125
 * sequential default pages) and a limit=1000 page costing 25 — so
 * legitimate paging keeps working while a loop is bounded to
 * roughly 6,000 imported rows a minute per identity per isolate.
 * The entry-write faces (REST POST /capture, /append, /update and
 * MCP remember/append/update) are the same shape on the write path:
 * every call embeds the content, schedules classify plus
 * edge-inference model calls, and writes D1 rows against the
 * 100k/day free allowance — the scan/inference faces were braked
 * one by one and the core write faces were left, so one member
 * token looping captures burns embedding/LLM quota and D1 writes
 * at reconnect rate. They share one bucket at 120/min (agent write
 * bursts get ample room), so rotating faces cannot multiply it.
 * The lifecycle write faces (REST POST /forget, /restore, /undo,
 * /undo/group and MCP forget/undo) are the same shape and were
 * left when capture/append/update were braked: restore/undo
 * re-embed the full content, forget deletes vectors and writes
 * trash/audit rows, undo/group reverts a page of five per call —
 * one token looping forget+restore on one entry burns the same
 * quotas. They ride the same entry-write bucket, undo/group
 * charged its page of five. The remaining entry-mutation faces
 * (REST POST /status, /share, /link, /unlink and MCP
 * set_status/share/link/unlink) were left the same way: leaving
 * "deprecated" re-embeds the full content and entering it deletes
 * vectors, share runs a D1 batch (event + entry + edges) plus a
 * Vectorize re-stamp, link/unlink insert/delete edge rows — one
 * token looping deprecated<->canonical, personal<->company or
 * link<->unlink burns the same quotas. They ride the same bucket.
 * The review-action write faces (REST POST /stale/keep,
 * /loops/resolve, /due/snooze, /due/clear, /patterns/resolve,
 * /standing/stop, /decisions/outcome, /resurface/dismiss and the
 * MCP resolve tool) were left the same way: each action writes a
 * version snapshot, the entry update and a prune in one D1 batch
 * plus an audit event row — patterns/resolve for up to ~98 ids a
 * call (dismiss also deletes vectors), resurface/dismiss writes
 * KV state — so one token looping snooze with alternating dates
 * burns D1 writes at reconnect rate. They ride the same bucket,
 * patterns/resolve charged its id count. The registry write
 * faces (POST/PATCH/DELETE /projects, POST /push/subscribe,
 * POST /push/unsubscribe, PATCH /config, DELETE /config/:key)
 * were left the same way: each writes D1 rows (project row plus
 * audit event, subscription upsert/delete) or KV state (the
 * push origin on every subscribe, the config override blob on
 * every patch/reset) — one token looping fresh project slugs
 * or fresh push endpoints burns D1 writes and KV writes
 * (1,000/day) at reconnect rate. They ride the same bucket.
 * The team administration write faces (POST /team/members,
 * /team/members/token, /team/members/suspend,
 * /team/members/default-share, /team/me/default-share,
 * /team/members/remove, /team/workspaces/rename, /team/profile)
 * were left the same way: each writes D1 rows (member/workspace
 * rows plus an audit event; remove also deletes a personal
 * workspace and its entries) — one token looping fresh members
 * or profile renames burns D1 writes at reconnect rate. They
 * ride the same bucket. The AUTH_TOKEN migration faces
 * (GET /migration/estimate, POST /migration/reembed,
 * POST /migration/reset) are the admin batch-AI shape on the
 * deployment credential: estimate full-scans every entry
 * computing LENGTH(content), reembed re-embeds a 25-entry batch
 * (embedding plus Vectorize and D1/KV writes) per call, reset
 * deletes the ledger KV so the whole rebuild can be re-run —
 * the requireAuth brake counts failures only, so a runaway
 * desktop-app loop or a leaked deployment token looping reembed
 * burns embedding quota and D1/KV writes at reconnect rate.
 * They share one bucket at 10/min (explicit manual migration
 * actions like the admin batch faces; a legitimate drain loop
 * is latency-bound by its own batch), keyed on the single
 * deployment credential so IP rotation cannot reset it.
 * GET /migration/status was left as a cheap KV read (see below).
 * POST /oauth/revoke-all is the other AUTH_TOKEN-only face and
 * was left when migration was braked: every call pages KV list()
 * over both the grant: and token: prefixes and deletes every key
 * found, so a runaway script or a leaked deployment token looping
 * it burns KV list/delete quota (1,000/day free writes) at
 * reconnect rate. Its own bucket at 10/min (an explicit, rare
 * security action like export), not shared with migration, so a
 * migration drain loop can never starve the
 * disconnect-everything control after a leak; keyed on the single
 * deployment credential like migration. The entry-history faces
 * (GET /entry and the MCP `history` tool) are the unbounded-
 * timeline shape: both call readEntryTimeline with
 * limit=undefined, so every entry_events row of the entry's
 * current life is read back, JSON-parsed and label-resolved per
 * call, plus the version chain (and on MCP the unbounded
 * supersedes-edge read) — an event-heavy entry costs its whole
 * event count in D1 rows read per call, on either face, and
 * neither had a brake. They share one bucket at 60/min
 * (dashboard tap-to-open and agent history checks get ample
 * room), so rotating faces cannot multiply the allowance. The
 * entry-version faces (GET /entry/version and MCP
 * `get(id, version)`) are the version-chain twin left when the
 * history faces were braked: readEntryVersion reads the entry
 * row plus the whole kept version chain (loadHistory, up to
 * VERSION_KEEP rows — config max 500, each carrying its
 * content/diff) and reconstructs the requested text per call.
 * They ride the same entry-history bucket; plain MCP `get`
 * (single row) stays unbraked. The
 * team-directory faces (GET /team/members, GET /team/roster,
 * GET /team/workspaces and the MCP `list_teams` tool) are the
 * unbounded-directory shape: the admin member list runs a
 * correlated COUNT over every member's personal entries with no
 * LIMIT, the roster joins users×memberships for the caller's
 * teams, and the workspace list COUNTs DISTINCT members per team
 * — a large team costs its whole membership (and, on the admin
 * face, every member's entry count) in D1 rows read per call, on
 * any face, and none had a brake. They share one bucket at
 * 60/min (dashboard team screen and agent team checks get ample
 * room), so rotating faces cannot multiply the allowance. The
 * plain project-list faces (GET /projects without counts and the
 * MCP `list_projects` tool) were left when only counts=1 was
 * braked, but listProjects has no LIMIT: every project row in
 * scope is read back per call, and project rows are
 * member-creatable, so a large scope costs its whole project
 * count in D1 rows read per call, on either face. They ride the
 * project-counts bucket, so rotating plain/counts/REST/MCP cannot
 * multiply the allowance. The integration status face
 * (GET /integrations) reads one KV record per provider and
 * resolves connector names through the roster join
 * (users×memberships for the caller's teams) on every call, open
 * to every member, and had no brake while the batch actions
 * below it did; it gets its own bucket at 60/min (dashboard
 * integrations screen refreshes get ample room). An actual
 * POST /integrations/:provider/layer change rewrites the KV
 * record and writes an audit row, so alternating
 * personal/company burns KV writes (free 1,000/day) and D1
 * audit writes at reconnect rate; it rides the
 * integration-batch bucket, checked only once the value
 * actually changes — a same-value no-op writes nothing and
 * burns no allowance. GET /health looks cheap but every call
 * runs Vectorize describe(), resolves team mode (config KV read
 * plus, unless TEAM_MODE=on, a member-count D1 read) and reads
 * two more KV markers, open to every member for the dashboard
 * banner and external uptime checks, with no brake; it gets its
 * own bucket at 60/min (uptime polls about once a minute).
 * GET /stats/night also looks cheap but every call reads one KV
 * record per readable workspace (personal plus every company
 * team, admins also the legacy "" bucket) in one Promise.all
 * fan-out, open to every member, with no brake while the rest
 * of the /stats family had one; it gets its own bucket at
 * 60/min (dashboard reads it on open). GET /config also looks
 * cheap but every call reads the override blob from KV, open
 * to every member, with no brake while its PATCH/DELETE write
 * faces rode the entry-write bucket; it gets its own bucket
 * at 60/min (settings screen reads it on open). The route now
 * derives config+overrides from one snapshot read (was two
 * parallel reads of the same blob, which could also disagree
 * when a PATCH landed between them). GET
 * /push/vapid-public-key also looks cheap but every call reads
 * the stored VAPID key pair from KV (and on first use generates
 * a P-256 pair and writes it back), open to every member, with
 * no brake while the push subscribe/unsubscribe write faces and
 * the admin push triggers had one; it gets its own bucket at
 * 60/min (a client fetches it when enabling notifications).
 * GET /team/me also looks cheap but every call resolves identity
 * in D1, reads the caller's users row again and resolves config
 * from KV, open to every member,
 * with no brake while the team-directory faces around it had
 * one; it gets its own bucket at 60/min (settings/profile
 * screens read it on open). GET /migration/status was left
 * when the migration action faces were braked as a cheap KV
 * read, but every call reads the migration ledger KV plus the
 * config override KV (two KV reads) and requireAuth counts
 * failures only, so a runaway desktop-app loop or a leaked
 * deployment token burns KV reads at reconnect rate; it gets
 * its own bucket at 60/min (the app polls it to resume/show
 * progress), not shared with the migration action bucket, so
 * a status loop cannot starve a drain and a drain cannot
 * starve the progress read; keyed on the single deployment
 * credential like migration.
 * Per-isolate burst brake,
 * same MembershipRateLimiter as the membership/cockpit faces;
 * distributed quota still belongs to CF edge rules (commander, unset).
 */
import { MembershipRateLimiter } from "./membership-firewall";

export const EXPORT_LIMIT_PER_MINUTE = 10;
export const TAG_COUNTS_LIMIT_PER_MINUTE = 60;
export const PROJECT_COUNTS_LIMIT_PER_MINUTE = 60;
export const GRAPH_STATS_LIMIT_PER_MINUTE = 60;
export const GRAPH_DEEP_LIMIT_PER_MINUTE = 10;
export const STATS_LIMIT_PER_MINUTE = 60;
export const RECALLED_LIMIT_PER_MINUTE = 60;
export const ACTIVITY_LIMIT_PER_MINUTE = 60;
export const STANDING_LIMIT_PER_MINUTE = 60;
export const CHAT_LIMIT_PER_MINUTE = 30;
export const RECALL_LIMIT_PER_MINUTE = 60;
export const DIGEST_LIMIT_PER_MINUTE = 10;
export const GRAPH_VIEW_LIMIT_PER_MINUTE = 60;
export const ADMIN_BATCH_LIMIT_PER_MINUTE = 10;
export const BRIEF_LIMIT_PER_MINUTE = 30;
export const PROMPT_CAPSULE_LIMIT_PER_MINUTE = 120;
export const PUSH_TRIGGER_LIMIT_PER_MINUTE = 10;
export const REVIEW_QUEUE_LIMIT_PER_MINUTE = 60;
export const TEAM_ACTIVITY_LIMIT_PER_MINUTE = 60;
export const DECISIONS_LIMIT_PER_MINUTE = 60;
export const LISTING_SCAN_LIMIT_PER_MINUTE = 60;
export const ANNOUNCE_LIMIT_PER_MINUTE = 10;
export const INTEGRATION_BATCH_LIMIT_PER_MINUTE = 10;
/** Weighted units/min for POST /import; one unit per 40 page rows. */
export const IMPORT_LIMIT_UNITS_PER_MINUTE = 150;
export const IMPORT_PAGE_UNIT_ROWS = 40;
export const ENTRY_WRITE_LIMIT_PER_MINUTE = 120;
export const MIGRATION_LIMIT_PER_MINUTE = 10;
export const OAUTH_REVOKE_LIMIT_PER_MINUTE = 10;
export const ENTRY_HISTORY_LIMIT_PER_MINUTE = 60;
export const TEAM_DIRECTORY_LIMIT_PER_MINUTE = 60;
export const INTEGRATION_STATUS_LIMIT_PER_MINUTE = 60;
export const INTEGRATION_MISS_LIMIT_PER_MINUTE = 30;
export const HEALTH_LIMIT_PER_MINUTE = 60;
export const STATS_NIGHT_LIMIT_PER_MINUTE = 60;
export const CONFIG_READ_LIMIT_PER_MINUTE = 60;
export const VAPID_KEY_LIMIT_PER_MINUTE = 60;
export const TEAM_ME_LIMIT_PER_MINUTE = 60;
export const MIGRATION_STATUS_LIMIT_PER_MINUTE = 60;
export const PROJECT_MISS_LIMIT_PER_MINUTE = 30;
export const ACTOR_MISS_LIMIT_PER_MINUTE = 30;

const exportLimiter = new MembershipRateLimiter(EXPORT_LIMIT_PER_MINUTE);
const tagCountsLimiter = new MembershipRateLimiter(TAG_COUNTS_LIMIT_PER_MINUTE);
const projectCountsLimiter = new MembershipRateLimiter(PROJECT_COUNTS_LIMIT_PER_MINUTE);
const graphStatsLimiter = new MembershipRateLimiter(GRAPH_STATS_LIMIT_PER_MINUTE);
const graphDeepLimiter = new MembershipRateLimiter(GRAPH_DEEP_LIMIT_PER_MINUTE);
const statsLimiter = new MembershipRateLimiter(STATS_LIMIT_PER_MINUTE);
const recalledLimiter = new MembershipRateLimiter(RECALLED_LIMIT_PER_MINUTE);
const activityLimiter = new MembershipRateLimiter(ACTIVITY_LIMIT_PER_MINUTE);
const standingLimiter = new MembershipRateLimiter(STANDING_LIMIT_PER_MINUTE);
const chatLimiter = new MembershipRateLimiter(CHAT_LIMIT_PER_MINUTE);
const recallLimiter = new MembershipRateLimiter(RECALL_LIMIT_PER_MINUTE);
const digestLimiter = new MembershipRateLimiter(DIGEST_LIMIT_PER_MINUTE);
const graphViewLimiter = new MembershipRateLimiter(GRAPH_VIEW_LIMIT_PER_MINUTE);
const adminBatchLimiter = new MembershipRateLimiter(ADMIN_BATCH_LIMIT_PER_MINUTE);
const briefLimiter = new MembershipRateLimiter(BRIEF_LIMIT_PER_MINUTE);
const promptCapsuleLimiter = new MembershipRateLimiter(PROMPT_CAPSULE_LIMIT_PER_MINUTE);
const pushTriggerLimiter = new MembershipRateLimiter(PUSH_TRIGGER_LIMIT_PER_MINUTE);
const reviewQueueLimiter = new MembershipRateLimiter(REVIEW_QUEUE_LIMIT_PER_MINUTE);
const teamActivityLimiter = new MembershipRateLimiter(TEAM_ACTIVITY_LIMIT_PER_MINUTE);
const decisionsLimiter = new MembershipRateLimiter(DECISIONS_LIMIT_PER_MINUTE);
const listingScanLimiter = new MembershipRateLimiter(LISTING_SCAN_LIMIT_PER_MINUTE);
const announceLimiter = new MembershipRateLimiter(ANNOUNCE_LIMIT_PER_MINUTE);
const integrationBatchLimiter = new MembershipRateLimiter(INTEGRATION_BATCH_LIMIT_PER_MINUTE);
const importLimiter = new MembershipRateLimiter(IMPORT_LIMIT_UNITS_PER_MINUTE);
const entryWriteLimiter = new MembershipRateLimiter(ENTRY_WRITE_LIMIT_PER_MINUTE);
const migrationLimiter = new MembershipRateLimiter(MIGRATION_LIMIT_PER_MINUTE);
const oauthRevokeLimiter = new MembershipRateLimiter(OAUTH_REVOKE_LIMIT_PER_MINUTE);
const entryHistoryLimiter = new MembershipRateLimiter(ENTRY_HISTORY_LIMIT_PER_MINUTE);
const teamDirectoryLimiter = new MembershipRateLimiter(TEAM_DIRECTORY_LIMIT_PER_MINUTE);
const integrationStatusLimiter = new MembershipRateLimiter(INTEGRATION_STATUS_LIMIT_PER_MINUTE);
const integrationMissLimiter = new MembershipRateLimiter(INTEGRATION_MISS_LIMIT_PER_MINUTE);
const healthLimiter = new MembershipRateLimiter(HEALTH_LIMIT_PER_MINUTE);
const statsNightLimiter = new MembershipRateLimiter(STATS_NIGHT_LIMIT_PER_MINUTE);
const configReadLimiter = new MembershipRateLimiter(CONFIG_READ_LIMIT_PER_MINUTE);
const vapidKeyLimiter = new MembershipRateLimiter(VAPID_KEY_LIMIT_PER_MINUTE);
const teamMeLimiter = new MembershipRateLimiter(TEAM_ME_LIMIT_PER_MINUTE);
const migrationStatusLimiter = new MembershipRateLimiter(MIGRATION_STATUS_LIMIT_PER_MINUTE);
const projectMissLimiter = new MembershipRateLimiter(PROJECT_MISS_LIMIT_PER_MINUTE);
const actorMissLimiter = new MembershipRateLimiter(ACTOR_MISS_LIMIT_PER_MINUTE);

/** True when this identity may run another whole-brain export now. */
export function checkExportBrake(
  userId: string,
  limiter: MembershipRateLimiter = exportLimiter,
): boolean {
  return limiter.check(userId);
}

/** True when this identity may run another tag-counts scan now. */
export function checkTagCountsBrake(
  userId: string,
  limiter: MembershipRateLimiter = tagCountsLimiter,
): boolean {
  return limiter.check(userId);
}

/** True when this identity may run another project-counts scan now. */
export function checkProjectCountsBrake(
  userId: string,
  limiter: MembershipRateLimiter = projectCountsLimiter,
): boolean {
  return limiter.check(userId);
}

/** True when this identity may run another graph-stats histogram scan now. */
export function checkGraphStatsBrake(
  userId: string,
  limiter: MembershipRateLimiter = graphStatsLimiter,
): boolean {
  return limiter.check(userId);
}

/** True when this identity may run another graph deep audit now. */
export function checkGraphDeepBrake(
  userId: string,
  limiter: MembershipRateLimiter = graphDeepLimiter,
): boolean {
  return limiter.check(userId);
}

/** True when this identity may run another /stats full-corpus scan now. */
export function checkStatsBrake(
  userId: string,
  limiter: MembershipRateLimiter = statsLimiter,
): boolean {
  return limiter.check(userId);
}

/** True when this identity may run another /stats/recalled scan now. */
export function checkRecalledBrake(
  userId: string,
  limiter: MembershipRateLimiter = recalledLimiter,
): boolean {
  return limiter.check(userId);
}

/** True when this identity may run another /stats/activity window scan now. */
export function checkActivityBrake(
  userId: string,
  limiter: MembershipRateLimiter = activityLimiter,
): boolean {
  return limiter.check(userId);
}

/** True when this identity may run another /standing tag scan now. */
export function checkStandingBrake(
  userId: string,
  limiter: MembershipRateLimiter = standingLimiter,
): boolean {
  return limiter.check(userId);
}

/** True when this identity may run another /chat LLM inference now. */
export function checkChatBrake(
  userId: string,
  limiter: MembershipRateLimiter = chatLimiter,
): boolean {
  return limiter.check(userId);
}

/** True when this identity may run another /recall semantic+synthesis call now. */
export function checkRecallBrake(
  userId: string,
  limiter: MembershipRateLimiter = recallLimiter,
): boolean {
  return limiter.check(userId);
}

/**
 * Brake-spent config-read precheck: REST capture/append/update,
 * REST recall and MCP remember/append/update/recall check their
 * brake only after parameter validation, but validation itself
 * pays resolveConfig KV reads (capture two or three, recall one),
 * so once the bucket is spent, looping a valid request still
 * burns those KV reads ahead of the brake that refuses it. Peek
 * right after identity resolution, before body/config work; the
 * peek counts nothing, so bad input while unspent still burns no
 * allowance, and while spent even bad input waits the window
 * (same calibre as the MCP internal-token precheck).
 */
export function isEntryWriteBlocked(
  userId: string,
  limiter: MembershipRateLimiter = entryWriteLimiter,
): boolean {
  return limiter.isBlocked(userId);
}

export function isRecallBlocked(
  userId: string,
  limiter: MembershipRateLimiter = recallLimiter,
): boolean {
  return limiter.isBlocked(userId);
}

/** True when this identity may run another /digest LLM compression now. */
export function checkDigestBrake(
  userId: string,
  limiter: MembershipRateLimiter = digestLimiter,
): boolean {
  return limiter.check(userId);
}

/**
 * True when this identity may run another graph scan now
 * (GET /graph, GET /connections and the MCP connections tool
 * share this bucket).
 */
export function checkGraphViewBrake(
  userId: string,
  limiter: MembershipRateLimiter = graphViewLimiter,
): boolean {
  return limiter.check(userId);
}

/** True when this identity may run another admin batch-AI pass now. */
export function checkAdminBatchBrake(
  userId: string,
  limiter: MembershipRateLimiter = adminBatchLimiter,
): boolean {
  return limiter.check(userId);
}

/** True when this identity may run another brief multi-query read now (REST+MCP shared). */
export function checkBriefBrake(
  userId: string,
  limiter: MembershipRateLimiter = briefLimiter,
): boolean {
  return limiter.check(userId);
}

/**
 * Brake-spent parse-read precheck: REST /brief and filtered /list
 * (plus the MCP brief/list_recent/digest twins) resolve ?project= /
 * ?actor= against the registry/roster before their brake, so a known
 * name still pays that D1 read on every call. Once the bucket is
 * spent, looping a valid filtered request burns the parse read ahead
 * of the brake that refuses it. Peek after identity/cheap validation,
 * before project/actor resolution; the peek counts nothing, so bad
 * input while unspent still burns no allowance, and while spent even
 * bad input waits the window (same calibre as the config-read
 * precheck above).
 */
export function isBriefBlocked(
  userId: string,
  limiter: MembershipRateLimiter = briefLimiter,
): boolean {
  return limiter.isBlocked(userId);
}

/** True when this identity may run another prompt capsule read now. */
export function checkPromptCapsuleBrake(
  userId: string,
  limiter: MembershipRateLimiter = promptCapsuleLimiter,
): boolean {
  return limiter.check(userId);
}

/**
 * True when this identity may fire another admin push trigger now
 * (POST /push/run and /push/test share this bucket).
 */
export function checkPushTriggerBrake(
  userId: string,
  limiter: MembershipRateLimiter = pushTriggerLimiter,
): boolean {
  return limiter.check(userId);
}

/**
 * True when this identity may run another review-queue scan now
 * (GET /patterns, /stale and /loops share this bucket).
 */
export function checkReviewQueueBrake(
  userId: string,
  limiter: MembershipRateLimiter = reviewQueueLimiter,
): boolean {
  return limiter.check(userId);
}

/**
 * True when this identity may run another team-activity compound
 * scan now (GET /team/activity).
 */
export function checkTeamActivityBrake(
  userId: string,
  limiter: MembershipRateLimiter = teamActivityLimiter,
): boolean {
  return limiter.check(userId);
}

/**
 * True when this identity may run another decision-ledger scan now
 * (GET /decisions and /decisions/calibration share this bucket).
 */
export function checkDecisionsBrake(
  userId: string,
  limiter: MembershipRateLimiter = decisionsLimiter,
): boolean {
  return limiter.check(userId);
}

/**
 * True when this identity may run another listing scan now
 * (GET /count, filtered GET /list / MCP list_recent, the MCP
 * digest tag scan and the trash listing GET /trash / MCP
 * list_recent in_trash share this bucket).
 */
export function checkListingScanBrake(
  userId: string,
  limiter: MembershipRateLimiter = listingScanLimiter,
): boolean {
  return limiter.check(userId);
}

/** Brake-spent parse-read precheck for the listing bucket (see isBriefBlocked). */
export function isListingScanBlocked(
  userId: string,
  limiter: MembershipRateLimiter = listingScanLimiter,
): boolean {
  return limiter.isBlocked(userId);
}

/**
 * True when this identity may fire another announce trigger now
 * (POST /internal/announce rt and dg tiers share this bucket).
 */
export function checkAnnounceBrake(
  userId: string,
  limiter: MembershipRateLimiter = announceLimiter,
): boolean {
  return limiter.check(userId);
}

/**
 * True when this identity may run another admin integration batch now
 * (connect/sync/move/disconnect share this bucket).
 */
export function checkIntegrationBatchBrake(
  userId: string,
  limiter: MembershipRateLimiter = integrationBatchLimiter,
): boolean {
  return limiter.check(userId);
}

/**
 * Integration not-connected miss brake: sync/layer/move/disconnect
 * check the batch brake only after loadIntegration finds a record
 * (layer only on an actual change), so looping them against a
 * provider that is not connected burns a requireAdmin D1 identity
 * read plus a KV record read per call, unbraked. Peek per IP before
 * auth; count only authenticated not-connected 404s, so legitimate
 * connected work and unauthenticated probes burn nothing.
 */
export function isIntegrationMissBlocked(
  ip: string,
  limiter: MembershipRateLimiter = integrationMissLimiter,
): boolean {
  return limiter.isBlocked(ip);
}

export function recordIntegrationMiss(
  ip: string,
  limiter: MembershipRateLimiter = integrationMissLimiter,
): void {
  limiter.check(ip);
}

/**
 * Unknown-project miss brake: the project-filtered reads resolve
 * ?project= against the registry before their expensive-read brake
 * (parameter validation first, so bad input burns no allowance),
 * but an unknown slug is not free validation — resolution pays the
 * identity read plus getProject and the known-slugs lookup, then
 * 404s ahead of every brake, so looping a nonexistent project
 * across /list, /recall, /graph, /brief (and the MCP twins, which
 * share resolveProjectRead) burned D1 reads unbraked. Peek per
 * identity inside resolution; count only unknown-project 404s (and
 * the too-many-aliases 400, which also paid the registry read), so
 * known projects and grammar errors burn nothing. Not one of the
 * thirty-six expensive-read buckets.
 */
export function isProjectMissBlocked(
  userId: string,
  limiter: MembershipRateLimiter = projectMissLimiter,
): boolean {
  return limiter.isBlocked(userId);
}

export function recordProjectMiss(
  userId: string,
  limiter: MembershipRateLimiter = projectMissLimiter,
): void {
  limiter.check(userId);
}

/**
 * Unknown-actor miss brake: the actor-filtered listings (GET /list
 * and the MCP list_recent / explore_memory tools) resolve ?actor=
 * against the caller's roster before the listing-scan brake
 * (parameter validation first, so bad input burns no allowance),
 * but an unknown actor is not free validation — resolution pays
 * the identity read plus the roster join (users × memberships),
 * then 400s ahead of every brake, so looping invented actor names
 * burned D1 reads unbraked. Peek per identity inside resolution;
 * count only unknown-actor refusals, so known actors and `me`
 * (which pays no roster read) burn nothing. Not one of the
 * thirty-six expensive-read buckets.
 */
export function isActorMissBlocked(
  userId: string,
  limiter: MembershipRateLimiter = actorMissLimiter,
): boolean {
  return limiter.isBlocked(userId);
}

export function recordActorMiss(
  userId: string,
  limiter: MembershipRateLimiter = actorMissLimiter,
): void {
  limiter.check(userId);
}

/**
 * True when this identity may run another import page now, charged
 * by page size (one unit per IMPORT_PAGE_UNIT_ROWS rows, rounded
 * up) so rotating page sizes cannot multiply the allowance.
 */
export function checkImportBrake(
  userId: string,
  pageLimit: number,
  limiter: MembershipRateLimiter = importLimiter,
): boolean {
  return limiter.check(userId, Math.max(1, Math.ceil(pageLimit / IMPORT_PAGE_UNIT_ROWS)));
}

/**
 * True when this identity may run another entry write now
 * (REST capture/append/update, forget/restore/undo,
 * status/share/link/unlink, the review-action faces, the
 * registry write faces (projects CRUD, push subscribe/
 * unsubscribe, config patch/reset), the team administration
 * write faces (members/token/suspend/default-share/remove,
 * workspace rename, profile) and MCP
 * remember/append/update/forget/undo/set_status/share/link/
 * unlink/resolve share this bucket; undo/group passes its page
 * size and patterns/resolve its id count as cost).
 */
export function checkEntryWriteBrake(
  userId: string,
  cost = 1,
  limiter: MembershipRateLimiter = entryWriteLimiter,
): boolean {
  return limiter.check(userId, Math.max(1, cost));
}

/**
 * True when another migration action may run now (GET
 * /migration/estimate, POST /migration/reembed and POST
 * /migration/reset share this bucket). Keyed on the single
 * deployment credential — AUTH_TOKEN has no userId, and keying
 * by IP would let rotation reset the allowance.
 */
export function checkMigrationBrake(
  limiter: MembershipRateLimiter = migrationLimiter,
): boolean {
  return limiter.check("auth-token");
}

/**
 * True when another OAuth revoke-all may run now (POST
 * /oauth/revoke-all). Own bucket, not shared with migration, so
 * a migration drain cannot starve this security control; keyed
 * on the single deployment credential like migration.
 */
export function checkOAuthRevokeBrake(
  limiter: MembershipRateLimiter = oauthRevokeLimiter,
): boolean {
  return limiter.check("auth-token");
}

/**
 * True when this identity may run another entry-history read now
 * (GET /entry, GET /entry/version, the MCP `history` tool and
 * MCP `get(id, version)` share this bucket).
 */
export function checkEntryHistoryBrake(
  userId: string,
  limiter: MembershipRateLimiter = entryHistoryLimiter,
): boolean {
  return limiter.check(userId);
}

/**
 * True when this identity may run another team-directory read now
 * (GET /team/members, /team/roster, /team/workspaces and the MCP
 * `list_teams` tool share this bucket).
 */
export function checkTeamDirectoryBrake(
  userId: string,
  limiter: MembershipRateLimiter = teamDirectoryLimiter,
): boolean {
  return limiter.check(userId);
}

/** True when this identity may run another integration-status read now. */
export function checkIntegrationStatusBrake(
  userId: string,
  limiter: MembershipRateLimiter = integrationStatusLimiter,
): boolean {
  return limiter.check(userId);
}

/** True when this identity may run another health read now. */
export function checkHealthBrake(
  userId: string,
  limiter: MembershipRateLimiter = healthLimiter,
): boolean {
  return limiter.check(userId);
}

/** True when this identity may run another night-summary read now. */
export function checkStatsNightBrake(
  userId: string,
  limiter: MembershipRateLimiter = statsNightLimiter,
): boolean {
  return limiter.check(userId);
}

/** True when this identity may run another config read now. */
export function checkConfigReadBrake(
  userId: string,
  limiter: MembershipRateLimiter = configReadLimiter,
): boolean {
  return limiter.check(userId);
}

/** True when this identity may run another VAPID public-key read now. */
export function checkVapidKeyBrake(
  userId: string,
  limiter: MembershipRateLimiter = vapidKeyLimiter,
): boolean {
  return limiter.check(userId);
}

/** True when this identity may run another team-me profile read now. */
export function checkTeamMeBrake(
  userId: string,
  limiter: MembershipRateLimiter = teamMeLimiter,
): boolean {
  return limiter.check(userId);
}

/** True when another migration-status read may run now (GET
 * /migration/status). Own bucket, not shared with the migration
 * action faces, so neither can starve the other; keyed on the
 * single deployment credential like migration. */
export function checkMigrationStatusBrake(
  limiter: MembershipRateLimiter = migrationStatusLimiter,
): boolean {
  return limiter.check("auth-token");
}

/** Private, no-store 429 — never cached, never the shared CORS wildcard. */
export function expensiveReadDenyResponse(): Response {
  return new Response(JSON.stringify({ ok: false, error: "rate_limited" }), {
    status: 429,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "private, no-store",
      "Retry-After": "60",
    },
  });
}
