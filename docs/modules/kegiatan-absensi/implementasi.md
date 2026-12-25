# Implementasi: Kegiatan dan absensi

Status: selesai dan dipakai layar 3.1.0, kecuali yang disebut di [Keterbatasan](#keterbatasan). Kebutuhannya ada di [PRD](prd.md).

## Cara kerja

- **Dua pemilik.** `events` memiliki kegiatan dan undangan. `attendance` memiliki sesi, QR, catatan hadir, izin, dan poin. Alur yang memakai keduanya ada di `packages/api/src/application/internal-events/`, dan pintunya di `packages/api/src/transport/attendance.router.ts`. Karena itu semua prosedurnya bernama `attendance.*`.
- **Terbit.** `publishEvent` menghitung peserta dari kriteria, lalu menyimpan salinan undangan beserta jabatan saat itu.
- **Hak SR dan DT.** `assertEventScopeOperator` memisahkan kegiatan khusus DT dari kegiatan lain. `qrAccess` pada detail menentukan QR yang boleh dilihat, dan `readManualAccess` menentukan peserta yang boleh dicatat manual.
- **Sesi otomatis.** `packages/api/src/application/internal-events/auto-session.ts` dijalankan server tiap menit: membuka saat mulai, menutup 24 jam setelah selesai.
- **Scan.** `packages/api/src/modules/attendance/check-in/check-in.ts` memeriksa tanda tangan QR, sesi, undangan, waktu, dan jarak. Kode 6 digit diubah dulu menjadi token QR, jadi aturannya sama.
- **Bukti izin.** Berkas dikompres di HP, diunggah ke R2 dengan alamat sementara, lalu isinya diperiksa server.
- **Poin.** Dihitung saat dibaca dari catatan hadir dan izin (`packages/api/src/modules/attendance/points-policy.ts`), sehingga perubahan izin langsung terlihat. Koreksi manual disimpan terpisah dan bisa dikembalikan ke hitungan otomatis.
- **Panel kode.** `session-code-panel.tsx` mengambil kode baru saat jendelanya berganti. Jedanya dihitung `apps/web/src/features/attendance/session-code.ts`: 5 detik bila waktu kode sudah lewat. Bila satu pengambilan gagal, kode terakhir tetap tampil dengan peringatan; panel hanya disembunyikan bila belum ada data atau aksesnya ditolak.

## Keputusan teknis

- Alasan memakai QR yang terikat sesi dan lokasi ada di [ADR 0003](../../decisions/0003-event-qr-attendance.md).
- Kegiatan dan sesi satu banding satu, dijaga trigger database.
- Scan memakai kunci bersama pada kegiatan dan sesi, sehingga banyak orang bisa scan bersamaan tetapi penutupan sesi tetap menunggu.
- Catatan ganda dicegah oleh batasan unik di database, bukan hanya pemeriksaan di kode.
- Peninjau izin ditentukan `readExcuseReviewAccess` dari jabatan peserta di salinan undangan, sama seperti input manual.
- Titik GPS hanya disimpan untuk scan yang berhasil dan tidak dikirim ke layar mana pun.

## Keterbatasan

- Membuka dan menutup sesi sengaja otomatis. API untuk melakukannya manual ada, tetapi tanpa tombol, sehingga kegiatan yang sudah terbit juga belum bisa dibatalkan dari layar.
- Izin 5K darurat dikenali dari kata kunci pada kategori dan alasannya, jadi kata yang tidak biasa bisa tidak dikenali.
- Tombol input manual mengikuti `canManual` tiap peserta dari `attendance.recap`, jadi di kegiatan campuran HCO hanya melihatnya pada SR dan pengelola DT hanya pada DT.
- Tab Izin tampil untuk `excuse.review` atau `qrAccess.dt`, jadi pengelola DT hanya melihatnya di kegiatan yang mengundang DT.
- Lokasi dari browser bisa dipalsukan.
- Kegiatan yang dulu disembunyikan atau diarsipkan tidak bisa dipulihkan lewat aplikasi.

## Mengubah dan menguji

- Aturan poin: ubah `points-policy.ts` bersama tesnya, dan cocokkan dengan [pedoman](../../reference/pedoman-penilaian-hco.md).
- Pesan penolakan scan ada di `apps/web/src/features/attendance/scan-errors.ts`.
- `pnpm run test:attendance`, `pnpm run test:check-in`. Beban scan bersamaan diuji dengan [uji beban](../../../tests/resora-loadtest/README.md).

<!-- OTOMATIS:MULAI -->
## Isi kode

Diisi `pnpm run context`. Jangan disunting tangan.

### Halaman

- `/kegiatan`
- `/kegiatan/[id]`
- `/kegiatan/[id]/izin`
- `/kegiatan/[id]/ubah`
- `/kegiatan/baru`
- `/scan`

### Prosedur tRPC

| Router | Membaca | Mengubah |
| --- | --- | --- |
| `attendance` | `ownDashboardSummary`, `pointsPeriods`, `exportPointsCsv`, `pointsRecap`, `adjustmentHistory`, `auditHistory`, `recap`, `exportCsv`, `ownHistory`, `excuseDetail`, `listMyExcuseRequests`, `listEventExcuseRequests`, `list`, `detail`, `directory`, `preview`, `qr` | `correctPoints`, `setScoringMode`, `deleteDraft`, `manualInsert`, `manualExcuse`, `manualCorrect`, `submitExcuseRequest`, `excuseUploadIntent`, `completeExcuseUpload`, `reviewExcuseRequest`, `checkIn`, `create`, `editDraft`, `editMetadata`, `publish`, `activate`, `revokeQr`, `reissueQr`, `close` |

Belum dipakai layar: `attendance.activate`, `attendance.close`.

### Tabel database

`events`, `event_participants`, `event_audit_logs`, `event_deletion_audits`, `attendance_sessions`, `qr_challenges`, `attendance_records`, `attendance_audit_logs`

### Kode galat

| Kode dari server | Kalimat di layar |
| --- | --- |
| `ATTENDANCE_AFTER_CLOSURE` | pesan umum layarnya |
| `ATTENDANCE_ALREADY_RECORDED` | pesan umum layarnya |
| `ATTENDANCE_TIME_INVALID` | pesan umum layarnya |
| `CATEGORY_5K_REQUIRED` | pesan umum layarnya |
| `CATEGORY_INVALID` | pesan umum layarnya |
| `CATEGORY_TIME_MISMATCH` | pesan umum layarnya |
| `CLOSED_EFFECTIVE_TIME_REQUIRED` | pesan umum layarnya |
| `COMMITTEE_BONUS_SELF_EDIT_DENIED` | Kamu tidak bisa mengubah bonus jabatanmu sendiri. Minta HCO lain. |
| `DRAFT_DELETE_NOT_ALLOWED` | pesan umum layarnya |
| `EVENT_NOT_FOUND` | pesan umum layarnya |
| `EVENT_ORGANIZATION_CHANGED` | pesan umum layarnya |
| `EXCUSE_5K_CATEGORY_REQUIRED` | pesan umum layarnya |
| `EXCUSE_ACCESS_REQUIRED` | pesan umum layarnya |
| `EXCUSE_ALREADY_APPROVED` | pesan umum layarnya |
| `EXCUSE_MEDIA_DUPLICATE` | pesan umum layarnya |
| `EXCUSE_MEDIA_INVALID` | pesan umum layarnya |
| `EXCUSE_REQUEST_NOT_FOUND` | pesan umum layarnya |
| `EXCUSE_UPLOAD_EXPIRED` | pesan umum layarnya |
| `EXCUSE_UPLOAD_NOT_FOUND` | pesan umum layarnya |
| `HIDDEN_EVENT_ACTIVATION_FORBIDDEN` | pesan umum layarnya |
| `INVALID_CODE` | pesan umum layarnya |
| `LATE_TIME_REQUIRED` | pesan umum layarnya |
| `MANUAL_ACCESS_REQUIRED` | Akun ini tidak berhak mencatat kehadiran manual. Minta hak koreksi kehadiran kepada Kadep HCO. |
| `MANUAL_LIFECYCLE_INVALID` | pesan umum layarnya |
| `MANUAL_TARGET_INACTIVE_OR_INELIGIBLE` | pesan umum layarnya |
| `NOT_INVITED` | pesan umum layarnya |
| `PARTICIPANT_TYPE_NOT_APPLICABLE` | pesan umum layarnya |
| `PAST_EVENT_EMERGENCY_EXCUSE_ONLY` | pesan umum layarnya |
| `PERIOD_NOT_FOUND` | Periode tidak ditemukan. |
| `POINTS_ABOVE_MAXIMUM` | pesan umum layarnya |
| `POINTS_CELL_NOT_SCORED` | pesan umum layarnya |
| `POINTS_EVENT_SELECTION_INVALID` | pesan umum layarnya |
| `POINTS_NOT_CORRECTED` | pesan umum layarnya |
| `RAPAT_DIVISI_NOT_SCORED` | pesan umum layarnya |
| `RECAP_UNAVAILABLE` | pesan umum layarnya |
| `SCORING_MODE_INPUT_INVALID` | pesan umum layarnya |
| `SCORING_MODE_REQUIRES_PUBLISHED_EVENT` | pesan umum layarnya |
| `SELF_ATTENDANCE_EDIT_NOT_ALLOWED` | Kamu tidak bisa mencatat kehadiranmu sendiri. |
| `SELF_EXCUSE_REVIEW_NOT_ALLOWED` | pesan umum layarnya |
| `USE_MANUAL_EXCUSE` | pesan umum layarnya |

### Berkas dan isinya

**`apps/web/src/features/attendance`**

| Berkas | Yang diekspor |
| --- | --- |
| `evidence-upload.ts` | `EVIDENCE_MAX_COUNT`, `EVIDENCE_ACCEPT`, `prepareEvidence` |
| `evidence-uploader.tsx` | `useEvidenceUploads`, `EvidenceUploader` |
| `manual-category.tsx` | `MANUAL_CATEGORY_OPTIONS`, `CATEGORY_5K_OPTIONS`, `needsTime`, `isAbsence`, `ManualCategoryPicker`, `manualErrorMessage` |
| `points-sheet.tsx` | `PointsSheet` |
| `public.ts` | meneruskan ekspor atau tipe saja |
| `scan-errors.ts` | `describeScanError`, `formatTimingLabel`, `formatExcuseKindLabel` |
| `scoring-card.tsx` | `ScoringCard` |
| `session-code-panel.tsx` | `SessionCodePanel` |
| `session-code.ts` | `codeRefetchMs` |

**`apps/web/src/features/events`**

| Berkas | Yang diekspor |
| --- | --- |
| `event-form.ts` | `DORM_HALL`, `DEFAULT_RADIUS_M`, `DEFAULT_GRACE_MIN`, `DEFAULT_QR_TTL_MIN`, `STEP_IDS`, `STEP_LABELS`, `EVENT_CATEGORY_LABELS`, `STEP_OF_FIELD`, dan 16 lagi |
| `event-isi.tsx` | `IsiKegiatan` |
| `event-wizard.tsx` | `EventWizard` |
| `halaman-izin.tsx` | `HalamanIzin` |
| `halaman-kegiatan-baru.tsx` | `HalamanKegiatanBaru` |
| `halaman-kegiatan.tsx` | `HalamanKegiatan` |
| `halaman-ubah-kegiatan.tsx` | `HalamanUbahKegiatan` |
| `location-map.tsx` | `LocationMap` |
| `metadata-form.tsx` | `MetadataForm` |
| `public.ts` | meneruskan ekspor atau tipe saja |
| `roster-picker.tsx` | `RosterPicker` |

**`apps/web/src/features/scan`**

| Berkas | Yang diekspor |
| --- | --- |
| `halaman-scan.tsx` | `HalamanScan` |
| `public.ts` | meneruskan ekspor atau tipe saja |

**`packages/api/src/application/internal-events`**

| Berkas | Yang diekspor |
| --- | --- |
| `administration.ts` | `deleteEventDraft` |
| `auto-session.ts` | `AUTO_CLOSE_AFTER_MS`, `reconcileEventSessions` |
| `context.ts` | `lockedRosterEvent`, `operator`, `assertEventScopeOperator`, `lockedEvent`, `requireState`, `draftDeletionBlocker`, `readEventContext`, `deletionReferences` |
| `index.ts` | meneruskan ekspor atau tipe saja |
| `lifecycle.ts` | `createEvent`, `assertMainEventCategoryEditor`, `insertInternalEventDraft`, `editDraft`, `editMetadata`, `previewRoster`, `publishEvent`, `closeEvent` |
| `queries.ts` | `listEvents`, `readEventDetail`, `getRosterDirectory`, `getEvent` |
| `scoring.ts` | `setScoringMode` |
| `sessions.ts` | `activateSession`, `changeQr`, `getQr` |

**`packages/api/src/application/internal-events/tests/fixtures`**

| Berkas | Yang diekspor |
| --- | --- |
| `event-workflow.ts` | `fixture` |

**`packages/api/src/contracts`**

| Berkas | Yang diekspor |
| --- | --- |
| `attendance.ts` | `eventDraftSchema` |

**`packages/api/src/modules/attendance`**

| Berkas | Yang diekspor |
| --- | --- |
| `attendance-adjustments.ts` | `assertNotSelf`, `readManualAccess`, `readExcuseReviewAccess`, `excuseState`, `recordExcuseAdjustment`, `readPointCorrections` |
| `attendance-excuse.service.ts` | `submitExcuseRequest`, `listMyExcuseRequests`, `listEventExcuseRequests`, `reviewExcuseRequest`, `createExcuseUploadIntent`, `completeExcuseUpload`, `excuseDetail`, `readEventExcuseSummaries`, dan 1 lagi |
| `attendance-oversight.ts` | `readAttendanceAggregate`, `countAttendanceByEvent`, `readLatestExcuseDecision`, `readSettledAttendance` |
| `attendance.contracts.ts` | `excuseImageTypes`, `excuseVideoTypes`, `excuseMediaTypes`, `excuseMaxMediaBytes`, `excuseMaxMediaCount`, `excuseMaxVideoSeconds`, `nonCommitteeLabel`, `eventAssignment`, dan 1 lagi |
| `attendance.inputs.ts` | `sessionConfigSchema`, `checkInSchema`, `pointsRecapSchema`, `exportCsvSchema`, `MANUAL_CATEGORIES`, `manualInsertSchema`, `manualCorrectSchema`, `correctPointsSchema`, dan 10 lagi |
| `attendance.public.ts` | meneruskan ekspor atau tipe saja |
| `manual-attendance.ts` | `manualInsert`, `manualCorrect`, `manualExcuse` |
| `points-correction.ts` | `correctPoints`, `adjustmentHistory` |
| `points-csv.ts` | `pointsCsv` |
| `points-policy.ts` | `isAttendanceScoredActivity`, `DEFAULT_SIDAK_MAXIMUM`, `eventMaximumPoints`, `attendancePoints` |
| `points-recap.ts` | `aggregateAttendancePoints`, `readPeriodAttendancePoints`, `pointsRecap`, `pointsPeriods`, `exportPointsCsv`, `ownAttendanceDashboardSummary` |
| `points.contracts.ts` | `pointsSummaryLabels`, `pointsStatusLabels`, `pointsSummaryValues`, `pointsEventHeading`, `pointsCellValue` |
| `reporting-policy.ts` | `presence`, `excusedPresence`, `lateMinutes`, `manualEffectiveTime`, `auditState`, `reportAttendance`, `attendanceCsv` |
| `reporting.ts` | `recap`, `exportCsv`, `ownHistory`, `auditHistory`, `readAttendanceRecordsForUsers` |
| `session.types.ts` | meneruskan ekspor atau tipe saja |

**`packages/api/src/modules/attendance/check-in`**

| Berkas | Yang diekspor |
| --- | --- |
| `check-in-policy.ts` | `MAX_GPS_ACCURACY_M`, `validLocation`, `haversineMeters`, `locationFailure`, `classifyTiming` |
| `check-in.ts` | `checkIn` |
| `location-diagnostics.ts` | `AttendanceLocationError`, `attendanceLocationDiagnostic` |
| `qr.ts` | `extractSessionIdFromToken`, `signChallenge`, `parseChallengeWithChannel`, `parseChallenge`, `verifySessionChallenge`, `CODE_WINDOW_MS`, `codeWindow`, `codeWindowEndsAt`, dan 2 lagi |

**`packages/api/src/modules/attendance/sessions`**

| Berkas | Yang diekspor |
| --- | --- |
| `session-commands.ts` | `deleteUnusedSession`, `createInternalSession`, `configureInternalSession`, `activateInternalSession`, `issueSessionChallenge`, `revokeSessionChallenge`, `retireSessionChallenge`, `invalidateSessionChallenges`, dan 1 lagi |
| `session-queries.ts` | `lockInternalSession`, `sessionHasDeletionReferences`, `readInternalSession`, `currentChallenge`, `filterOpenSessionEventIds` |

**`packages/api/src/modules/attendance/tests/fixtures`**

| Berkas | Yang diekspor |
| --- | --- |
| `reporting.ts` | `fixture` |

**`packages/api/src/modules/events`**

| Berkas | Yang diekspor |
| --- | --- |
| `event-commands.ts` | `changeAttendanceScoringMode`, `setEventEvaluationCategory`, `assignCommitteeMainEvent`, `appendEventAudit`, `deleteUnusedDraft`, `recordDraftDeletion`, `createInternalDraft`, `replaceDraftDetails`, dan 3 lagi |
| `event-oversight.ts` | `readEventOversight` |
| `event-queries.ts` | `closedEventsForScoring`, `eventFactFields`, `countEventsByCommittee`, `listCommitteeEvents`, `finishedCommitteeEvents`, `eventOrganizationHint`, `lockEventForManagement`, `eventHasDeletionReferences`, dan 12 lagi |
| `event.inputs.ts` | `rosterSchema`, `reasonSchema`, `eventIdSchema`, `evaluationCategorySchema`, `eventDetailsShape`, `EVENT_ORGANIZATION_RULE_MESSAGE`, `eventOrganizationRule`, `EVENT_SCHEDULE_RULE_MESSAGE`, dan 8 lagi |
| `event.policy.ts` | `isCancelledEvent`, `isDtScopedCriteria` |
| `event.types.ts` | meneruskan ekspor atau tipe saja |
| `events.public.ts` | meneruskan ekspor atau tipe saja |
| `invitation-operations.ts` | `addInvitationSnapshots`, `invitationForUser`, `invitationSnapshots`, `invitationSnapshotsForEvents`, `reportInvitationSnapshots`, `scoringInvitationSnapshots`, `ownInvitedEventHistory` |
| `roster.ts` | `dtCandidateToRosterCandidate`, `resolveCommitteeRoster`, `resolveRoster` |

**`packages/api/src/transport`**

| Berkas | Yang diekspor |
| --- | --- |
| `attendance.router.ts` | `attendanceRouter` |

### Tes

- `apps/web/src/features/attendance/session-code.test.ts`
- `packages/api/src/application/internal-events/tests/dt-events.test.ts`
- `packages/api/src/application/internal-events/tests/event-editing.test.ts`
- `packages/api/src/application/internal-events/tests/integration/attendance.integration.test.ts`
- `packages/api/src/application/internal-events/tests/integration/event-admin.integration.test.ts`
- `packages/api/src/application/internal-events/tests/scoring.test.ts`
- `packages/api/src/modules/attendance/attendance-excuse.test.ts`
- `packages/api/src/modules/attendance/attendance.test.ts`
- `packages/api/src/modules/attendance/check-in/check-in.test.ts`
- `packages/api/src/modules/attendance/check-in/location-diagnostics.test.ts`
- `packages/api/src/modules/attendance/check-in/manual-category.test.ts`
- `packages/api/src/modules/attendance/check-in/session-code.test.ts`
- `packages/api/src/modules/attendance/check-in/tests/integration/check-in.integration.test.ts`
- `packages/api/src/modules/attendance/session-commands.test.ts`
- `packages/api/src/modules/attendance/tests/dt-attendance.test.ts`
- `packages/api/src/modules/attendance/tests/dt-excuse.test.ts`
- `packages/api/src/modules/attendance/tests/integration/points.integration.test.ts`
- `packages/api/src/modules/attendance/tests/points.test.ts`
- `packages/api/src/modules/attendance/tests/reporting.test.ts`
- `packages/api/src/modules/events/event-commands.test.ts`
<!-- OTOMATIS:SELESAI -->
