# Implementasi: Penilaian

Status: selesai dan dipakai layar 3.0.0. Kebutuhannya ada di [PRD](prd.md).

## Cara kerja

| Bagian | Tempat di `packages/api/src/modules/penilaian` |
| --- | --- |
| Rumus murni, tanpa database | `penilaian-calculator.ts` |
| Siapa boleh apa dan siapa menilai siapa | `penilaian-policy.ts` |
| Periode triwulan dan pengaturannya | `penilaian-periods.service.ts` |
| Pengisian nilai kegiatan, departemen, dan manual | `penilaian-scoring.service.ts` |
| Kunci, revisi, koreksi, pemantauan | `penilaian-recap.service.ts` |
| Rekap, rincian, analitik, CSV | `penilaian-analytics.service.ts` |
| Pengingat dan kunci otomatis | `penilaian-schedule.ts` dan `penilaian-schedule.service.ts` |
| Formulir penghuni | folder `forms` |

- Periode berjalan dihitung langsung dari data terbaru. Saat dikunci, hasilnya disimpan sebagai salinan berversi, dan pembacaan berikutnya memakai salinan itu.
- `packages/api/src/application/evaluation-schedule.ts` dijalankan server tiap menit untuk mengingatkan, mengunci, dan mengaktifkan triwulan berikutnya.
- Formulir publik memakai router `penilaianPublicForm`, terpisah dari yang butuh masuk.
- Di web, `penilaian-hub` adalah halamannya. `penilaian`, `penilaian-forms`, dan `penilaian-kelola` mengisi bagian-bagiannya.

## Keputusan teknis

- Contoh angka di pedoman dijadikan tes di `packages/api/src/modules/penilaian/penilaian-pedoman.test.ts`. Kalau tes ini gagal, rumusnya yang salah, bukan tesnya.
- Penguncian mengunci baris periode lebih dulu dan memeriksa ulang statusnya, sehingga dua server tidak menghasilkan dua salinan.
- Nilai yang diisikan HCO tetap tercatat atas nama penilai aslinya, dengan HCO sebagai pengisi.
- Setelah server lama mati, hanya pengingat terbaru yang dikirim, bukan semuanya sekaligus.
- Pertanyaan formulir terkunci setelah ada respons, supaya jawaban lama tetap bermakna.
- Pembulatan hanya di tampilan dan CSV, tidak di hitungan.

## Keterbatasan

- Membuat periode sendiri (`penilaian.createPeriod`) dan membaca riwayat (`penilaian.auditHistory`) ada di API, tetapi belum punya layar. Periode terbentuk otomatis dari periode menjabat.
- Kunci otomatis tetap berjalan walau datanya belum lengkap. Anggota yang datanya kurang tidak punya total resmi dan diperbaiki lewat revisi.
- Kegiatan tanpa kata kunci kategori di judulnya perlu dikelompokkan HCO.
- Tabel transaksi poin dan cadangan kehadiran dari aturan lama masih ada demi riwayat.

## Mengubah dan menguji

- Perubahan aturan butuh keputusan HCO dan pembaruan [pedoman](../../reference/pedoman-penilaian-hco.md), lalu tesnya, lalu rumusnya.
- Jalankan tesnya langsung:

  ```bash
  bun --no-env-file test packages/api/src/modules/penilaian
  ```

<!-- OTOMATIS:MULAI -->
## Isi kode

Diisi `pnpm run context`. Jangan disunting tangan.

### Halaman

- `/f/[token]`
- `/penilaian`
- `/penilaian/formulir`
- `/penilaian/kelola`
- `/penilaian/poin`

### Prosedur tRPC

| Router | Membaca | Mengubah |
| --- | --- | --- |
| `penilaian` | `forms.list`, `forms.get`, `forms.results`, `forms.targetResult`, `forms.myOpenForms`, `forms.myTask`, `myCapabilities`, `listPeriods`, `candidateEvents`, `myEventTasks`, `eventEvaluationTask`, `myDepartmentTasks`, `missingScores`, `listCommentsForModeration`, `ownAnonymousComments`, `monitoring`, `completenessStatus`, `listCorrectableScores`, `recapList`, `memberDetail`, `ownRecap`, `exportRecapCsv`, `auditHistory` | `forms.create`, `forms.update`, `forms.saveQuestions`, `forms.publish`, `forms.close`, `forms.remove`, `forms.excludeResponse`, `forms.restoreResponse`, `forms.submit`, `createPeriod`, `updatePeriodConfig`, `setActivePeriod`, `configurePeriodEvent`, `submitEventScore`, `submitDepartmentScore`, `upsertManualScore`, `moderateComment`, `finalizePeriod`, `openRevision`, `correctScore` |
| `penilaianPublicForm` | `get`, `targets` | `submit` |

