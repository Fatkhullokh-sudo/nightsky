# NightSky dual AI architecture

**Status: proposal for review. Nothing here is implemented or deployed.** Researched 26 December 2026.

## Decisions needed from you

| # | Question | Recommendation |
| --- | --- | --- |
| D1 | Use Supabase Auth as the OAuth server, or a separate one? | Supabase, **only if** the M0 spike proves AI-client tokens can be confined (section 4) |
| D2 | May an external assistant start execution of an approved campaign? | No in v1. Execution starts from the dashboard |
| D3 | First external client | Claude: custom connectors on the free plan, including write tools |
| D4 | Real spending | Not before M6, on Telegram Ads only, after a separate approval from you |
| D5 | What happens to the unmerged `ns-002` branch? | Reuse its `ai_connections` and gateway; review the redesign separately |

## 1. Current architecture assessment

**What exists**

| Part | State |
| --- | --- |
| Front end | Static HTML, CSS and JavaScript on GitHub Pages from `main`, no build step |
| Auth | Supabase email and password. One user is one tenant; no organisations or members |
| Database (live) | 12 tables, all with RLS: marketplace (`profiles`, `listings`, `orders`, `order_events`, `ad_requests`, `messages`, `social_channels`, `contacts`), `ad_stats`, `ai_usage`, `ref_links`, `ref_clicks` |
| Edge Functions | `advisor` deployed (one server-side AI key, 20 questions a day) |
| Telegram Ads | PR #2: read-only function, table and page. Not deployed, no real API call yet |
| Own AI | `ns-002` branch: `ai_connections` table (008) and `ai-gateway` function. Not applied or deployed |
| Campaigns and ad accounts | **Browser storage only** (`js/ads.js`, `ns-ads`), with simulated numbers |
| Tests | `node --test`, plus SQL rule tests in `supabase/tests/`. No CI |

**Reusable:** metric and budget logic in `js/core.js` and `js/ads.js`; CSV import in `js/reports.js`; the database-enforced state machine in `guard_order` (the pattern for approvals); the AES-GCM code in the Telegram and gateway functions; `ai-gateway` provider handling.

**Gaps that block the vision**
1. There are no server-side campaigns or ad accounts, so an external assistant has nothing to retrieve.
2. No workspaces, audit log, general rate limiting or job runner.
3. Every RLS policy trusts any signed-in token. That becomes unsafe once AI clients hold tokens.
4. Supabase security advisor: `rls_auto_enable()` and `ref_open()` are callable without sign-in (`ref_open` is meant to be; check the other); leaked-password protection is off.
5. Functions use the legacy `anon` and `service_role` keys, which Supabase says it is deprecating in early 2027.
6. The repository has no licence file, so it is public but not formally open source.

## 2. Proposed architecture

```mermaid
flowchart TB
  subgraph Clients
    WEB[NightSky dashboard]
    EXT[Claude, ChatGPT and other MCP clients]
    LOCAL[Local model in the user's browser]
  end
  subgraph Adapters[Edge Functions, thin adapters]
    API[api]
    MCP[mcp]
    GW[ai-gateway]
  end
  subgraph Core[Shared tool layer]
    REG[Tool registry: schema, permission, handler]
    LOGIC[Pure logic: metrics, analysis, validation]
  end
  subgraph DB[Postgres]
    DATA[(accounts, drafts, approvals, jobs, audit)]
    GUARD[State rules, spending limits, RLS]
  end
  EXEC[executor worker]
  ADS[Ad platform adapters: simulator, then Telegram]

  WEB --> API --> REG
  EXT -->|OAuth token| MCP --> REG
  WEB --> GW --> REG
  LOCAL --- WEB
  REG --> LOGIC
  REG --> GUARD --> DATA
  DATA --> EXEC --> ADS
```

**Rules**
- Adapters only authenticate, translate the protocol and call the registry. No advertising logic in them.
- Anything that protects money lives in Postgres, so a bug in an adapter cannot bypass it.
- Ad platform tokens are decrypted only inside sync and execution functions. No tool returns them.
- Proposed layout: `supabase/functions/_shared/{core,tools,platforms}/` with thin `api/`, `mcp/`, `executor/` beside them.

