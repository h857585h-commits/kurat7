<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Architecture rules
- Public identity defaults and resolution live in `src/lib/brand.ts`; editable copy uses the existing branding snapshot/action so one saved identity drives pages, metadata and exports.
- Data access: all reads/writes go through server code using Drizzle in proxy mode (`src/db/index.ts`) which executes SQL via the service-role-only `app_exec` database function; tables have RLS on with no client policies. Why: the app's permission logic (`src/lib/perms.ts`) lives server-side and the runtime has no raw Postgres socket.
- Never call `app_exec` from browser code or grant it to anon/authenticated; it runs arbitrary SQL.
- Classify statement mode on the parameterised SQL, and inline params only via `inlineParams` (single pass). Why: values must never change the query shape.
- Transactions are not atomic under the proxy (`db.transaction` runs statements sequentially). Why: stateless RPC per statement.
- Auth: Lovable Cloud auth in the browser; `getCurrentUser` maps the auth user to `users.authId`, linking an unlinked row by verified email on first login, else creating one (first account = owner, invite token in metadata = team admin). Why: preserves imported users' integer ids, roles and data.
- Roles/permissions stay on the `users` table because that table is server-only (no client grants).
- Site data flows through one snapshot server function (`fetchSnapshot`) and one action server function (`runAction`, the former /api/action). `router.refresh()` from the Next shim invalidates the snapshot query.
- `src/lib/next-shims/*` give imported components their old Next.js imports (Link, useRouter, cookies, NextResponse); prefer TanStack APIs in new code.
- Record migration path: dashboard backup JSON import (`backup.import`) strips password hashes, converts ISO timestamps and resets id sequences.
- Undetermined schedule fields use empty strings and shared `src/lib/match-schedule.ts` validation; display formatters provide Arabic fallbacks so no fabricated appointment is saved.
- The uploaded league calendar is represented in `src/lib/fahud-fixtures.ts`; reconcile unordered team pairs within each tournament and infer byes from complete rounds, preserving existing fixture IDs/results.
- Player RP is computed client-side from finished matches in `src/lib/rp.ts` (no stored column). Why: always consistent with recorded results.

- Player profiles and studio player exports share `DigitalPlayerCard`; recent appearances and tier progress live in `src/lib/player-card.ts`. Why: keep card statistics consistent and never infer player appearances from team fixtures alone.

- Official sheet imports are explicit data operations, never page-load seeding; preserve fixture IDs and do not delete unrelated rows. Why: imported legacy seeds contain unrelated hard-coded IDs.
- Imported event minute 0 means unreported, and recordedName preserves staff/unknown participants without a fake player record. Why: official sheets omit minutes and include staff cards.
- Fixed reviewed source data is archived under scripts/manar-2026.json, not imported by runtime modules. Why: traceability without per-request memory cost.