Belum dipakai layar: `penilaian.createPeriod`, `penilaian.auditHistory`.

### Tabel database

`evaluation_periods`, `evaluation_period_events`, `evaluation_event_scores`, `evaluation_department_scores`, `evaluation_gform_responses`, `evaluation_attendance_fallbacks`, `evaluation_point_transactions`, `evaluation_result_snapshots`, `evaluation_audits`, `evaluation_forms`, `evaluation_form_questions`, `evaluation_form_responses`, `public_form_rate_limits`

### Kode galat

| Kode dari server | Kalimat di layar |
| --- | --- |
| `COMMENT_RECORD_NOT_FOUND` | Komentar tidak ditemukan. Muat ulang halaman, ya. |
| `COMMITTEE_BONUS_SELF_EDIT_DENIED` | Kamu tidak bisa mengubah bonus jabatanmu sendiri. Minta HCO lain. |
| `DEPARTMENT_EVALUATION_NOT_AUTHORIZED` | pesan umum layarnya |
| `DEPARTMENT_SCORE_SAVE_FAILED` | pesan umum layarnya |
| `EVALUATION_ACCESS_DENIED` | Akun ini tidak memiliki akses ke modul penilaian SR. |
| `EVALUATION_ANALYTICS_ACCESS_DENIED` | pesan umum layarnya |
| `EVALUATION_AUDIT_ACCESS_DENIED` | pesan umum layarnya |
| `EVALUATION_DATE_RANGE_INVALID` | Tanggal selesai harus setelah tanggal mulai. |
| `EVALUATION_DUPLICATE_SUBMISSION` | Nilai untuk rekan ini sudah pernah dikirim dan tidak bisa dikirim ulang. |
| `EVALUATION_FINALIZED_OPEN_REVISION_REQUIRED` | Periode sudah dikunci. Buka revisi dulu sebelum mengoreksi skor. |
| `EVALUATION_INCOMPLETE_CANNOT_FINALIZE` | Masih ada nilai yang belum lengkap. Periode yang sudah berakhir bisa tetap dikunci lewat pilihan “Kunci walau belum lengkap”. |
| `EVALUATION_MANUAL_MANAGE_REQUIRED` | Master jabatan hanya bisa diubah pemegang hak konfigurasi penilaian. |
| `EVALUATION_MEMBER_NOT_FOUND` | pesan umum layarnya |
| `EVALUATION_PERIOD_ALREADY_FINAL` | Periode penilaian ini sudah dikunci. |
| `EVALUATION_PERIOD_CREATE_FAILED` | pesan umum layarnya |
| `EVALUATION_PERIOD_EVENT_NOT_FOUND` | pesan umum layarnya |
| `EVALUATION_PERIOD_EVENT_SAVE_FAILED` | pesan umum layarnya |
| `EVALUATION_PERIOD_FINALIZED` | Periode penilaiannya sudah terkunci. Buka revisi dulu untuk mengubahnya. |
| `EVALUATION_PERIOD_IN_REVISION` | Periode penilaian sedang dalam tahap revisi. Hubungi HCO bila ada koreksi. |
| `EVALUATION_PERIOD_NAME_EXISTS` | pesan umum layarnya |
| `EVALUATION_PERIOD_NOT_FINAL` | Revisi hanya bisa dibuka pada periode yang sudah dikunci. |
| `EVALUATION_PERIOD_NOT_FOUND` | Periode penilaian tidak ditemukan. |
| `EVALUATION_PERIOD_UPDATE_EMPTY` | Tidak ada perubahan konfigurasi yang dikirim. |
| `EVALUATION_PREFINAL_ACCESS_DENIED` | Akun ini tidak memiliki akses ke data pra-final semua SR. |
| `EVALUATION_REMINDER_AFTER_LOCK` | Hari pengingat tidak boleh setelah hari kunci. |
| `EVALUATION_SCHEDULE_RANGE_INVALID` | Rentang tanggal jadwal instrumen tidak valid. |
| `EVALUATION_SCORE_NOT_FOUND` | Data skor yang dipilih tidak ditemukan. |
| `EVALUATION_TARGET_ACCESS_DENIED` | Kamu tidak berhak melihat detail penilaian SR tersebut. |
| `EVALUATION_TEXT_INVALID` | pesan umum layarnya |
| `EVALUATOR_NOT_IN_EVENT_ROSTER` | pesan umum layarnya |
| `EVENT_CANCELLED` | Kegiatan ini dibatalkan sehingga tidak dinilai. |
| `EVENT_EVALUATION_CLOSED` | Batas waktu pengisian penilaian kegiatan ini sudah berakhir. |
| `EVENT_IN_OTHER_PERIOD` | pesan umum layarnya |
| `EVENT_NOT_FINISHED` | Kegiatan belum selesai sehingga penilaian belum bisa diisi. |
| `EVENT_NOT_FOUND` | pesan umum layarnya |
| `EVENT_NOT_PUBLISHED` | pesan umum layarnya |
| `EVENT_SCORE_SAVE_FAILED` | pesan umum layarnya |
| `EVENT_TARGET_OUT_OF_ROLE_SCOPE` | pesan umum layarnya |
| `FORM_ALREADY_SUBMITTED` | pesan umum layarnya |
| `FORM_ANSWER_INCOMPLETE` | pesan umum layarnya |
| `FORM_ANSWER_INVALID` | pesan umum layarnya |
| `FORM_CLOSED` | Formulir sudah ditutup dan tidak bisa diubah lagi. |
| `FORM_CLOSE_IN_PAST` | Waktu tutup harus lebih lambat dari waktu sekarang. |
| `FORM_HAS_RESPONSES` | Formulir yang sudah menerima respons tidak bisa dihapus. |
| `FORM_LINKED_RESPONSE_WITHOUT_SCALE` | pesan umum layarnya |
| `FORM_LOCKED` | Pertanyaan dan cakupan terkunci setelah formulir diterbitkan. |
| `FORM_NOT_CREATED` | pesan umum layarnya |
| `FORM_NOT_DRAFT` | Aksi ini hanya berlaku untuk formulir berstatus draf. |
| `FORM_NOT_FOUND` | Formulir tidak ditemukan. |
| `FORM_NOT_OPEN` | Formulir sedang tidak dibuka untuk pengisian. |
| `FORM_NOT_PUBLISHED` | Formulir belum diterbitkan atau sudah ditutup. |
| `FORM_RATE_LIMITED` | Kebanyakan kiriman. Tunggu sebentar, lalu coba lagi, ya. |
| `FORM_RATE_LIMIT_UNAVAILABLE` | Layanan pembatas laju sedang sibuk. Coba beberapa saat lagi. |
| `FORM_RESPONSE_DUPLICATE_COMPONENT` | Respons dari responden ini untuk komponen tertaut sudah tercatat. |
| `FORM_RESPONSE_NOT_FOUND` | Respons formulir tidak ditemukan. |
| `FORM_SELF_EVALUATION` | Menilai diri sendiri? Nice try. Pilih orang lain, ya. |
| `FORM_TARGET_NOT_ELIGIBLE` | Target tidak termasuk daftar SR yang bisa dinilai pada formulir ini. |
| `HCO_KADEP_OR_SUPERADMIN_REQUIRED` | Akun ini tidak berhak melakukan aksi ini. Membuka revisi hanya untuk KADEP HCO dan Superadmin; pengaturan lain juga untuk anggota HCO yang diberi hak setup. |
| `HCO_REQUIRED` | Hanya anggota HCO aktif yang dapat melakukan aksi ini. |
| `MANUAL_EVALUATION_TARGET_INCOMPLETE` | Data nilai belum lengkap. Pilih penilai atau triwulan lebih dulu. |
| `MANUAL_EVALUATOR_NOT_VALID_FOR_TARGET` | Penilai yang dipilih tidak bertugas menilai SR ini. |
| `SELF_CORRECTION_NOT_ALLOWED` | Kamu tidak bisa mengoreksi skor milik sendiri. |
| `SELF_EVALUATION_NOT_ALLOWED` | Menilai diri sendiri? Nice try. Pilih orang lain, ya. |
| `SELF_MODERATION_NOT_ALLOWED` | Komentar tentang dirimu dimoderasi oleh anggota HCO lain. |
| `SR_EVALUATOR_IDENTITY_REQUIRED` | Tugas penilaian hanya tersedia untuk akun Student Representative (SR) aktif. |
| `SR_IDENTITY_REQUIRED` | Rekap pribadi hanya tersedia untuk akun Student Representative (SR) aktif. |
| `SR_PERIOD_NOT_FOUND` | pesan umum layarnya |
| `SR_REQUIRED` | Pengisian formulir internal hanya untuk akun SR aktif. |
| `TARGET_NOT_IN_EVENT_ROSTER` | SR ini tidak terdaftar pada kegiatan tersebut. |
| `TARGET_SR_NOT_IN_PERIOD_ROSTER` | pesan umum layarnya |