**Dashboard additions** (new pages beside the existing ones, no rewrite): AI workspace (chat, model picker, campaign context), connections (AI providers and authorised assistants), draft preview, approvals, execution history.

**Who pays for the model**

| Use | Model runs at | NightSky AI cost |
| --- | --- | --- |
| External assistant over MCP | The user's assistant plan | None |
| Local model | The user's computer | None |
| ChatGPT plan inside NightSky | The user's ChatGPT plan, if OpenAI approves NightSky | None |
| User's API key or OpenRouter | The user's provider account | None |
| No connection | Fixed rules (demo mode) | None |

Using NightSky from an assistant does **not** make that subscription available in NightSky's own chat.

## 3. MCP integration design

- **Endpoint:** `https://<project>.supabase.co/functions/v1/mcp`, Streamable HTTP, HTTPS only.
- **Protocol:** target the current revision, [2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization) (stateless). Confirm which revisions each client actually sends during M3 and support those.
- **Discovery:** `401` with `WWW-Authenticate` pointing to Protected Resource Metadata (RFC 9728), which names the authorization server.
- **Tools only** in v1: no prompts, resources or sampling.
- **Tool annotations:** read tools marked read-only; write tools marked honestly. Never mark a write as read-only to get past a client's plan limit.
- **Output:** structured JSON, paged, size-capped, with `data_source: simulated | imported | platform`. Text written by other users (listing names, messages) is labelled as data.
- **Per call:** verify token, load the authorisation row, check permission and workspace, rate-limit, validate arguments, run, write an audit record.
- **For clients without write tools:** a read-only `prefill_link` returns a dashboard URL carrying a draft. Nothing changes until the user opens it and presses Save.

## 4. OAuth design

```mermaid
sequenceDiagram
  participant C as AI client
  participant M as NightSky MCP
  participant A as Supabase Auth
  participant U as User in browser
  C->>M: request without token
  M-->>C: 401 with resource metadata URL
  C->>M: GET protected resource metadata
  C->>A: GET authorization server metadata
  C->>A: register client (dynamic registration)
  C->>U: open authorize URL with PKCE and resource
  U->>A: sign in
  A-->>U: redirect to NightSky consent page
  U->>U: choose workspace, permissions, expiry
  U->>A: approve
  A-->>C: authorization code, then tokens
  C->>M: tool call with access token
  M->>M: check signature, issuer, audience, client_id
  M->>M: check NightSky authorisation (not revoked or expired)
  M-->>C: result
```

