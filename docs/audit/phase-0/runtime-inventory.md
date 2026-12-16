# Phase 0 runtime inventory

Source checkpoint `0cf4cddc86686cc80e3bafdaac54d93790777d4d`. Paths and procedure initializers are static observations. Validation, compatibility, authorization and lifecycle details remain in the linked source and [module documents](../../module-data-ownership.md).

## Workspaces and release entrypoints

- [`.github/workflows/ci.yml`](../../../.github/workflows/ci.yml#L1)
- [`.github/workflows/deploy-coolify.yml`](../../../.github/workflows/deploy-coolify.yml#L1)
- [`.github/workflows/docker-publish.yml`](../../../.github/workflows/docker-publish.yml#L1)
- [`.github/workflows/docker-verify.yml`](../../../.github/workflows/docker-verify.yml#L1)
- [`apps/server/package.json`](../../../apps/server/package.json#L1)
- [`apps/web/package.json`](../../../apps/web/package.json#L1)
- [`packages/api/package.json`](../../../packages/api/package.json#L1)
- [`packages/auth/package.json`](../../../packages/auth/package.json#L1)
- [`packages/config/package.json`](../../../packages/config/package.json#L1)
- [`packages/db/package.json`](../../../packages/db/package.json#L1)
- [`packages/storage/package.json`](../../../packages/storage/package.json#L1)
- [`packages/ui/package.json`](../../../packages/ui/package.json#L1)

The [release guide](../../setup.md#11-main-server-cicd) describes Coolify, image publication, manual migration acknowledgement and separate Vercel operation. Use the [root scripts](../../../package.json) for verification. The database schema and migration directories are separate from executing a migration.

## App Router (57 pages and 2 handlers)

| Route | Source |
| --- | --- |
| `/` | [`apps/web/src/app/page.tsx`](../../../apps/web/src/app/page.tsx#L1) |
| `/admin/periods` | [`apps/web/src/app/(authenticated)/admin/periods/page.tsx`](../../../apps/web/src/app/(authenticated)/admin/periods/page.tsx#L1) |
| `/admin/users` | [`apps/web/src/app/(authenticated)/admin/users/page.tsx`](../../../apps/web/src/app/(authenticated)/admin/users/page.tsx#L1) |
| `/admin/users/ditmawa` | [`apps/web/src/app/(authenticated)/admin/users/ditmawa/page.tsx`](../../../apps/web/src/app/(authenticated)/admin/users/ditmawa/page.tsx#L1) |
| `/admin/users/new` | [`apps/web/src/app/(authenticated)/admin/users/new/page.tsx`](../../../apps/web/src/app/(authenticated)/admin/users/new/page.tsx#L1) |
| `/api/deployment-ready` | [`apps/web/src/app/api/deployment-ready/route.ts`](../../../apps/web/src/app/api/deployment-ready/route.ts#L1) |
| `/api/evaluator/session` | [`apps/web/src/app/api/evaluator/session/route.ts`](../../../apps/web/src/app/api/evaluator/session/route.ts#L1) |
| `/aspirasi` | [`apps/web/src/app/(authenticated)/aspirasi/page.tsx`](../../../apps/web/src/app/(authenticated)/aspirasi/page.tsx#L1) |
| `/aspirasi/kelola` | [`apps/web/src/app/(authenticated)/aspirasi/kelola/page.tsx`](../../../apps/web/src/app/(authenticated)/aspirasi/kelola/page.tsx#L1) |
| `/aspirasi/kelola/[aspirationId]` | [`apps/web/src/app/(authenticated)/aspirasi/kelola/[aspirationId]/page.tsx`](../../../apps/web/src/app/(authenticated)/aspirasi/kelola/[aspirationId]/page.tsx#L1) |
| `/attendance/history` | [`apps/web/src/app/(authenticated)/attendance/history/page.tsx`](../../../apps/web/src/app/(authenticated)/attendance/history/page.tsx#L1) |
| `/berita-acara` | [`apps/web/src/app/(authenticated)/berita-acara/page.tsx`](../../../apps/web/src/app/(authenticated)/berita-acara/page.tsx#L1) |
| `/berita-acara/[logId]` | [`apps/web/src/app/(authenticated)/berita-acara/[logId]/page.tsx`](../../../apps/web/src/app/(authenticated)/berita-acara/[logId]/page.tsx#L1) |
| `/berita-acara/gedung/[buildingId]` | [`apps/web/src/app/(authenticated)/berita-acara/gedung/[buildingId]/page.tsx`](../../../apps/web/src/app/(authenticated)/berita-acara/gedung/[buildingId]/page.tsx#L1) |
| `/berita-acara/ringkasan` | [`apps/web/src/app/(authenticated)/berita-acara/ringkasan/page.tsx`](../../../apps/web/src/app/(authenticated)/berita-acara/ringkasan/page.tsx#L1) |
| `/berita-acara/tulis` | [`apps/web/src/app/(authenticated)/berita-acara/tulis/page.tsx`](../../../apps/web/src/app/(authenticated)/berita-acara/tulis/page.tsx#L1) |
| `/broadcasts` | [`apps/web/src/app/(authenticated)/broadcasts/page.tsx`](../../../apps/web/src/app/(authenticated)/broadcasts/page.tsx#L1) |
| `/broadcasts/history` | [`apps/web/src/app/(authenticated)/broadcasts/history/page.tsx`](../../../apps/web/src/app/(authenticated)/broadcasts/history/page.tsx#L1) |
| `/change-password` | [`apps/web/src/app/change-password/page.tsx`](../../../apps/web/src/app/change-password/page.tsx#L1) |
| `/cms` | [`apps/web/src/app/(authenticated)/cms/page.tsx`](../../../apps/web/src/app/(authenticated)/cms/page.tsx#L1) |
| `/cms/[contentId]` | [`apps/web/src/app/(authenticated)/cms/[contentId]/page.tsx`](../../../apps/web/src/app/(authenticated)/cms/[contentId]/page.tsx#L1) |
| `/cms/buildings` | [`apps/web/src/app/(authenticated)/cms/buildings/page.tsx`](../../../apps/web/src/app/(authenticated)/cms/buildings/page.tsx#L1) |
| `/cms/events` | [`apps/web/src/app/(authenticated)/cms/events/page.tsx`](../../../apps/web/src/app/(authenticated)/cms/events/page.tsx#L1) |
| `/cms/events/[contentId]` | [`apps/web/src/app/(authenticated)/cms/events/[contentId]/page.tsx`](../../../apps/web/src/app/(authenticated)/cms/events/[contentId]/page.tsx#L1) |
| `/cms/events/new` | [`apps/web/src/app/(authenticated)/cms/events/new/page.tsx`](../../../apps/web/src/app/(authenticated)/cms/events/new/page.tsx#L1) |
| `/cms/new` | [`apps/web/src/app/(authenticated)/cms/new/page.tsx`](../../../apps/web/src/app/(authenticated)/cms/new/page.tsx#L1) |
| `/cms/pages` | [`apps/web/src/app/(authenticated)/cms/pages/page.tsx`](../../../apps/web/src/app/(authenticated)/cms/pages/page.tsx#L1) |
| `/cms/photo-tour` | [`apps/web/src/app/(authenticated)/cms/photo-tour/page.tsx`](../../../apps/web/src/app/(authenticated)/cms/photo-tour/page.tsx#L1) |
| `/cms/senior-residents` | [`apps/web/src/app/(authenticated)/cms/senior-residents/page.tsx`](../../../apps/web/src/app/(authenticated)/cms/senior-residents/page.tsx#L1) |
| `/committees` | [`apps/web/src/app/(authenticated)/committees/page.tsx`](../../../apps/web/src/app/(authenticated)/committees/page.tsx#L1) |
| `/committees/[committeeId]` | [`apps/web/src/app/(authenticated)/committees/[committeeId]/page.tsx`](../../../apps/web/src/app/(authenticated)/committees/[committeeId]/page.tsx#L1) |
| `/dashboard` | [`apps/web/src/app/(authenticated)/dashboard/page.tsx`](../../../apps/web/src/app/(authenticated)/dashboard/page.tsx#L1) |
| `/design-system` | [`apps/web/src/app/(authenticated)/design-system/page.tsx`](../../../apps/web/src/app/(authenticated)/design-system/page.tsx#L1) |
| `/ditmawa/[halaman]` | [`apps/web/src/app/(authenticated)/ditmawa/[halaman]/page.tsx`](../../../apps/web/src/app/(authenticated)/ditmawa/[halaman]/page.tsx#L1) |
| `/dt` | [`apps/web/src/app/(authenticated)/dt/page.tsx`](../../../apps/web/src/app/(authenticated)/dt/page.tsx#L1) |
| `/events` | [`apps/web/src/app/(authenticated)/events/page.tsx`](../../../apps/web/src/app/(authenticated)/events/page.tsx#L1) |
| `/events/[eventId]` | [`apps/web/src/app/(authenticated)/events/[eventId]/page.tsx`](../../../apps/web/src/app/(authenticated)/events/[eventId]/page.tsx#L1) |
| `/events/[eventId]/edit` | [`apps/web/src/app/(authenticated)/events/[eventId]/edit/page.tsx`](../../../apps/web/src/app/(authenticated)/events/[eventId]/edit/page.tsx#L1) |
| `/events/[eventId]/registration` | [`apps/web/src/app/(authenticated)/events/[eventId]/registration/page.tsx`](../../../apps/web/src/app/(authenticated)/events/[eventId]/registration/page.tsx#L1) |
| `/events/new` | [`apps/web/src/app/(authenticated)/events/new/page.tsx`](../../../apps/web/src/app/(authenticated)/events/new/page.tsx#L1) |
| `/events/points` | [`apps/web/src/app/(authenticated)/events/points/page.tsx`](../../../apps/web/src/app/(authenticated)/events/points/page.tsx#L1) |
| `/f/[token]` | [`apps/web/src/app/f/[token]/page.tsx`](../../../apps/web/src/app/f/[token]/page.tsx#L1) |
| `/forgot-password` | [`apps/web/src/app/forgot-password/page.tsx`](../../../apps/web/src/app/forgot-password/page.tsx#L1) |
| `/i/[token]` | [`apps/web/src/app/i/[token]/page.tsx`](../../../apps/web/src/app/i/[token]/page.tsx#L1) |
| `/kebersihan-kamar` | [`apps/web/src/app/(authenticated)/kebersihan-kamar/page.tsx`](../../../apps/web/src/app/(authenticated)/kebersihan-kamar/page.tsx#L1) |
| `/kebersihan-kamar/inspeksi/[periodId]/[roomId]` | [`apps/web/src/app/(authenticated)/kebersihan-kamar/inspeksi/[periodId]/[roomId]/page.tsx`](../../../apps/web/src/app/(authenticated)/kebersihan-kamar/inspeksi/[periodId]/[roomId]/page.tsx#L1) |
| `/kebersihan-kamar/periode` | [`apps/web/src/app/(authenticated)/kebersihan-kamar/periode/page.tsx`](../../../apps/web/src/app/(authenticated)/kebersihan-kamar/periode/page.tsx#L1) |
| `/login` | [`apps/web/src/app/login/page.tsx`](../../../apps/web/src/app/login/page.tsx#L1) |
| `/pelanggaran` | [`apps/web/src/app/(authenticated)/pelanggaran/page.tsx`](../../../apps/web/src/app/(authenticated)/pelanggaran/page.tsx#L1) |
| `/penilaian` | [`apps/web/src/app/(authenticated)/penilaian/page.tsx`](../../../apps/web/src/app/(authenticated)/penilaian/page.tsx#L1) |
| `/penilaian/isi` | [`apps/web/src/app/(authenticated)/penilaian/isi/page.tsx`](../../../apps/web/src/app/(authenticated)/penilaian/isi/page.tsx#L1) |
| `/profile` | [`apps/web/src/app/(authenticated)/profile/page.tsx`](../../../apps/web/src/app/(authenticated)/profile/page.tsx#L1) |
| `/reset-password` | [`apps/web/src/app/reset-password/page.tsx`](../../../apps/web/src/app/reset-password/page.tsx#L1) |
| `/scan` | [`apps/web/src/app/(authenticated)/scan/page.tsx`](../../../apps/web/src/app/(authenticated)/scan/page.tsx#L1) |
| `/violations` | [`apps/web/src/app/(authenticated)/violations/page.tsx`](../../../apps/web/src/app/(authenticated)/violations/page.tsx#L1) |
| `/violations/[reportId]` | [`apps/web/src/app/(authenticated)/violations/[reportId]/page.tsx`](../../../apps/web/src/app/(authenticated)/violations/[reportId]/page.tsx#L1) |
| `/violations/dashboard` | [`apps/web/src/app/(authenticated)/violations/dashboard/page.tsx`](../../../apps/web/src/app/(authenticated)/violations/dashboard/page.tsx#L1) |
| `/violations/history` | [`apps/web/src/app/(authenticated)/violations/history/page.tsx`](../../../apps/web/src/app/(authenticated)/violations/history/page.tsx#L1) |
| `/violations/new` | [`apps/web/src/app/(authenticated)/violations/new/page.tsx`](../../../apps/web/src/app/(authenticated)/violations/new/page.tsx#L1) |

## Mounted tRPC namespaces

Names below are traced from the composition root and router initializers. A public initializer does not remove any validation, ingress or service-level gate.

The nested namespaces are [`dashboard.ditmawa`](../../../packages/api/src/modules/dashboard/dashboard.router.ts#L22) and [`penilaian.forms`](../../../packages/api/src/modules/penilaian/penilaian.router.ts#L106). The forms source also defines the separately mounted `penilaianPublicForm` router. The root includes `healthCheck` and `privateData`.

- **activity** · [`packages/api/src/transport/activity.router.ts`](../../../packages/api/src/transport/activity.router.ts#L1)
- **aspiration** · [`packages/api/src/modules/aspiration/aspiration.router.ts`](../../../packages/api/src/modules/aspiration/aspiration.router.ts#L1)
- **attendance** · [`packages/api/src/transport/attendance.router.ts`](../../../packages/api/src/transport/attendance.router.ts#L1)
- **broadcast** · [`packages/api/src/modules/broadcast/broadcast.router.ts`](../../../packages/api/src/modules/broadcast/broadcast.router.ts#L1)
- **cleanDorm** · [`packages/api/src/modules/clean-dorm/clean-dorm.router.ts`](../../../packages/api/src/modules/clean-dorm/clean-dorm.router.ts#L1)
- **cms** · [`packages/api/src/modules/cms/cms.router.ts`](../../../packages/api/src/modules/cms/cms.router.ts#L1)
- **committee** · [`packages/api/src/modules/committee/committee.router.ts`](../../../packages/api/src/modules/committee/committee.router.ts#L1)
- **dailyLog** · [`packages/api/src/modules/daily-log/daily-log.router.ts`](../../../packages/api/src/modules/daily-log/daily-log.router.ts#L1)
- **dashboard** · [`packages/api/src/modules/dashboard/dashboard.router.ts`](../../../packages/api/src/modules/dashboard/dashboard.router.ts#L1)
- **dt** · [`packages/api/src/transport/dt.router.ts`](../../../packages/api/src/transport/dt.router.ts#L1)
- **penilaian** · [`packages/api/src/modules/penilaian/penilaian.router.ts`](../../../packages/api/src/modules/penilaian/penilaian.router.ts#L1)
- **penilaianPublicForm** · [`packages/api/src/modules/penilaian/forms/forms.router.ts`](../../../packages/api/src/modules/penilaian/forms/forms.router.ts#L1)
- **violations** · [`packages/api/src/modules/violations/violations.router.ts`](../../../packages/api/src/modules/violations/violations.router.ts#L1)
- **identity** · [`packages/api/src/modules/identity/identity.router.ts`](../../../packages/api/src/modules/identity/identity.router.ts#L1) plus publicIdentityCard in [`packages/api/src/routers/index.ts`](../../../packages/api/src/routers/index.ts#L20)

| Procedure initializer | Source |
| --- | --- |
| `submissionContext` · `protectedProcedure` | [`packages/api/src/modules/aspiration/aspiration.router.ts`](../../../packages/api/src/modules/aspiration/aspiration.router.ts#L31) |
| `submit` · `protectedProcedure` | [`packages/api/src/modules/aspiration/aspiration.router.ts`](../../../packages/api/src/modules/aspiration/aspiration.router.ts#L34) |
| `list` · `protectedProcedure` | [`packages/api/src/modules/aspiration/aspiration.router.ts`](../../../packages/api/src/modules/aspiration/aspiration.router.ts#L39) |
| `summary` · `protectedProcedure` | [`packages/api/src/modules/aspiration/aspiration.router.ts`](../../../packages/api/src/modules/aspiration/aspiration.router.ts#L42) |
| `detail` · `protectedProcedure` | [`packages/api/src/modules/aspiration/aspiration.router.ts`](../../../packages/api/src/modules/aspiration/aspiration.router.ts#L45) |
| `updateStatus` · `protectedProcedure` | [`packages/api/src/modules/aspiration/aspiration.router.ts`](../../../packages/api/src/modules/aspiration/aspiration.router.ts#L50) |
| `setSensitivity` · `protectedProcedure` | [`packages/api/src/modules/aspiration/aspiration.router.ts`](../../../packages/api/src/modules/aspiration/aspiration.router.ts#L55) |
| `addNote` · `protectedProcedure` | [`packages/api/src/modules/aspiration/aspiration.router.ts`](../../../packages/api/src/modules/aspiration/aspiration.router.ts#L60) |
| `savePublicDraft` · `protectedProcedure` | [`packages/api/src/modules/aspiration/aspiration.router.ts`](../../../packages/api/src/modules/aspiration/aspiration.router.ts#L65) |
| `discardPublicDraft` · `protectedProcedure` | [`packages/api/src/modules/aspiration/aspiration.router.ts`](../../../packages/api/src/modules/aspiration/aspiration.router.ts#L70) |
| `publish` · `protectedProcedure` | [`packages/api/src/modules/aspiration/aspiration.router.ts`](../../../packages/api/src/modules/aspiration/aspiration.router.ts#L75) |
| `withdraw` · `protectedProcedure` | [`packages/api/src/modules/aspiration/aspiration.router.ts`](../../../packages/api/src/modules/aspiration/aspiration.router.ts#L80) |
| `list` · `protectedProcedure` | [`packages/api/src/modules/broadcast/broadcast.router.ts`](../../../packages/api/src/modules/broadcast/broadcast.router.ts#L19) |
| `latest` · `protectedProcedure` | [`packages/api/src/modules/broadcast/broadcast.router.ts`](../../../packages/api/src/modules/broadcast/broadcast.router.ts#L22) |
| `detail` · `protectedProcedure` | [`packages/api/src/modules/broadcast/broadcast.router.ts`](../../../packages/api/src/modules/broadcast/broadcast.router.ts#L25) |
| `create` · `protectedProcedure` | [`packages/api/src/modules/broadcast/broadcast.router.ts`](../../../packages/api/src/modules/broadcast/broadcast.router.ts#L30) |
| `update` · `protectedProcedure` | [`packages/api/src/modules/broadcast/broadcast.router.ts`](../../../packages/api/src/modules/broadcast/broadcast.router.ts#L33) |
| `archive` · `protectedProcedure` | [`packages/api/src/modules/broadcast/broadcast.router.ts`](../../../packages/api/src/modules/broadcast/broadcast.router.ts#L38) |
| `inspectionDraft` · `protectedProcedure` | [`packages/api/src/modules/clean-dorm/clean-dorm.router.ts`](../../../packages/api/src/modules/clean-dorm/clean-dorm.router.ts#L33) |
| `uploadIntent` · `protectedProcedure` | [`packages/api/src/modules/clean-dorm/clean-dorm.router.ts`](../../../packages/api/src/modules/clean-dorm/clean-dorm.router.ts#L38) |
| `completeUpload` · `protectedProcedure` | [`packages/api/src/modules/clean-dorm/clean-dorm.router.ts`](../../../packages/api/src/modules/clean-dorm/clean-dorm.router.ts#L48) |
| `saveInspectionDraft` · `protectedProcedure` | [`packages/api/src/modules/clean-dorm/clean-dorm.router.ts`](../../../packages/api/src/modules/clean-dorm/clean-dorm.router.ts#L53) |
| `finalizeInspection` · `protectedProcedure` | [`packages/api/src/modules/clean-dorm/clean-dorm.router.ts`](../../../packages/api/src/modules/clean-dorm/clean-dorm.router.ts#L58) |
| `workspace` · `protectedProcedure` | [`packages/api/src/modules/clean-dorm/clean-dorm.router.ts`](../../../packages/api/src/modules/clean-dorm/clean-dorm.router.ts#L63) |
| `periodTargets` · `protectedProcedure` | [`packages/api/src/modules/clean-dorm/clean-dorm.router.ts`](../../../packages/api/src/modules/clean-dorm/clean-dorm.router.ts#L66) |
| `management` · `protectedProcedure` | [`packages/api/src/modules/clean-dorm/clean-dorm.router.ts`](../../../packages/api/src/modules/clean-dorm/clean-dorm.router.ts#L76) |
| `createPeriod` · `protectedProcedure` | [`packages/api/src/modules/clean-dorm/clean-dorm.router.ts`](../../../packages/api/src/modules/clean-dorm/clean-dorm.router.ts#L79) |
| `updatePeriod` · `protectedProcedure` | [`packages/api/src/modules/clean-dorm/clean-dorm.router.ts`](../../../packages/api/src/modules/clean-dorm/clean-dorm.router.ts#L84) |
| `initDefaultRooms` · `protectedProcedure` | [`packages/api/src/modules/clean-dorm/clean-dorm.router.ts`](../../../packages/api/src/modules/clean-dorm/clean-dorm.router.ts#L89) |
| `createRoom` · `protectedProcedure` | [`packages/api/src/modules/clean-dorm/clean-dorm.router.ts`](../../../packages/api/src/modules/clean-dorm/clean-dorm.router.ts#L92) |
| `updateRoom` · `protectedProcedure` | [`packages/api/src/modules/clean-dorm/clean-dorm.router.ts`](../../../packages/api/src/modules/clean-dorm/clean-dorm.router.ts#L97) |
| `list` · `protectedProcedure` | [`packages/api/src/modules/cms/cms.router.ts`](../../../packages/api/src/modules/cms/cms.router.ts#L64) |
| `detail` · `protectedProcedure` | [`packages/api/src/modules/cms/cms.router.ts`](../../../packages/api/src/modules/cms/cms.router.ts#L67) |
| `create` · `protectedProcedure` | [`packages/api/src/modules/cms/cms.router.ts`](../../../packages/api/src/modules/cms/cms.router.ts#L72) |
| `update` · `protectedProcedure` | [`packages/api/src/modules/cms/cms.router.ts`](../../../packages/api/src/modules/cms/cms.router.ts#L77) |
| `publish` · `protectedProcedure` | [`packages/api/src/modules/cms/cms.router.ts`](../../../packages/api/src/modules/cms/cms.router.ts#L82) |
| `unpublish` · `protectedProcedure` | [`packages/api/src/modules/cms/cms.router.ts`](../../../packages/api/src/modules/cms/cms.router.ts#L87) |
| `createUploadIntent` · `protectedProcedure` | [`packages/api/src/modules/cms/cms.router.ts`](../../../packages/api/src/modules/cms/cms.router.ts#L92) |
| `completeUpload` · `protectedProcedure` | [`packages/api/src/modules/cms/cms.router.ts`](../../../packages/api/src/modules/cms/cms.router.ts#L97) |
| `retryMediaSync` · `protectedProcedure` | [`packages/api/src/modules/cms/cms.router.ts`](../../../packages/api/src/modules/cms/cms.router.ts#L102) |
| `buildings` · `protectedProcedure` | [`packages/api/src/modules/cms/cms.router.ts`](../../../packages/api/src/modules/cms/cms.router.ts#L105) |
| `upsertBuildingMetadata` · `protectedProcedure` | [`packages/api/src/modules/cms/cms.router.ts`](../../../packages/api/src/modules/cms/cms.router.ts#L108) |
| `seniorResidentsPreview` · `protectedProcedure` | [`packages/api/src/modules/cms/cms.router.ts`](../../../packages/api/src/modules/cms/cms.router.ts#L113) |
| `listMedia` · `protectedProcedure` | [`packages/api/src/modules/cms/cms.router.ts`](../../../packages/api/src/modules/cms/cms.router.ts#L116) |
| `photoTourDetail` · `protectedProcedure` | [`packages/api/src/modules/cms/cms.router.ts`](../../../packages/api/src/modules/cms/cms.router.ts#L121) |
| `savePhotoTour` · `protectedProcedure` | [`packages/api/src/modules/cms/cms.router.ts`](../../../packages/api/src/modules/cms/cms.router.ts#L124) |
| `publishPhotoTour` · `protectedProcedure` | [`packages/api/src/modules/cms/cms.router.ts`](../../../packages/api/src/modules/cms/cms.router.ts#L129) |
| `unpublishPhotoTour` · `protectedProcedure` | [`packages/api/src/modules/cms/cms.router.ts`](../../../packages/api/src/modules/cms/cms.router.ts#L134) |
| `pages` · `protectedProcedure` | [`packages/api/src/modules/cms/cms.router.ts`](../../../packages/api/src/modules/cms/cms.router.ts#L139) |
| `savePageSection` · `protectedProcedure` | [`packages/api/src/modules/cms/cms.router.ts`](../../../packages/api/src/modules/cms/cms.router.ts#L142) |
| `publishPageSection` · `protectedProcedure` | [`packages/api/src/modules/cms/cms.router.ts`](../../../packages/api/src/modules/cms/cms.router.ts#L147) |
| `unpublishPageSection` · `protectedProcedure` | [`packages/api/src/modules/cms/cms.router.ts`](../../../packages/api/src/modules/cms/cms.router.ts#L152) |
| `activities` · `protectedProcedure` | [`packages/api/src/modules/cms/cms.router.ts`](../../../packages/api/src/modules/cms/cms.router.ts#L157) |
| `activityDetail` · `protectedProcedure` | [`packages/api/src/modules/cms/cms.router.ts`](../../../packages/api/src/modules/cms/cms.router.ts#L160) |
| `createActivity` · `protectedProcedure` | [`packages/api/src/modules/cms/cms.router.ts`](../../../packages/api/src/modules/cms/cms.router.ts#L165) |
| `updateActivity` · `protectedProcedure` | [`packages/api/src/modules/cms/cms.router.ts`](../../../packages/api/src/modules/cms/cms.router.ts#L170) |
| `publishActivity` · `protectedProcedure` | [`packages/api/src/modules/cms/cms.router.ts`](../../../packages/api/src/modules/cms/cms.router.ts#L175) |
| `unpublishActivity` · `protectedProcedure` | [`packages/api/src/modules/cms/cms.router.ts`](../../../packages/api/src/modules/cms/cms.router.ts#L180) |
| `createVideoUploadIntent` · `protectedProcedure` | [`packages/api/src/modules/cms/cms.router.ts`](../../../packages/api/src/modules/cms/cms.router.ts#L185) |
| `completeVideoUpload` · `protectedProcedure` | [`packages/api/src/modules/cms/cms.router.ts`](../../../packages/api/src/modules/cms/cms.router.ts#L190) |
| `ownMemberships` · `protectedProcedure` | [`packages/api/src/modules/committee/committee.router.ts`](../../../packages/api/src/modules/committee/committee.router.ts#L36) |
| `list` · `protectedProcedure` | [`packages/api/src/modules/committee/committee.router.ts`](../../../packages/api/src/modules/committee/committee.router.ts#L39) |
| `detail` · `protectedProcedure` | [`packages/api/src/modules/committee/committee.router.ts`](../../../packages/api/src/modules/committee/committee.router.ts#L42) |
| `candidates` · `protectedProcedure` | [`packages/api/src/modules/committee/committee.router.ts`](../../../packages/api/src/modules/committee/committee.router.ts#L47) |
| `create` · `protectedProcedure` | [`packages/api/src/modules/committee/committee.router.ts`](../../../packages/api/src/modules/committee/committee.router.ts#L57) |
| `update` · `protectedProcedure` | [`packages/api/src/modules/committee/committee.router.ts`](../../../packages/api/src/modules/committee/committee.router.ts#L60) |
| `delete` · `protectedProcedure` | [`packages/api/src/modules/committee/committee.router.ts`](../../../packages/api/src/modules/committee/committee.router.ts#L65) |
| `createDivision` · `protectedProcedure` | [`packages/api/src/modules/committee/committee.router.ts`](../../../packages/api/src/modules/committee/committee.router.ts#L70) |
| `updateDivision` · `protectedProcedure` | [`packages/api/src/modules/committee/committee.router.ts`](../../../packages/api/src/modules/committee/committee.router.ts#L73) |
| `deleteDivision` · `protectedProcedure` | [`packages/api/src/modules/committee/committee.router.ts`](../../../packages/api/src/modules/committee/committee.router.ts#L76) |
| `addMember` · `protectedProcedure` | [`packages/api/src/modules/committee/committee.router.ts`](../../../packages/api/src/modules/committee/committee.router.ts#L79) |
| `addMembers` · `protectedProcedure` | [`packages/api/src/modules/committee/committee.router.ts`](../../../packages/api/src/modules/committee/committee.router.ts#L82) |
| `updateMember` · `protectedProcedure` | [`packages/api/src/modules/committee/committee.router.ts`](../../../packages/api/src/modules/committee/committee.router.ts#L85) |
| `removeMember` · `protectedProcedure` | [`packages/api/src/modules/committee/committee.router.ts`](../../../packages/api/src/modules/committee/committee.router.ts#L90) |
| `listPositionCatalog` · `protectedProcedure` | [`packages/api/src/modules/committee/committee.router.ts`](../../../packages/api/src/modules/committee/committee.router.ts#L93) |
| `upsertPositionCatalog` · `protectedProcedure` | [`packages/api/src/modules/committee/committee.router.ts`](../../../packages/api/src/modules/committee/committee.router.ts#L96) |
| `togglePositionCatalog` · `protectedProcedure` | [`packages/api/src/modules/committee/committee.router.ts`](../../../packages/api/src/modules/committee/committee.router.ts#L101) |
| `composeOptions` · `protectedProcedure` | [`packages/api/src/modules/daily-log/daily-log.router.ts`](../../../packages/api/src/modules/daily-log/daily-log.router.ts#L38) |
| `filterOptions` · `protectedProcedure` | [`packages/api/src/modules/daily-log/daily-log.router.ts`](../../../packages/api/src/modules/daily-log/daily-log.router.ts#L41) |
| `feed` · `protectedProcedure` | [`packages/api/src/modules/daily-log/daily-log.router.ts`](../../../packages/api/src/modules/daily-log/daily-log.router.ts#L44) |
| `detail` · `protectedProcedure` | [`packages/api/src/modules/daily-log/daily-log.router.ts`](../../../packages/api/src/modules/daily-log/daily-log.router.ts#L49) |
| `buildingProfile` · `protectedProcedure` | [`packages/api/src/modules/daily-log/daily-log.router.ts`](../../../packages/api/src/modules/daily-log/daily-log.router.ts#L54) |
| `summary` · `protectedProcedure` | [`packages/api/src/modules/daily-log/daily-log.router.ts`](../../../packages/api/src/modules/daily-log/daily-log.router.ts#L59) |
| `export` · `protectedProcedure` | [`packages/api/src/modules/daily-log/daily-log.router.ts`](../../../packages/api/src/modules/daily-log/daily-log.router.ts#L62) |
| `create` · `protectedProcedure` | [`packages/api/src/modules/daily-log/daily-log.router.ts`](../../../packages/api/src/modules/daily-log/daily-log.router.ts#L65) |
| `update` · `protectedProcedure` | [`packages/api/src/modules/daily-log/daily-log.router.ts`](../../../packages/api/src/modules/daily-log/daily-log.router.ts#L68) |
| `deleteDraft` · `protectedProcedure` | [`packages/api/src/modules/daily-log/daily-log.router.ts`](../../../packages/api/src/modules/daily-log/daily-log.router.ts#L73) |
| `review` · `protectedProcedure` | [`packages/api/src/modules/daily-log/daily-log.router.ts`](../../../packages/api/src/modules/daily-log/daily-log.router.ts#L78) |
| `addNote` · `protectedProcedure` | [`packages/api/src/modules/daily-log/daily-log.router.ts`](../../../packages/api/src/modules/daily-log/daily-log.router.ts#L81) |
| `setCandidate` · `protectedProcedure` | [`packages/api/src/modules/daily-log/daily-log.router.ts`](../../../packages/api/src/modules/daily-log/daily-log.router.ts#L84) |
| `uploadIntent` · `protectedProcedure` | [`packages/api/src/modules/daily-log/daily-log.router.ts`](../../../packages/api/src/modules/daily-log/daily-log.router.ts#L89) |
| `completeUpload` · `protectedProcedure` | [`packages/api/src/modules/daily-log/daily-log.router.ts`](../../../packages/api/src/modules/daily-log/daily-log.router.ts#L94) |
| `overview` · `ditmawaProcedure` | [`packages/api/src/modules/dashboard/dashboard.router.ts`](../../../packages/api/src/modules/dashboard/dashboard.router.ts#L23) |
| `periods` · `ditmawaProcedure` | [`packages/api/src/modules/dashboard/dashboard.router.ts`](../../../packages/api/src/modules/dashboard/dashboard.router.ts#L26) |
| `organization` · `ditmawaProcedure` | [`packages/api/src/modules/dashboard/dashboard.router.ts`](../../../packages/api/src/modules/dashboard/dashboard.router.ts#L27) |
| `activities` · `ditmawaProcedure` | [`packages/api/src/modules/dashboard/dashboard.router.ts`](../../../packages/api/src/modules/dashboard/dashboard.router.ts#L30) |
| `attendance` · `ditmawaProcedure` | [`packages/api/src/modules/dashboard/dashboard.router.ts`](../../../packages/api/src/modules/dashboard/dashboard.router.ts#L33) |
| `points` · `ditmawaProcedure` | [`packages/api/src/modules/dashboard/dashboard.router.ts`](../../../packages/api/src/modules/dashboard/dashboard.router.ts#L36) |
| `performance` · `ditmawaProcedure` | [`packages/api/src/modules/dashboard/dashboard.router.ts`](../../../packages/api/src/modules/dashboard/dashboard.router.ts#L39) |
| `violations` · `ditmawaProcedure` | [`packages/api/src/modules/dashboard/dashboard.router.ts`](../../../packages/api/src/modules/dashboard/dashboard.router.ts#L42) |
| `cleanliness` · `ditmawaProcedure` | [`packages/api/src/modules/dashboard/dashboard.router.ts`](../../../packages/api/src/modules/dashboard/dashboard.router.ts#L45) |
| `dailyMinutes` · `ditmawaProcedure` | [`packages/api/src/modules/dashboard/dashboard.router.ts`](../../../packages/api/src/modules/dashboard/dashboard.router.ts#L48) |
| `socialIssues` · `ditmawaProcedure` | [`packages/api/src/modules/dashboard/dashboard.router.ts`](../../../packages/api/src/modules/dashboard/dashboard.router.ts#L51) |
| `timeline` · `ditmawaProcedure` | [`packages/api/src/modules/dashboard/dashboard.router.ts`](../../../packages/api/src/modules/dashboard/dashboard.router.ts#L54) |
| `externalEvaluation` · `ditmawaProcedure` | [`packages/api/src/modules/dashboard/dashboard.router.ts`](../../../packages/api/src/modules/dashboard/dashboard.router.ts#L55) |
| `permissionCatalog` · `protectedProcedure` | [`packages/api/src/modules/identity/identity.router.ts`](../../../packages/api/src/modules/identity/identity.router.ts#L79) |
| `accountPermissions` · `protectedProcedure` | [`packages/api/src/modules/identity/identity.router.ts`](../../../packages/api/src/modules/identity/identity.router.ts#L82) |
| `setAccountPermission` · `protectedProcedure` | [`packages/api/src/modules/identity/identity.router.ts`](../../../packages/api/src/modules/identity/identity.router.ts#L85) |
| `updateAccount` · `protectedProcedure` | [`packages/api/src/modules/identity/identity.router.ts`](../../../packages/api/src/modules/identity/identity.router.ts#L90) |
| `archiveAccount` · `protectedProcedure` | [`packages/api/src/modules/identity/identity.router.ts`](../../../packages/api/src/modules/identity/identity.router.ts#L93) |
| `listPeriods` · `protectedProcedure` | [`packages/api/src/modules/identity/identity.router.ts`](../../../packages/api/src/modules/identity/identity.router.ts#L98) |
| `createPeriod` · `protectedProcedure` | [`packages/api/src/modules/identity/identity.router.ts`](../../../packages/api/src/modules/identity/identity.router.ts#L101) |
| `extendPeriod` · `protectedProcedure` | [`packages/api/src/modules/identity/identity.router.ts`](../../../packages/api/src/modules/identity/identity.router.ts#L104) |
| `assignPeriod` · `protectedProcedure` | [`packages/api/src/modules/identity/identity.router.ts`](../../../packages/api/src/modules/identity/identity.router.ts#L107) |
| `resetAccountPassword` · `protectedProcedure` | [`packages/api/src/modules/identity/identity.router.ts`](../../../packages/api/src/modules/identity/identity.router.ts#L110) |
| `accountSnapshot` · `protectedProcedure` | [`packages/api/src/modules/identity/identity.router.ts`](../../../packages/api/src/modules/identity/identity.router.ts#L115) |
| `listAccounts` · `protectedProcedure` | [`packages/api/src/modules/identity/identity.router.ts`](../../../packages/api/src/modules/identity/identity.router.ts#L118) |
| `accountReferences` · `protectedProcedure` | [`packages/api/src/modules/identity/identity.router.ts`](../../../packages/api/src/modules/identity/identity.router.ts#L121) |
| `createAccount` · `protectedProcedure` | [`packages/api/src/modules/identity/identity.router.ts`](../../../packages/api/src/modules/identity/identity.router.ts#L124) |
| `createDitmawaAccount` · `protectedProcedure` | [`packages/api/src/modules/identity/identity.router.ts`](../../../packages/api/src/modules/identity/identity.router.ts#L129) |
| `resetDitmawaPassword` · `protectedProcedure` | [`packages/api/src/modules/identity/identity.router.ts`](../../../packages/api/src/modules/identity/identity.router.ts#L134) |
| `identityCard` · `protectedProcedure` | [`packages/api/src/modules/identity/identity.router.ts`](../../../packages/api/src/modules/identity/identity.router.ts#L139) |
| `profile` · `protectedProcedure` | [`packages/api/src/modules/identity/identity.router.ts`](../../../packages/api/src/modules/identity/identity.router.ts#L142) |
| `session` · `publicProcedure` | [`packages/api/src/modules/identity/identity.router.ts`](../../../packages/api/src/modules/identity/identity.router.ts#L217) |
| `list` · `protectedProcedure` | [`packages/api/src/modules/penilaian/forms/forms.router.ts`](../../../packages/api/src/modules/penilaian/forms/forms.router.ts#L40) |
| `get` · `protectedProcedure` | [`packages/api/src/modules/penilaian/forms/forms.router.ts`](../../../packages/api/src/modules/penilaian/forms/forms.router.ts#L43) |
| `create` · `protectedProcedure` | [`packages/api/src/modules/penilaian/forms/forms.router.ts`](../../../packages/api/src/modules/penilaian/forms/forms.router.ts#L46) |
| `update` · `protectedProcedure` | [`packages/api/src/modules/penilaian/forms/forms.router.ts`](../../../packages/api/src/modules/penilaian/forms/forms.router.ts#L49) |
| `saveQuestions` · `protectedProcedure` | [`packages/api/src/modules/penilaian/forms/forms.router.ts`](../../../packages/api/src/modules/penilaian/forms/forms.router.ts#L52) |
| `publish` · `protectedProcedure` | [`packages/api/src/modules/penilaian/forms/forms.router.ts`](../../../packages/api/src/modules/penilaian/forms/forms.router.ts#L57) |
| `close` · `protectedProcedure` | [`packages/api/src/modules/penilaian/forms/forms.router.ts`](../../../packages/api/src/modules/penilaian/forms/forms.router.ts#L60) |
| `remove` · `protectedProcedure` | [`packages/api/src/modules/penilaian/forms/forms.router.ts`](../../../packages/api/src/modules/penilaian/forms/forms.router.ts#L63) |
| `results` · `protectedProcedure` | [`packages/api/src/modules/penilaian/forms/forms.router.ts`](../../../packages/api/src/modules/penilaian/forms/forms.router.ts#L66) |
| `targetResult` · `protectedProcedure` | [`packages/api/src/modules/penilaian/forms/forms.router.ts`](../../../packages/api/src/modules/penilaian/forms/forms.router.ts#L69) |
| `excludeResponse` · `protectedProcedure` | [`packages/api/src/modules/penilaian/forms/forms.router.ts`](../../../packages/api/src/modules/penilaian/forms/forms.router.ts#L74) |
| `restoreResponse` · `protectedProcedure` | [`packages/api/src/modules/penilaian/forms/forms.router.ts`](../../../packages/api/src/modules/penilaian/forms/forms.router.ts#L79) |
| `myOpenForms` · `protectedProcedure` | [`packages/api/src/modules/penilaian/forms/forms.router.ts`](../../../packages/api/src/modules/penilaian/forms/forms.router.ts#L84) |
| `myTask` · `protectedProcedure` | [`packages/api/src/modules/penilaian/forms/forms.router.ts`](../../../packages/api/src/modules/penilaian/forms/forms.router.ts#L87) |
| `submit` · `protectedProcedure` | [`packages/api/src/modules/penilaian/forms/forms.router.ts`](../../../packages/api/src/modules/penilaian/forms/forms.router.ts#L90) |
| `get` · `publicProcedure` | [`packages/api/src/modules/penilaian/forms/forms.router.ts`](../../../packages/api/src/modules/penilaian/forms/forms.router.ts#L97) |
| `targets` · `publicProcedure` | [`packages/api/src/modules/penilaian/forms/forms.router.ts`](../../../packages/api/src/modules/penilaian/forms/forms.router.ts#L101) |
| `submit` · `publicProcedure` | [`packages/api/src/modules/penilaian/forms/forms.router.ts`](../../../packages/api/src/modules/penilaian/forms/forms.router.ts#L107) |
| `myCapabilities` · `protectedProcedure` | [`packages/api/src/modules/penilaian/penilaian.router.ts`](../../../packages/api/src/modules/penilaian/penilaian.router.ts#L107) |
| `srTenureOptions` · `protectedProcedure` | [`packages/api/src/modules/penilaian/penilaian.router.ts`](../../../packages/api/src/modules/penilaian/penilaian.router.ts#L110) |
| `listPeriods` · `protectedProcedure` | [`packages/api/src/modules/penilaian/penilaian.router.ts`](../../../packages/api/src/modules/penilaian/penilaian.router.ts#L113) |
| `createPeriod` · `protectedProcedure` | [`packages/api/src/modules/penilaian/penilaian.router.ts`](../../../packages/api/src/modules/penilaian/penilaian.router.ts#L116) |
| `generateQuarterlyPeriods` · `protectedProcedure` | [`packages/api/src/modules/penilaian/penilaian.router.ts`](../../../packages/api/src/modules/penilaian/penilaian.router.ts#L121) |
| `updatePeriodConfig` · `protectedProcedure` | [`packages/api/src/modules/penilaian/penilaian.router.ts`](../../../packages/api/src/modules/penilaian/penilaian.router.ts#L126) |
| `setActivePeriod` · `protectedProcedure` | [`packages/api/src/modules/penilaian/penilaian.router.ts`](../../../packages/api/src/modules/penilaian/penilaian.router.ts#L131) |
| `candidateEvents` · `protectedProcedure` | [`packages/api/src/modules/penilaian/penilaian.router.ts`](../../../packages/api/src/modules/penilaian/penilaian.router.ts#L136) |
| `configurePeriodEvent` · `protectedProcedure` | [`packages/api/src/modules/penilaian/penilaian.router.ts`](../../../packages/api/src/modules/penilaian/penilaian.router.ts#L141) |
| `myEventTasks` · `protectedProcedure` | [`packages/api/src/modules/penilaian/penilaian.router.ts`](../../../packages/api/src/modules/penilaian/penilaian.router.ts#L146) |
| `eventEvaluationTask` · `protectedProcedure` | [`packages/api/src/modules/penilaian/penilaian.router.ts`](../../../packages/api/src/modules/penilaian/penilaian.router.ts#L151) |
| `submitEventScore` · `protectedProcedure` | [`packages/api/src/modules/penilaian/penilaian.router.ts`](../../../packages/api/src/modules/penilaian/penilaian.router.ts#L156) |
| `myDepartmentTasks` · `protectedProcedure` | [`packages/api/src/modules/penilaian/penilaian.router.ts`](../../../packages/api/src/modules/penilaian/penilaian.router.ts#L161) |
| `submitDepartmentScore` · `protectedProcedure` | [`packages/api/src/modules/penilaian/penilaian.router.ts`](../../../packages/api/src/modules/penilaian/penilaian.router.ts#L166) |
| `manualEvaluatorOptions` · `protectedProcedure` | [`packages/api/src/modules/penilaian/penilaian.router.ts`](../../../packages/api/src/modules/penilaian/penilaian.router.ts#L171) |
| `upsertManualScore` · `protectedProcedure` | [`packages/api/src/modules/penilaian/penilaian.router.ts`](../../../packages/api/src/modules/penilaian/penilaian.router.ts#L176) |
| `listSheetSources` · `protectedProcedure` | [`packages/api/src/modules/penilaian/penilaian.router.ts`](../../../packages/api/src/modules/penilaian/penilaian.router.ts#L181) |
| `upsertSheetSource` · `protectedProcedure` | [`packages/api/src/modules/penilaian/penilaian.router.ts`](../../../packages/api/src/modules/penilaian/penilaian.router.ts#L184) |
| `deleteSheetSource` · `protectedProcedure` | [`packages/api/src/modules/penilaian/penilaian.router.ts`](../../../packages/api/src/modules/penilaian/penilaian.router.ts#L189) |
| `previewSheetSource` · `protectedProcedure` | [`packages/api/src/modules/penilaian/penilaian.router.ts`](../../../packages/api/src/modules/penilaian/penilaian.router.ts#L194) |
| `syncSheetSource` · `protectedProcedure` | [`packages/api/src/modules/penilaian/penilaian.router.ts`](../../../packages/api/src/modules/penilaian/penilaian.router.ts#L199) |
| `listCommentsForModeration` · `protectedProcedure` | [`packages/api/src/modules/penilaian/penilaian.router.ts`](../../../packages/api/src/modules/penilaian/penilaian.router.ts#L202) |
| `moderateComment` · `protectedProcedure` | [`packages/api/src/modules/penilaian/penilaian.router.ts`](../../../packages/api/src/modules/penilaian/penilaian.router.ts#L207) |
| `ownAnonymousComments` · `protectedProcedure` | [`packages/api/src/modules/penilaian/penilaian.router.ts`](../../../packages/api/src/modules/penilaian/penilaian.router.ts#L210) |
| `annualRecap` · `protectedProcedure` | [`packages/api/src/modules/penilaian/penilaian.router.ts`](../../../packages/api/src/modules/penilaian/penilaian.router.ts#L215) |
| `previewGformImport` · `protectedProcedure` | [`packages/api/src/modules/penilaian/penilaian.router.ts`](../../../packages/api/src/modules/penilaian/penilaian.router.ts#L220) |
| `confirmGformImport` · `protectedProcedure` | [`packages/api/src/modules/penilaian/penilaian.router.ts`](../../../packages/api/src/modules/penilaian/penilaian.router.ts#L225) |
| `listGformImports` · `protectedProcedure` | [`packages/api/src/modules/penilaian/penilaian.router.ts`](../../../packages/api/src/modules/penilaian/penilaian.router.ts#L230) |
| `recordAttendanceFallback` · `protectedProcedure` | [`packages/api/src/modules/penilaian/penilaian.router.ts`](../../../packages/api/src/modules/penilaian/penilaian.router.ts#L233) |
| `attendancePointsSummary` · `protectedProcedure` | [`packages/api/src/modules/penilaian/penilaian.router.ts`](../../../packages/api/src/modules/penilaian/penilaian.router.ts#L238) |
| `listPointProposalTargets` · `protectedProcedure` | [`packages/api/src/modules/penilaian/penilaian.router.ts`](../../../packages/api/src/modules/penilaian/penilaian.router.ts#L243) |
| `proposePointTransaction` · `protectedProcedure` | [`packages/api/src/modules/penilaian/penilaian.router.ts`](../../../packages/api/src/modules/penilaian/penilaian.router.ts#L248) |
| `decidePointTransaction` · `protectedProcedure` | [`packages/api/src/modules/penilaian/penilaian.router.ts`](../../../packages/api/src/modules/penilaian/penilaian.router.ts#L253) |
| `listPointTransactions` · `protectedProcedure` | [`packages/api/src/modules/penilaian/penilaian.router.ts`](../../../packages/api/src/modules/penilaian/penilaian.router.ts#L258) |
| `monitoring` · `protectedProcedure` | [`packages/api/src/modules/penilaian/penilaian.router.ts`](../../../packages/api/src/modules/penilaian/penilaian.router.ts#L263) |
| `completenessStatus` · `protectedProcedure` | [`packages/api/src/modules/penilaian/penilaian.router.ts`](../../../packages/api/src/modules/penilaian/penilaian.router.ts#L268) |
| `finalizePeriod` · `protectedProcedure` | [`packages/api/src/modules/penilaian/penilaian.router.ts`](../../../packages/api/src/modules/penilaian/penilaian.router.ts#L273) |
| `openRevision` · `protectedProcedure` | [`packages/api/src/modules/penilaian/penilaian.router.ts`](../../../packages/api/src/modules/penilaian/penilaian.router.ts#L278) |
| `listCorrectableScores` · `protectedProcedure` | [`packages/api/src/modules/penilaian/penilaian.router.ts`](../../../packages/api/src/modules/penilaian/penilaian.router.ts#L283) |
| `correctScore` · `protectedProcedure` | [`packages/api/src/modules/penilaian/penilaian.router.ts`](../../../packages/api/src/modules/penilaian/penilaian.router.ts#L288) |
| `recapList` · `protectedProcedure` | [`packages/api/src/modules/penilaian/penilaian.router.ts`](../../../packages/api/src/modules/penilaian/penilaian.router.ts#L293) |
| `memberDetail` · `protectedProcedure` | [`packages/api/src/modules/penilaian/penilaian.router.ts`](../../../packages/api/src/modules/penilaian/penilaian.router.ts#L298) |
| `ownRecap` · `protectedProcedure` | [`packages/api/src/modules/penilaian/penilaian.router.ts`](../../../packages/api/src/modules/penilaian/penilaian.router.ts#L303) |
| `analytics` · `protectedProcedure` | [`packages/api/src/modules/penilaian/penilaian.router.ts`](../../../packages/api/src/modules/penilaian/penilaian.router.ts#L308) |
| `exportRecapCsv` · `protectedProcedure` | [`packages/api/src/modules/penilaian/penilaian.router.ts`](../../../packages/api/src/modules/penilaian/penilaian.router.ts#L313) |
| `dashboardSummary` · `protectedProcedure` | [`packages/api/src/modules/penilaian/penilaian.router.ts`](../../../packages/api/src/modules/penilaian/penilaian.router.ts#L318) |
| `auditHistory` · `protectedProcedure` | [`packages/api/src/modules/penilaian/penilaian.router.ts`](../../../packages/api/src/modules/penilaian/penilaian.router.ts#L323) |
| `activeBuildings` · `protectedProcedure` | [`packages/api/src/modules/violations/violations.router.ts`](../../../packages/api/src/modules/violations/violations.router.ts#L26) |
| `createUploadIntent` · `protectedProcedure` | [`packages/api/src/modules/violations/violations.router.ts`](../../../packages/api/src/modules/violations/violations.router.ts#L29) |
| `create` · `protectedProcedure` | [`packages/api/src/modules/violations/violations.router.ts`](../../../packages/api/src/modules/violations/violations.router.ts#L34) |
| `list` · `protectedProcedure` | [`packages/api/src/modules/violations/violations.router.ts`](../../../packages/api/src/modules/violations/violations.router.ts#L39) |
| `detail` · `protectedProcedure` | [`packages/api/src/modules/violations/violations.router.ts`](../../../packages/api/src/modules/violations/violations.router.ts#L42) |
| `history` · `protectedProcedure` | [`packages/api/src/modules/violations/violations.router.ts`](../../../packages/api/src/modules/violations/violations.router.ts#L47) |
| `remove` · `protectedProcedure` | [`packages/api/src/modules/violations/violations.router.ts`](../../../packages/api/src/modules/violations/violations.router.ts#L50) |
| `update` · `protectedProcedure` | [`packages/api/src/modules/violations/violations.router.ts`](../../../packages/api/src/modules/violations/violations.router.ts#L53) |
| `statistics` · `protectedProcedure` | [`packages/api/src/modules/violations/violations.router.ts`](../../../packages/api/src/modules/violations/violations.router.ts#L58) |
| `publicIdentityCard` · `publicProcedure` | [`packages/api/src/routers/index.ts`](../../../packages/api/src/routers/index.ts#L25) |
| `healthCheck` · `publicProcedure` | [`packages/api/src/routers/index.ts`](../../../packages/api/src/routers/index.ts#L45) |
| `privateData` · `protectedProcedure` | [`packages/api/src/routers/index.ts`](../../../packages/api/src/routers/index.ts#L48) |
| `getRegistrationReport` · `protectedProcedure` | [`packages/api/src/transport/activity.router.ts`](../../../packages/api/src/transport/activity.router.ts#L53) |
| `exportRegistrationReport` · `protectedProcedure` | [`packages/api/src/transport/activity.router.ts`](../../../packages/api/src/transport/activity.router.ts#L58) |
| `listRegistrationSessions` · `protectedProcedure` | [`packages/api/src/transport/activity.router.ts`](../../../packages/api/src/transport/activity.router.ts#L68) |
| `saveRegistrationSession` · `protectedProcedure` | [`packages/api/src/transport/activity.router.ts`](../../../packages/api/src/transport/activity.router.ts#L78) |
| `myRegistrationHistory` · `protectedProcedure` | [`packages/api/src/transport/activity.router.ts`](../../../packages/api/src/transport/activity.router.ts#L88) |
| `getMyRegistrationDetail` · `protectedProcedure` | [`packages/api/src/transport/activity.router.ts`](../../../packages/api/src/transport/activity.router.ts#L93) |
| `getMyRegistration` · `protectedProcedure` | [`packages/api/src/transport/activity.router.ts`](../../../packages/api/src/transport/activity.router.ts#L98) |
| `getParticipantRegistrationState` · `protectedProcedure` | [`packages/api/src/transport/activity.router.ts`](../../../packages/api/src/transport/activity.router.ts#L103) |
| `register` · `protectedProcedure` | [`packages/api/src/transport/activity.router.ts`](../../../packages/api/src/transport/activity.router.ts#L108) |
| `cancelRegistration` · `protectedProcedure` | [`packages/api/src/transport/activity.router.ts`](../../../packages/api/src/transport/activity.router.ts#L113) |
| `listManagedEvents` · `protectedProcedure` | [`packages/api/src/transport/activity.router.ts`](../../../packages/api/src/transport/activity.router.ts#L123) |
| `create` · `protectedProcedure` | [`packages/api/src/transport/activity.router.ts`](../../../packages/api/src/transport/activity.router.ts#L128) |
| `configure` · `protectedProcedure` | [`packages/api/src/transport/activity.router.ts`](../../../packages/api/src/transport/activity.router.ts#L143) |
| `getConfiguration` · `protectedProcedure` | [`packages/api/src/transport/activity.router.ts`](../../../packages/api/src/transport/activity.router.ts#L153) |
| `ownDashboardSummary` · `protectedProcedure` | [`packages/api/src/transport/attendance.router.ts`](../../../packages/api/src/transport/attendance.router.ts#L55) |
| `pointsPeriods` · `protectedProcedure` | [`packages/api/src/transport/attendance.router.ts`](../../../packages/api/src/transport/attendance.router.ts#L58) |
| `exportPointsCsv` · `protectedProcedure` | [`packages/api/src/transport/attendance.router.ts`](../../../packages/api/src/transport/attendance.router.ts#L61) |
| `pointsRecap` · `protectedProcedure` | [`packages/api/src/transport/attendance.router.ts`](../../../packages/api/src/transport/attendance.router.ts#L64) |
| `setScoringMode` · `protectedProcedure` | [`packages/api/src/transport/attendance.router.ts`](../../../packages/api/src/transport/attendance.router.ts#L67) |
| `eventAuditHistory` · `protectedProcedure` | [`packages/api/src/transport/attendance.router.ts`](../../../packages/api/src/transport/attendance.router.ts#L72) |
| `deletedDraftHistory` · `protectedProcedure` | [`packages/api/src/transport/attendance.router.ts`](../../../packages/api/src/transport/attendance.router.ts#L75) |
| `setVisibility` · `protectedProcedure` | [`packages/api/src/transport/attendance.router.ts`](../../../packages/api/src/transport/attendance.router.ts#L80) |
| `deleteDraft` · `protectedProcedure` | [`packages/api/src/transport/attendance.router.ts`](../../../packages/api/src/transport/attendance.router.ts#L85) |
| `advancedEdit` · `protectedProcedure` | [`packages/api/src/transport/attendance.router.ts`](../../../packages/api/src/transport/attendance.router.ts#L90) |
| `manualInsert` · `protectedProcedure` | [`packages/api/src/transport/attendance.router.ts`](../../../packages/api/src/transport/attendance.router.ts#L95) |
| `manualCorrect` · `protectedProcedure` | [`packages/api/src/transport/attendance.router.ts`](../../../packages/api/src/transport/attendance.router.ts#L98) |
| `auditHistory` · `protectedProcedure` | [`packages/api/src/transport/attendance.router.ts`](../../../packages/api/src/transport/attendance.router.ts#L101) |
| `recap` · `protectedProcedure` | [`packages/api/src/transport/attendance.router.ts`](../../../packages/api/src/transport/attendance.router.ts#L104) |
| `exportCsv` · `protectedProcedure` | [`packages/api/src/transport/attendance.router.ts`](../../../packages/api/src/transport/attendance.router.ts#L107) |
| `ownHistory` · `protectedProcedure` | [`packages/api/src/transport/attendance.router.ts`](../../../packages/api/src/transport/attendance.router.ts#L112) |
| `submitExcuseRequest` · `protectedProcedure` | [`packages/api/src/transport/attendance.router.ts`](../../../packages/api/src/transport/attendance.router.ts#L115) |
| `excuseUploadIntent` · `protectedProcedure` | [`packages/api/src/transport/attendance.router.ts`](../../../packages/api/src/transport/attendance.router.ts#L120) |
| `completeExcuseUpload` · `protectedProcedure` | [`packages/api/src/transport/attendance.router.ts`](../../../packages/api/src/transport/attendance.router.ts#L125) |
| `excuseDetail` · `protectedProcedure` | [`packages/api/src/transport/attendance.router.ts`](../../../packages/api/src/transport/attendance.router.ts#L130) |
| `listMyExcuseRequests` · `protectedProcedure` | [`packages/api/src/transport/attendance.router.ts`](../../../packages/api/src/transport/attendance.router.ts#L135) |
| `listEventExcuseRequests` · `protectedProcedure` | [`packages/api/src/transport/attendance.router.ts`](../../../packages/api/src/transport/attendance.router.ts#L138) |
| `reviewExcuseRequest` · `protectedProcedure` | [`packages/api/src/transport/attendance.router.ts`](../../../packages/api/src/transport/attendance.router.ts#L143) |
| `checkIn` · `protectedProcedure` | [`packages/api/src/transport/attendance.router.ts`](../../../packages/api/src/transport/attendance.router.ts#L148) |
| `list` · `protectedProcedure` | [`packages/api/src/transport/attendance.router.ts`](../../../packages/api/src/transport/attendance.router.ts#L155) |
| `detail` · `protectedProcedure` | [`packages/api/src/transport/attendance.router.ts`](../../../packages/api/src/transport/attendance.router.ts#L160) |
| `directory` · `protectedProcedure` | [`packages/api/src/transport/attendance.router.ts`](../../../packages/api/src/transport/attendance.router.ts#L165) |
| `create` · `protectedProcedure` | [`packages/api/src/transport/attendance.router.ts`](../../../packages/api/src/transport/attendance.router.ts#L168) |
| `editDraft` · `protectedProcedure` | [`packages/api/src/transport/attendance.router.ts`](../../../packages/api/src/transport/attendance.router.ts#L173) |
| `editMetadata` · `protectedProcedure` | [`packages/api/src/transport/attendance.router.ts`](../../../packages/api/src/transport/attendance.router.ts#L178) |
| `preview` · `protectedProcedure` | [`packages/api/src/transport/attendance.router.ts`](../../../packages/api/src/transport/attendance.router.ts#L186) |
| `publish` · `protectedProcedure` | [`packages/api/src/transport/attendance.router.ts`](../../../packages/api/src/transport/attendance.router.ts#L191) |
| `activate` · `protectedProcedure` | [`packages/api/src/transport/attendance.router.ts`](../../../packages/api/src/transport/attendance.router.ts#L196) |
| `revokeQr` · `protectedProcedure` | [`packages/api/src/transport/attendance.router.ts`](../../../packages/api/src/transport/attendance.router.ts#L201) |
| `reissueQr` · `protectedProcedure` | [`packages/api/src/transport/attendance.router.ts`](../../../packages/api/src/transport/attendance.router.ts#L206) |
| `close` · `protectedProcedure` | [`packages/api/src/transport/attendance.router.ts`](../../../packages/api/src/transport/attendance.router.ts#L211) |
| `qr` · `protectedProcedure` | [`packages/api/src/transport/attendance.router.ts`](../../../packages/api/src/transport/attendance.router.ts#L216) |
| `myCapabilities` · `protectedProcedure` | [`packages/api/src/transport/dt.router.ts`](../../../packages/api/src/transport/dt.router.ts#L44) |
| `references` · `protectedProcedure` | [`packages/api/src/transport/dt.router.ts`](../../../packages/api/src/transport/dt.router.ts#L48) |
| `list` · `protectedProcedure` | [`packages/api/src/transport/dt.router.ts`](../../../packages/api/src/transport/dt.router.ts#L51) |
| `detail` · `protectedProcedure` | [`packages/api/src/transport/dt.router.ts`](../../../packages/api/src/transport/dt.router.ts#L54) |
| `participationRecap` · `protectedProcedure` | [`packages/api/src/transport/dt.router.ts`](../../../packages/api/src/transport/dt.router.ts#L59) |
| `myPortal` · `protectedProcedure` | [`packages/api/src/transport/dt.router.ts`](../../../packages/api/src/transport/dt.router.ts#L64) |
| `registerCandidate` · `protectedProcedure` | [`packages/api/src/transport/dt.router.ts`](../../../packages/api/src/transport/dt.router.ts#L67) |
| `activate` · `protectedProcedure` | [`packages/api/src/transport/dt.router.ts`](../../../packages/api/src/transport/dt.router.ts#L72) |
| `reject` · `protectedProcedure` | [`packages/api/src/transport/dt.router.ts`](../../../packages/api/src/transport/dt.router.ts#L77) |
| `extendPeriod` · `protectedProcedure` | [`packages/api/src/transport/dt.router.ts`](../../../packages/api/src/transport/dt.router.ts#L82) |
| `endMembership` · `protectedProcedure` | [`packages/api/src/transport/dt.router.ts`](../../../packages/api/src/transport/dt.router.ts#L85) |
| `archive` · `protectedProcedure` | [`packages/api/src/transport/dt.router.ts`](../../../packages/api/src/transport/dt.router.ts#L88) |
| `updateAssignment` · `protectedProcedure` | [`packages/api/src/transport/dt.router.ts`](../../../packages/api/src/transport/dt.router.ts#L93) |
| `resetPassword` · `protectedProcedure` | [`packages/api/src/transport/dt.router.ts`](../../../packages/api/src/transport/dt.router.ts#L98) |
| `adminListAccounts` · `protectedProcedure` | [`packages/api/src/transport/dt.router.ts`](../../../packages/api/src/transport/dt.router.ts#L103) |
| `adminCreateAccount` · `protectedProcedure` | [`packages/api/src/transport/dt.router.ts`](../../../packages/api/src/transport/dt.router.ts#L106) |
| `adminUpdateAccount` · `protectedProcedure` | [`packages/api/src/transport/dt.router.ts`](../../../packages/api/src/transport/dt.router.ts#L111) |
| `adminArchiveAccount` · `protectedProcedure` | [`packages/api/src/transport/dt.router.ts`](../../../packages/api/src/transport/dt.router.ts#L116) |
| `adminResetPassword` · `protectedProcedure` | [`packages/api/src/transport/dt.router.ts`](../../../packages/api/src/transport/dt.router.ts#L121) |

## Express public reads

The CMS content router is mounted under both `/api/v1/public/cms` and the legacy `/api/public/cms`. Directory and OpenAPI are versioned only. Aspiration uses `/api/public/aspirasi`. Public readers use their own CORS and cache policies. See [`apps/server/src/app.ts`](../../../apps/server/src/app.ts#L274).

| Handler | Prefix family | Source |
| --- | --- | --- |
| `/taxonomy` | CMS content | [`apps/server/src/public-cms.ts`](../../../apps/server/src/public-cms.ts#L59) |
| `/contents` | CMS content | [`apps/server/src/public-cms.ts`](../../../apps/server/src/public-cms.ts#L62) |
| `/contents/:slug` | CMS content | [`apps/server/src/public-cms.ts`](../../../apps/server/src/public-cms.ts#L82) |
| `/photo-tours/asrama` | CMS content | [`apps/server/src/public-cms.ts`](../../../apps/server/src/public-cms.ts#L99) |
| `/pages/:slug` | CMS content | [`apps/server/src/public-cms.ts`](../../../apps/server/src/public-cms.ts#L121) |
| `/events` | CMS content | [`apps/server/src/public-cms.ts`](../../../apps/server/src/public-cms.ts#L146) |
| `/events/:slug` | CMS content | [`apps/server/src/public-cms.ts`](../../../apps/server/src/public-cms.ts#L163) |
| `/buildings` | CMS v1 | [`apps/server/src/public-directory.ts`](../../../apps/server/src/public-directory.ts#L50) |
| `/senior-residents` | CMS v1 | [`apps/server/src/public-directory.ts`](../../../apps/server/src/public-directory.ts#L62) |
| `/openapi.json` | CMS v1 | [`apps/server/src/public-openapi.ts`](../../../apps/server/src/public-openapi.ts#L82) |
| `/docs` | CMS v1 | [`apps/server/src/public-openapi.ts`](../../../apps/server/src/public-openapi.ts#L86) |
| `/taxonomy` | Aspirasi | [`apps/server/src/public-aspiration.ts`](../../../apps/server/src/public-aspiration.ts#L38) |
| `/items` | Aspirasi | [`apps/server/src/public-aspiration.ts`](../../../apps/server/src/public-aspiration.ts#L41) |

Better Auth and tRPC use their Express mounts. Administrative backup is a guarded operation. Deployment readiness uses a signed web route and a private backend listener. See the [ingress runbook](../../../deploy/traefik/README.md).

## Persistence and module interfaces

The [data ownership map](../../module-data-ownership.md) describes cross-owner DTOs, the sanctioned auth/DT read and application transactions. [Ownership enforcement](../../../packages/config/src/architecture.ts) supplies the current source inventory of named tables and domain boundaries.

| Schema source | Declared PostgreSQL tables |
| --- | --- |
| [`packages/db/src/schema/activity.ts`](../../../packages/db/src/schema/activity.ts#L1) | `activity_registration_configs`, `activity_registrations`, `activity_registration_sessions` |
| [`packages/db/src/schema/aspiration.ts`](../../../packages/db/src/schema/aspiration.ts#L1) | `aspirations`, `aspiration_notes`, `aspiration_audits`, `aspiration_submission_counters` |
| [`packages/db/src/schema/attendance.ts`](../../../packages/db/src/schema/attendance.ts#L1) | `attendance_sessions`, `qr_challenges`, `attendance_records`, `attendance_audit_logs`, `attendance_excuse_requests`, `attendance_excuse_media`, `attendance_excuse_upload_intents` |
| [`packages/db/src/schema/auth.ts`](../../../packages/db/src/schema/auth.ts#L1) | `user`, `session`, `account`, `verification`, `rate_limit` |
| [`packages/db/src/schema/broadcast.ts`](../../../packages/db/src/schema/broadcast.ts#L1) | `broadcasts` |
| [`packages/db/src/schema/clean-dorm.ts`](../../../packages/db/src/schema/clean-dorm.ts#L1) | `clean_dorm_floors`, `clean_dorm_rooms`, `clean_dorm_periods`, `clean_dorm_room_targets`, `clean_dorm_inspections`, `clean_dorm_media`, `clean_dorm_upload_intents` |
| [`packages/db/src/schema/cms.ts`](../../../packages/db/src/schema/cms.ts#L1) | `cms_contents`, `cms_media`, `cms_upload_intents`, `cms_content_media`, `cms_public_renditions`, `cms_audits`, `cms_building_metadata`, `cms_building_metadata_audits`, `cms_photo_tours`, `cms_photo_tour_items`, `cms_photo_tour_audits`, `cms_structured_pages`, `cms_structured_page_audits`, `cms_activity_videos` |
| [`packages/db/src/schema/committee.ts`](../../../packages/db/src/schema/committee.ts#L1) | `committee_position_catalog`, `committees`, `committee_divisions`, `committee_members` |
| [`packages/db/src/schema/daily-log.ts`](../../../packages/db/src/schema/daily-log.ts#L1) | `daily_logs`, `daily_log_media`, `daily_log_upload_intents`, `daily_log_notes`, `daily_log_audits` |
| [`packages/db/src/schema/dt.ts`](../../../packages/db/src/schema/dt.ts#L1) | `dt_memberships`, `dt_assignment_histories`, `dt_audits` |
| [`packages/db/src/schema/events.ts`](../../../packages/db/src/schema/events.ts#L1) | `events`, `event_participants`, `event_audit_logs`, `event_deletion_audits` |
| [`packages/db/src/schema/identity.ts`](../../../packages/db/src/schema/identity.ts#L1) | `user_profiles`, `departments`, `positions`, `buildings`, `sr_profiles`, `sr_periods`, `sr_period_memberships`, `system_privileges`, `user_permission_grants`, `account_audit_logs` |
| [`packages/db/src/schema/penilaian.ts`](../../../packages/db/src/schema/penilaian.ts#L1) | `public_form_rate_limits`, `evaluation_periods`, `evaluation_period_events`, `evaluation_event_scores`, `evaluation_department_scores`, `evaluation_gform_responses`, `evaluation_attendance_fallbacks`, `evaluation_point_transactions`, `evaluation_result_snapshots`, `evaluation_audits`, `evaluation_forms`, `evaluation_form_questions`, `evaluation_form_responses`, `evaluation_sheet_sources` |
| [`packages/db/src/schema/violations.ts`](../../../packages/db/src/schema/violations.ts#L1) | `violations_offenders`, `violations_reports`, `violations_upload_intents`, `violations_audits` |

**85 table declarations and 51 migration SQL files.** Migration ancestry and applied state have separate checks. The source range runs from [`packages/db/src/migrations/20261010093513_phase1_scaffold/migration.sql`](../../../packages/db/src/migrations/20261010093513_phase1_scaffold/migration.sql#L1) to [`packages/db/src/migrations/20261211090000_committee_wakadiv_position/migration.sql`](../../../packages/db/src/migrations/20261211090000_committee_wakadiv_position/migration.sql#L1).

### Server-only module operations

- [`packages/api/src/modules/activity/activity.public.ts`](../../../packages/api/src/modules/activity/activity.public.ts#L1)
- [`packages/api/src/modules/aspiration/aspiration.public.ts`](../../../packages/api/src/modules/aspiration/aspiration.public.ts#L1)
- [`packages/api/src/modules/attendance/attendance.public.ts`](../../../packages/api/src/modules/attendance/attendance.public.ts#L1)
- [`packages/api/src/modules/clean-dorm/clean-dorm.public.ts`](../../../packages/api/src/modules/clean-dorm/clean-dorm.public.ts#L1)
- [`packages/api/src/modules/cms/cms.public.ts`](../../../packages/api/src/modules/cms/cms.public.ts#L1)
- [`packages/api/src/modules/committee/committee.public.ts`](../../../packages/api/src/modules/committee/committee.public.ts#L1)
- [`packages/api/src/modules/daily-log/daily-log.public.ts`](../../../packages/api/src/modules/daily-log/daily-log.public.ts#L1)
- [`packages/api/src/modules/dt/dt.public.ts`](../../../packages/api/src/modules/dt/dt.public.ts#L1)
- [`packages/api/src/modules/events/events.public.ts`](../../../packages/api/src/modules/events/events.public.ts#L1)
- [`packages/api/src/modules/identity/identity-provisioning.public.ts`](../../../packages/api/src/modules/identity/identity-provisioning.public.ts#L1)
- [`packages/api/src/modules/identity/identity.public.ts`](../../../packages/api/src/modules/identity/identity.public.ts#L1)
- [`packages/api/src/modules/penilaian/penilaian.public.ts`](../../../packages/api/src/modules/penilaian/penilaian.public.ts#L1)
- [`packages/api/src/modules/violations/violations.public.ts`](../../../packages/api/src/modules/violations/violations.public.ts#L1)