### Berkas dan isinya

**`apps/web/src/features/penilaian`**

| Berkas | Yang diekspor |
| --- | --- |
| `draft-storage.ts` | `defaultScoreDraft`, `buildDraftKey`, `loadScoreDraft`, `saveScoreDraft`, `clearScoreDraft` |
| `event-eval-card.tsx` | `EventEvaluationCard` |
| `own-recap-panel.tsx` | `OwnRecapPanel` |
| `peer-feedback.tsx` | `FeedbackEntry`, `groupFeedback`, `FeedbackGroupSection`, `PeerFeedbackList` |
| `penilaian-errors.ts` | `penilaianErrorMessage` |
| `period-pill.tsx` | `PeriodPill` |
| `public.ts` | meneruskan ekspor atau tipe saja |
| `schedule-panel.tsx` | `SchedulePanel` |
| `score-form-sheet.tsx` | `ScoreFormSheet` |
| `task-progress-card.tsx` | `useTaskProgress` |
| `tasks-panel.tsx` | `TasksPanel` |

**`apps/web/src/features/penilaian-forms`**

| Berkas | Yang diekspor |
| --- | --- |
| `form-editor-panel.tsx` | `FormEditorPanel` |
| `form-errors.ts` | `formErrorMessage` |
| `form-results-panel.tsx` | `FormResultsPanel` |
| `public-form-view.tsx` | `PublicFormView` |
| `public.ts` | meneruskan ekspor atau tipe saja |
| `question-renderer.tsx` | `findMissingRequiredIds`, `QuestionRenderer` |
| `sr-forms-section.tsx` | `SrFormsSection` |