### What Supabase gives, and what it does not
[Supabase's OAuth 2.1 server](https://supabase.com/docs/guides/auth/oauth-server/getting-started) is in beta and provides PKCE, refresh rotation and dynamic client registration, with our own consent page. Limits that matter:

| Limit | Effect | Mitigation |
| --- | --- | --- |
| Scopes are only `openid email profile phone` and [do not control data access](https://supabase.com/docs/guides/auth/oauth-server/token-security) | No `drafts:write` scope | Permissions stored in `mcp_authorizations`, chosen on our consent page, checked on every call |
| An access token is a normal user JWT plus `client_id` | An AI client could call the REST API, or other functions, as the user | Access token hook: any token with `client_id` gets database role `nightsky_mcp` |
| The `resource` parameter is reportedly ignored ([open issue](https://github.com/supabase/auth/issues/2610)) | The MCP rule that tokens be bound to the server is not met natively | The hook sets `aud` to the MCP URL. This binds by client, not by request: acceptable only while NightSky is the one resource |
| Client ID Metadata Documents reported unsupported | Registration uses the deprecated dynamic method | Enable it with redirect-URI checks and rate limits; revisit |

**Confinement (the most important part).** `nightsky_mcp` starts with no table privileges. It gets `EXECUTE` on a short list of functions that check the authorisation row. Existing policies are written `to authenticated`, so they do not apply to it. In addition:
- revoke `PUBLIC` execute on existing functions that it would inherit;
- every Edge Function other than `mcp` rejects tokens that carry `client_id`;
- approval functions require `authenticated` and no `client_id`.

**M0 must prove all of this** on a test project, including that such a token cannot change the account's email or password through the Auth API. If it cannot be proved, use a separate authorization server that issues tokens valid only for MCP.

**Revocation and expiry:** short access tokens (15 to 60 minutes), authorisations expire after 90 days, and each call reads `revoked_at`, so revoking in the dashboard takes effect immediately even while a token is still valid.

## 5. Database schema proposal

**Reuse, do not duplicate**

| Requested | Use |
| --- | --- |
| `ai_provider_connections` | `ai_connections` from 008 |
| `mcp_oauth_clients` | Supabase's own OAuth client records |
| Telegram credential table | `telegram_ads_connections`, linked from `ad_accounts` |
| Imported statistics | `ad_stats` |

**New tables.** All carry `workspace_id`, have RLS by membership, and give browser roles read access only; writes go through functions.

| Table | Main columns | Keys and indexes |
| --- | --- | --- |
| `workspaces` | id, name, created_by | FK `auth.users` |
| `workspace_members` | workspace_id, user_id, role (`owner`, `editor`, `approver`) | PK both; index user_id |
| `ad_accounts` | id, platform, external_id, title, currency, mode (`simulated`, `read`, `write`), credential_ref | unique (workspace, platform, external_id) |
| `mcp_authorizations` | id, user_id, client_id, permissions text[], expires_at, revoked_at, last_used_at | unique active (user, client, workspace) |
| `spend_limits` | currency, per_campaign, per_day, per_month, paused | PK (workspace, currency) |
| `campaign_drafts` | id, account_id, status, current_version, created_via (`web`, `mcp`), client_id | index (workspace, status) |
| `campaign_versions` | draft_id, version, spec jsonb, spec_hash, created_by | PK (draft, version); never updated |
| `campaign_approvals` | id, draft_id, version, spec_hash, account_id, currency, max_total, daily_limit, starts_at, ends_at, approved_by, expires_at, revoked_at, used_at | one live approval per draft |
| `campaign_execution_jobs` | id, approval_id, state, idempotency_key, attempts, provider_refs, error | **unique approval_id**, unique idempotency_key |
| `audit_logs` | id, at, actor_user, actor_type, client_id, action, object, outcome, request_id | append only; no update or delete grants; index (workspace, at) |
| `rate_counters` | subject, window_start, count | PK (subject, window) |

`spec` holds objective, platform, budget, currency, dates, targeting, creatives and destination.

### Migration plan
Each step is its own pull request, additive, with a down script and SQL tests, run on a test project first.

| File | Content |
| --- | --- |
| `008_ai_connections.sql` | Existing, from `ns-002` |
| `009_workspaces.sql` | workspaces and members; a personal workspace for every existing user |
| `010_accounts_drafts.sql` | ad_accounts, drafts, versions; optional import of browser practice data by the user |
| `011_mcp_access.sql` | role, access token hook, authorisations, rate counters, audit log, function grants |
| `012_approvals_execution.sql` | limits, approvals, jobs, state rules |

The repeated number 006 is harmless while files are run by hand. Moving to `supabase/migrations/` with timestamps should happen before CI applies anything.

## 6. Tool specifications

Permissions: `accounts:read`, `campaigns:read`, `analytics:read`, `drafts:write`, `proposals:submit`. There is deliberately **no** approve or execute permission for AI clients. Every tool takes `workspace_id` implicitly from the authorisation, never from the model.

| Tool | Permission | Input | Output | MCP | Web |
| --- | --- | --- | --- | --- | --- |
| `list_ad_accounts` | accounts:read | platform? | id, platform, title, currency, mode | yes | yes |
| `list_campaigns` | campaigns:read | account_id?, status?, cursor? | page of drafts and campaigns | yes | yes |
| `get_analytics` | analytics:read | from, to (max 366 days), account_id?, group_by | spend, impressions, clicks, CTR, CPC, conversions, CPA, per currency and source | yes | yes |
| `analyze_performance` | analytics:read | from, to, account_id? | rule-based findings with the numbers behind them | yes | yes |
| `get_creative_brief` | campaigns:read | platform, objective, language | length limits, platform rules, account context | yes | yes |
| `create_campaign_draft` | drafts:write | spec, request_key | draft_id, version | yes | yes |
| `update_campaign_draft` | drafts:write | draft_id, base_version, spec | new version; old approvals cancelled | yes | yes |
| `validate_campaign` | campaigns:read | draft_id | errors, warnings, limit check | yes | yes |
| `submit_for_approval` | proposals:submit | draft_id, version | status, dashboard review URL | yes | yes |
| `get_approval_status` | campaigns:read | draft_id | pending, approved, rejected, expired, revoked | yes | yes |
| `get_execution_status` | campaigns:read | draft_id | job state, provider references | yes | yes |
| `prefill_link` | campaigns:read | spec | dashboard URL, nothing saved | yes | no |
| `generate_ad_copy`, `generate_strategy` | none | brief | text | **no** | yes |
| `approve_campaign`, `revoke_approval` | person only | approval fields | approval | **no** | yes |
| `execute_approved_campaign` | person only, run by the worker | approval_id | job | **no** | yes |

Generation is not an MCP tool: the external assistant is already the model, and a server-side generator would cost NightSky money. It uses `get_creative_brief`, writes the copy and saves a draft.

Errors are `{code, message, field?}` with codes `invalid_argument`, `not_found` (also for other tenants' ids), `forbidden`, `conflict`, `rate_limited`, `limit_exceeded`.

## 7. Approval and spending security

```mermaid
stateDiagram-v2
  [*] --> draft
  draft --> submitted
  submitted --> draft: edited
  submitted --> rejected
  submitted --> approved: a person in the dashboard
  approved --> draft: edited, approval cancelled
  approved --> expired
  approved --> revoked
  approved --> queued: launch
  queued --> running
  running --> succeeded
  running --> failed
  running --> needs_review: outcome unknown
```

1. **Only a person approves**, on a NightSky page that shows account, total and daily budget, currency, dates, targeting and the exact ad. For real money, require sign-in again (or MFA) within the last 5 minutes. "Yes" typed into an AI chat is never an approval.
2. **The approval is bound** to a version and a hash the database computes from the stored spec, plus account, currency, budget ceiling, dates and targeting.
3. **Any edit** makes a new version and cancels the approval in the same transaction.
4. **Expiry and revocation:** 24 hours by default; revocable until the job starts. After launch, "stop" is a separate action.
5. **Execution** locks the approval, re-checks hash, expiry, revocation, account, currency, spending limits and the kill switch, then marks it used. Unique `approval_id` makes a second launch impossible.
6. **Provider calls** carry an idempotency key per step where supported (the Telegram Ads clients document `Idempotency-Key`). An uncertain result goes to `needs_review` and is never blindly retried.
7. **Reconcile** after launch: read the ad back and compare budget, targeting and text; alert on any difference.
8. **Limits** are per currency with no conversion. A workspace with no limit set cannot spend.
9. **Prompt injection:** tool results and imported text are untrusted. The worst an injected instruction can do is create or submit a draft, which a person still has to read and approve.

**Threats and tests**

| Threat | Control | Automated test |
| --- | --- | --- |
| AI token used outside MCP | restricted role, functions reject `client_id` | REST, RPC and function calls with such a token are refused |
| Cross-tenant access | membership checks in RLS and functions | two tenants, every tool with the other's ids |
| Missing permission | per-tool check | each tool without its permission |
| Edit after approval | versions and hash | edit, then launch fails |
| Double or replayed launch | unique keys, single use | parallel launches create one job |
| Over-limit spend | database check at approval and execution | boundary values per currency |
| Revoked assistant | row check per call | revoke, next call fails |
| Flooding and fake approvals | rate limits, pending-proposal cap | exceed limits |

## 8. Provider compatibility

"Documented" means the provider's own pages; "reported" means third-party guides. **Nothing has been connected to NightSky yet.**

### NightSky inside an assistant (MCP)

| Client | Custom remote MCP | Write tools | Conditions | Confidence |
| --- | --- | --- | --- | --- |
| Claude | Yes | Yes | [All plans; Free limited to one connector](https://support.claude.com/en/articles/11176164-use-connectors-to-extend-claude-s-capabilities) | Documented |
| ChatGPT | Yes | Business, Enterprise, Edu only | Pro read-only; [Plus reports conflict](https://feedcadence.com/blog/add-mcp-connector-chatgpt/) | Reported; official help page could not be fetched |
| Gemini app | Yes | Not verified | [US, 18+, personal account, English](https://tactiq.io/learn/google-gemini-mcp-support) | Reported. A user in Uzbekistan cannot test this |
| Gemini Enterprise | Yes, admin set-up | Not verified | Business product | Reported |
| Grok | Reported | Not verified | Reports differ on paid plans | **Unverified. Make no compatibility claim** |

### A provider inside NightSky

| Route | Supported? | Notes |
| --- | --- | --- |
| ChatGPT plan ([Sign in with ChatGPT](https://developers.openai.com/siwc/quickstart)) | Yes, with conditions | Plan usage is open to open-source and locally run apps. [Paid or remotely hosted apps must apply](https://developers.openai.com/siwc/token-sharing-open-source). NightSky is hosted, so apply |
| Claude plan | **No** | Anthropic does not let third-party apps offer Claude.ai login without approval |
| Gemini subscription | None found | Use an API key |
| Grok subscription | Not researched | |
| OpenRouter | Yes, [OAuth with PKCE](https://openrouter.ai/docs/oauth) | Spends the user's OpenRouter credit, not a chat subscription |
| Ollama, LM Studio | Yes | Browser to localhost; needs allowed origins; some browsers block it |
| API keys | Yes | Optional, encrypted server-side (`ns-002`) |

## 9. Implementation milestones

Each is a separate branch and pull request. Nothing merges without your approval.

| Milestone | Delivers | Done when |
| --- | --- | --- |
| Before M0 | Telegram read-only verified (PR #2) | A real round-trip succeeds, or you decide not to wait |
| **M0 spike** (test project, throwaway) | OAuth, token hook, one `whoami` tool in Claude | Confinement tests in section 4 pass, or D1 changes |
| M1 | Shared tool layer; workspaces; accounts and drafts on the server | Dashboard uses `api`; tenant tests pass |
| M2 | Approvals, limits, simulator executor, history | All section 7 tests pass; no real spend possible |
| M3 | MCP server with read tools, consent and revoke pages | Verified in Claude; ChatGPT result recorded |
| M4 | MCP draft and submit tools | Draft in Claude, approve in NightSky, see status |
| M5 | AI workspace: local, OpenRouter, keys; apply for ChatGPT plan usage | Same tools as MCP |
| M6 | Telegram Ads writes, small capped budget | Your written go-ahead; reconciliation passes on a real ad |
| Later | Google, Yandex, TikTok, more AI clients | |

## 10. Risks and open questions

| Risk or question | Why it matters | Next step |
| --- | --- | --- |
| Can Supabase OAuth tokens be fully confined, including the Auth API? | Account takeover or data access by an AI client | M0, blocks everything else |
| Does a hook-assigned role work with PostgREST and `@supabase/server`? | The confinement design depends on it | M0 |
| Does the project use asymmetric JWT signing keys? | Required by Supabase's MCP helper | Check in the dashboard |
| Supabase OAuth server is beta | Behaviour or price may change | Keep auth behind one module |
| ChatGPT write tools need business plans | Most individual users get read plus prefill link | Accept; re-check at M3 |
| Gemini limited to the US (reported) | No local testing | Defer |
| Will OpenAI approve a hosted portfolio app? | Plan usage in NightSky may not be available | Apply; do not depend on it |
| Telegram token grants full control | Read-only is enforced by our code only | Encrypt, never expose, revoke guidance |
| Telegram API idempotency window and rate limits are unpublished or unchecked | Duplicate or stuck spend | Confirm with the official docs (advertiser login) before M6 |
| No real ad account access | Execution stays simulated | Say so in the interface |
| Personal data, and advertising law in Uzbekistan | Audit logs hold identifiers; some ads are restricted | Retention period and legal review before real users |
| Scope for one portfolio project | M1 to M4 is a large amount of work | Stop after M4 if it is enough to show |
