# Clean-Dorm Foundation local UAT

Use the migrated Docker database `resora-postgres` at `127.0.0.1:5432/resora`. Run commands from the repository root in PowerShell. The existing server environment must use development mode, a local database runtime URL and a local direct URL if configured, `BETTER_AUTH_URL=http://localhost:3000`, and `CORS_ORIGIN=http://localhost:3001`. Keep the web backend URLs pointed at `http://localhost:3000`. Keep localhost consistent across browser tabs and auth settings.

## Preview and apply the fixture

```powershell
pnpm.cmd run db:migrate:local --check
pnpm.cmd --dir apps/server exec bun --no-env-file src/scripts/prepare-clean-dorm.ts --check
```

Expect zero pending migrations. The fixture preview verifies both configured database targets and shows missing canonical dictionaries and the proposed fixture scope. Once the dictionaries exist, preview also checks the three accounts for provisioning conflicts.

| Login ID | Assignment | Building |
| --- | --- | --- |
| `uat.clean.a` | `HCO` / `ANGGOTA` | A |
| `uat.clean.b` | `HCO` / `ANGGOTA` | B |
| `uat.clean.kadep` | `ADAPTIF` / `KADEP` | A |

Each building gets `UAT Clean-Dorm Lantai 1` and `UAT Clean-Dorm Lantai 2`. Building A has `UAT-A101` through `UAT-A103` and `UAT-A201` through `UAT-A203`. Building B has the corresponding `UAT-B` labels. All three SRs join the `UAT Clean-Dorm Foundation` tenure from yesterday through 30 days after initial setup, using Jakarta calendar dates.

After explicit approval of these writes to the verified local database:

```powershell
pnpm.cmd --dir apps/server exec bun --no-env-file src/scripts/prepare-clean-dorm.ts --apply
```

Apply adds the missing canonical organization rows, provisions the exact synthetic accounts through Better Auth, then adds four floors, 12 rooms, one SR tenure and three memberships. The command stops on inventory or expired tenure conflicts. Matching fixtures are reused on a repeat run. Account creation, dictionary seeding, and inventory with tenure each commit independently. If a later step fails, review the reported error and private export status before rerunning. The credentials are stored in a protected, Git-ignored directory under `tmp/clean-dorm-uat/.private/sr-provisioning/`. Use only the export with an adjacent `COMMITTED` status. Preserve that export because reusing existing accounts does not generate new credentials.

The standalone `org:seed`, `sr:provision` and `system-admin:bootstrap --target local` entry points require separate `resora_identity_test_*` scratch targets. The fixture command uses the same canonical dictionary seed and SR CSV provisioner with the local application database guard. Account and SR tenure administration are also available in the application under `/admin/users` and `/admin/periods` for an authorized administrator. A current `ADAPTIF` + `KADEP` identity qualifies for period management directly. The foundation also recognizes an active `CLEAN_DORM_PERIOD_MANAGE` grant, whose issuance workflow remains open.

## Start the application

Open two PowerShell terminals at the repository root and run one command in each.

```powershell
pnpm.cmd run dev:server
```

```powershell
pnpm.cmd run dev:web
```

Open [local login](http://localhost:3001/login). Sign in with the ID and temporary password from the private export. If prompted, finish the password change using the existing form. Use separate browser profiles or sign out between accounts.

## Browser scenarios

| Step | Action | Expected result |
| --- | --- | --- |
| 1 | Sign in as `uat.clean.a` and open [Kebersihan Kamar](http://localhost:3001/kebersihan-kamar) from the menu. | Gedung A shows two floors and six A rooms. On a fresh fixture, the period list is empty. |
| 2 | While signed in as `uat.clean.a`, open [Kelola periode](http://localhost:3001/kebersihan-kamar/periode) directly. | The workspace has no management link. The direct route displays `Anda tidak memiliki akses kelola periode.` and offers no form. |
| 3 | Sign in as `uat.clean.kadep` and choose **Kelola periode**. Enter `UAT Clean-Dorm A+B`, use a start time before now and an end time after now in WIB, select only A and B, and save. | The page reports `Periode disimpan.` and lists the period with its schedule. |
| 4 | Sign in as each inspector and select `UAT Clean-Dorm A+B`. | Both inspectors see `Berlangsung`. Each sees `6 kamar dalam cakupan` with two floors of three rooms from their own building. |
| 5 | As Kadep, create `UAT Clean-Dorm A only` with the same valid time window and only A selected. Check the period list again on both inspector accounts. | The A-only period appears for A and is absent for B. B continues to see the A+B period and six B rooms. |
| 6 | For a server-side scope check, use the browser Network panel in the local test session. As inspector A, select the A+B period and repeat its `cleanDorm.periodTargets` request with only the `buildingId` changed to B's synthetic fixture ID from inspector B's workspace response. | The tRPC result is `FORBIDDEN` and returns no target data. The existing integration test also exercises this policy. |
| 7 | As an ordinary SR, open `/dashboard` and `/events` through the usual navigation. | Both pages load for the signed-in SR. Empty lists are expected on a fresh database. |

Creating periods in steps 3 and 5 writes two additional synthetic Clean-Dorm periods and 18 room target rows. Run those steps only after local UAT writes are approved. For the next set of checks, see [Phase 2 inspection drafts](inspection-drafts.md#local-manual-verification).

## Theme and dormitory reference checks

- Set a theme on the login page. Sign in, open Kebersihan Kamar, refresh, and sign out. The same theme should remain active. Repeat with the other theme. RESORA keeps a single browser preference in `theme`. On first load it copies a legacy workspace preference if the shared key has no value. If both exist, the shared preference takes precedence.
- In **Kelola periode**, numeric building codes appear in natural order from 1 to 12, followed by A–F. Identity owns the classifications. Putra comprises 1–10. Putri comprises A–F, 11, and 12. Classification is reference information. Access continues to use the active SR assignment and existing permissions.
- Floor and room lists sort numbers naturally while retaining the stored labels. Room `410` belongs to floor 4 according to the provided numbering convention. Room placement in RESORA uses its explicit floor and building references, and inspection screens keep labels from the period snapshot.

The A/B fixture already has four synthetic floors with three rooms each. Keep the current fixture, periods, and drafts for regression checks. The supplied capacity is 24 rooms per floor, with the `01–24` suffix sequence and building-specific floor counts still awaiting confirmation. The automated ordering test uses a 24-room example without persisting inventory. For a future fixture expansion, review the exact new room labels and floor IDs first, add only approved synthetic rows, and create a new period to check the expanded coverage. Existing period snapshots and draft references stay attached to their original targets. Run any local data changes only after explicit approval.