**`apps/web/src/features/penilaian-hub`**

| Berkas | Yang diekspor |
| --- | --- |
| `halaman-formulir.tsx` | `HalamanFormulir` |
| `halaman-kelola.tsx` | `HalamanKelola` |
| `halaman-penilaian.tsx` | `HalamanPenilaian` |
| `halaman-poin.tsx` | `HalamanPoin` |
| `public.ts` | meneruskan ekspor atau tipe saja |

**`apps/web/src/features/penilaian-kelola`**

| Berkas | Yang diekspor |
| --- | --- |
| `comments-panel.tsx` | `CommentsPanel` |
| `evaluator-details.tsx` | `EvaluatorDetails` |
| `governance-panel.tsx` | `GovernancePanel` |
| `kelola-errors.ts` | `kelolaErrorMessage` |
| `kelola-tools.tsx` | `KelolaToolsPanel` |
| `lock-schedule-card.tsx` | `formatDay`, `LockScheduleCard` |
| `member-detail.tsx` | `MemberDetail` |
| `missing-scores-card.tsx` | `MissingScoresCard` |
| `monitoring-panel.tsx` | `READINESS`, `MonitoringPanel` |
| `public.ts` | meneruskan ekspor atau tipe saja |
| `recap-all-panel.tsx` | `RecapAllPanel` |
| `settings-panel.tsx` | `SettingsPanel` |
| `sheet-section.tsx` | `SheetSection`, `PreviewList`, `useOpenSections` |

**`packages/api/src/application`**

| Berkas | Yang diekspor |
| --- | --- |
| `evaluation-schedule.ts` | `reconcileEvaluationPeriods` |

**`packages/api/src/modules/penilaian`**

| Berkas | Yang diekspor |
| --- | --- |
| `penilaian-analytics.service.ts` | `csvNumber`, `positionBonusSummary`, `loadPeriodDataset`, `getEvaluationRecapList`, `getEvaluationMemberDetail`, `getOwnEvaluationRecap`, `getEvaluationAnalytics`, `exportEvaluationRecapCsv`, dan 2 lagi |
| `penilaian-bonus.ts` | `buildPositionBonuses`, `periodRange`, `loadPositionBonuses`, `assertEvaluationDateUnlocked` |
| `penilaian-cache.ts` | `getCachedPeriodComputation`, `setCachedPeriodComputation`, `invalidatePeriodRecapCache`, `invalidateAllPeriodRecapCache`, `getPeriodRecapCacheStats`, `resetPeriodRecapCacheStats` |
| `penilaian-calculator.ts` | `indicatorMean`, `calculatePeriodEvaluations` |
| `penilaian-comments.service.ts` | `listCommentsForModeration`, `moderateComment`, `listOwnAnonymousComments` |
| `penilaian-missing.service.ts` | `listMissingScores` |
| `penilaian-monitoring.ts` | `buildEventProgress`, `buildDepartmentProgress` |
| `penilaian-oversight.ts` | `readFinalEvaluationAggregate`, `readLatestOwnResult`, `readOwnFeedbackCount` |
| `penilaian-periods.service.ts` | `ensureActiveEvaluationPeriod`, `listEvaluationPeriods`, `createEvaluationPeriod`, `updateEvaluationPeriodConfig`, `setActiveEvaluationPeriod`, `getPenilaianCapabilities` |
| `penilaian-policy.ts` | `isActiveValidSr`, `isActiveHcoMember`, `isKadepHco`, `isIntiMember`, `isStructuralKadep`, `canManagePeriodGovernance`, `canOpenEvaluationRevision`, `canManageRoutineEvaluation`, dan 14 lagi |
| `penilaian-recap.service.ts` | `intiUserIdsFromRoster`, `loadLivePeriodComputation`, `getPeriodCompletenessStatus`, `lockEvaluationPeriod`, `finalizeEvaluationPeriod`, `openEvaluationRevision`, `correctEvaluationScore`, `listCorrectableScores`, dan 2 lagi |
| `penilaian-reminder.ts` | `readPendingEvaluations` |
| `penilaian-schedule.service.ts` | `listScheduledPeriodIds`, `reconcileScheduledPeriod`, `reconcileActivePeriod` |
| `penilaian-schedule.ts` | `autoLockLastDay`, `nextScheduleAction` |
| `penilaian-scoring.service.ts` | `hasEventEnded`, `loadCandidateEvents`, `syncAutoDerivedPeriodEvents`, `listCandidateEventsForPeriod`, `configurePeriodEvent`, `listMyEventEvaluationTasks`, `getEventEvaluationTaskForEvent`, `submitEventEvaluation`, dan 3 lagi |
| `penilaian-sidak.ts` | `sidakMaximumFromPeriods`, `readSidakMaximum` |
| `penilaian.contracts.ts` | `EVALUATION_STATUS_LABELS`, `plainEvaluationText`, `scheduleWindowSchema`, `evaluationSchedulesSchema`, `evaluationWeightsConfigSchema`, `evaluationRulesConfigSchema`, `evaluationLockScheduleSchema`, `createEvaluationPeriodSchema`, dan 24 lagi |
| `penilaian.public.ts` | meneruskan ekspor atau tipe saja |
| `penilaian.router.ts` | `penilaianRouter` |

**`packages/api/src/modules/penilaian/forms`**

| Berkas | Yang diekspor |
| --- | --- |
| `forms.contracts.ts` | `FORM_MAX_QUESTIONS`, `FORM_VALIDATION_PREFIX`, `SHORT_TEXT_MAX`, `PARAGRAPH_MAX`, `formAudienceSchema`, `formRespondentRoleSchema`, `formTargetScopeSchema`, `formLinkedComponentSchema`, dan 20 lagi |
| `forms.router.ts` | `penilaianFormsRouter`, `penilaianPublicFormRouter` |
| `forms.service.ts` | `effectiveFormStatus`, `srTargetsInScope`, `listForms`, `getForm`, `createForm`, `updateForm`, `saveFormQuestions`, `publishForm`, dan 12 lagi |
| `public-rate-limit.ts` | `enforcePublicFormLimit` |

### Tes

- `packages/api/src/modules/penilaian/forms/forms.test.ts`
- `packages/api/src/modules/penilaian/forms/public-rate-limit.integration.test.ts`
- `packages/api/src/modules/penilaian/penilaian-analytics.test.ts`
- `packages/api/src/modules/penilaian/penilaian-monitoring.test.ts`
- `packages/api/src/modules/penilaian/penilaian-pedoman.test.ts`
- `packages/api/src/modules/penilaian/penilaian-periods.test.ts`
- `packages/api/src/modules/penilaian/penilaian-policy.test.ts`
- `packages/api/src/modules/penilaian/penilaian-recap.test.ts`
- `packages/api/src/modules/penilaian/penilaian-schedule.test.ts`
- `packages/api/src/modules/penilaian/penilaian-scoring.test.ts`
- `packages/api/src/modules/penilaian/penilaian-sidak.test.ts`
- `packages/api/src/modules/penilaian/tests/integration/forms.integration.test.ts`
- `packages/api/src/modules/penilaian/tests/integration/penilaian.integration.test.ts`
<!-- OTOMATIS:SELESAI -->
