# Implementasi: Kepanitiaan

Status: selesai dan dipakai layar 3.0.0. Kebutuhannya ada di [PRD](prd.md).

## Cara kerja

- `packages/api/src/modules/committee/committee.service.ts` mengurus kepanitiaan, divisi, anggota, dan daftar jabatan.
- Bonus dipisah ke `packages/api/src/modules/committee/committee.bonus.service.ts`, karena hak dan kuncinya berbeda.
- `packages/api/src/transport/committee-bonus.router.ts` merangkai bonus dengan kegiatan utama dan status kunci periode penilaian, lalu digabung ke router `committee`.
- Modul lain membaca susunan panitia lewat `committee.public.ts`: undangan memakai `getCommitteeRoster`, penilaian memakai sumber bonus dan cakupan jabatan.

## Keputusan teknis

- Urutan kunci baris selalu kepanitiaan, kegiatan, sesi, identitas. Membaliknya bisa membuat dua permintaan saling menunggu.
- Bonus `null` berarti mengikuti bawaan kategori, berbeda dengan 0 yang berarti sengaja tanpa bonus.
- Hanya satu kegiatan utama per kepanitiaan, dijaga indeks unik di database.
- Modul ini tidak bergantung pada penilaian. Pemeriksaan "periode sudah dikunci" diberikan dari luar sebagai fungsi.

## Keterbatasan

- `committee.addMember` tidak dipakai layar; layar memakai penambahan banyak orang sekaligus.
- Mengubah susunan panitia tidak mengubah undangan kegiatan yang sudah terbit. Itu disengaja.

## Mengubah dan menguji

- Jabatan baru ditambah lewat aplikasi, bukan kode. Bonus bawaan ada di `packages/api/src/modules/committee/committee.bonus.ts`.
- `pnpm run test:committee`.

<!-- OTOMATIS:MULAI -->
## Isi kode

Diisi `pnpm run context`. Jangan disunting tangan.

### Halaman

- `/kelola/kepanitiaan`
- `/kelola/kepanitiaan/[id]`

### Prosedur tRPC

| Router | Membaca | Mengubah |
| --- | --- | --- |
| `committee` | `bonusDefaults`, `list`, `detail`, `candidates`, `listPositionCatalog` | `create`, `update`, `delete`, `createDivision`, `updateDivision`, `deleteDivision`, `addMember`, `addMembers`, `updateMember`, `removeMember`, `upsertPositionCatalog`, `togglePositionCatalog`, `updateBonus` |

Belum dipakai layar: `committee.addMember`.

### Tabel database

`committees`, `committee_divisions`, `committee_members`

### Kode galat

| Kode dari server | Kalimat di layar |
| --- | --- |
| `COMMITTEE_ACCESS_DENIED` | Akun ini tidak berhak mengelola kepanitiaan. |
| `COMMITTEE_BONUS_MANAGE_REQUIRED` | Bonus jabatan hanya bisa diatur Kadep HCO, Superadmin, atau anggota HCO yang diberi akses. |
| `COMMITTEE_BONUS_SELF_EDIT_DENIED` | Kamu tidak bisa mengubah bonus jabatanmu sendiri. Minta HCO lain. |
| `COMMITTEE_DIVISION_NOT_FOUND` | pesan umum layarnya |
| `COMMITTEE_DUPLICATE` | Nama itu sudah ada yang punya. Cari yang lain, ya. |
| `COMMITTEE_MAIN_EVENT_INVALID` | Event itu tidak bisa menjadi event utama. Pilih event lain. |
| `COMMITTEE_MEMBER_INELIGIBLE` | Anggota itu tidak aktif atau tidak memenuhi syarat. |
| `COMMITTEE_MEMBER_NOT_FOUND` | pesan umum layarnya |
| `COMMITTEE_NOT_EMPTY` | Kepanitiaan masih punya divisi, anggota, atau kegiatan. Kosongkan dulu. |
| `COMMITTEE_NOT_FOUND` | Kepanitiaan tidak ditemukan. Muat ulang halaman, ya. |
| `COMMITTEE_POSITION_INVALID` | pesan umum layarnya |
| `COMMITTEE_POSITION_NOT_FOUND` | pesan umum layarnya |
| `COMMITTEE_REFERENCE_IN_USE` | Masih dipakai kegiatan atau penilaian, jadi tidak bisa dihapus. |
| `COMMITTEE_REQUEST_FAILED` | pesan umum layarnya |
| `EVALUATION_MANUAL_MANAGE_REQUIRED` | Master jabatan hanya bisa diubah pemegang hak konfigurasi penilaian. |
| `EVENT_COMMITTEE_UNAVAILABLE` | pesan umum layarnya |

### Berkas dan isinya

**`apps/web/src/features/committee`**

| Berkas | Yang diekspor |
| --- | --- |
| `bonus-fields.tsx` | `CATEGORY_OPTIONS`, `parseBonus`, `BonusField`, `BonusCard`, `BonusSheet` |
| `committee-detail.tsx` | `CommitteeDetail` |
| `committee-list.tsx` | `CommitteeList` |
| `halaman-kepanitiaan.tsx` | `HalamanKepanitiaan` |
| `member-sheets.tsx` | `MAX_BULK`, `MemberSheet`, `AddMembersSheet` |
| `position-catalog.tsx` | `PositionCatalog` |
| `public.ts` | meneruskan ekspor atau tipe saja |

**`packages/api/src/modules/committee`**

| Berkas | Yang diekspor |
| --- | --- |
| `committee.bonus.service.ts` | `assertCanEditBonus`, `recordBonusChange`, `committeeBonusHolder`, `readCommitteeBonusSources`, `updateCommitteeBonus`, `readCommitteeMainEvent` |
| `committee.bonus.ts` | `DEFAULT_POSITION_BONUS`, `resolvePositionBonus`, `scoredCategory` |
| `committee.contracts.ts` | `committeePositionLabels` |
| `committee.public.ts` | `readCommitteePositionCatalog`, `getCommitteeRoster`, `listCommitteesForUsers`, `readLatestMembership` |
| `committee.router.ts` | `committeeRouter` |
| `committee.schema.ts` | `committeePositionCodeSchema`, `committeeEvaluationScopeSchema`, `upsertPositionCatalogSchema`, `togglePositionCatalogSchema`, `committeeIdSchema`, `committeeEventCategorySchema`, `committeeFieldsSchema`, `createCommitteeSchema`, dan 10 lagi |
| `committee.service.ts` | `listCommittees`, `committeeDetail`, `committeeCandidates`, `createCommittee`, `updateCommittee`, `deleteCommittee`, `saveDivision`, `deleteDivision`, dan 7 lagi |

**`packages/api/src/transport`**

| Berkas | Yang diekspor |
| --- | --- |
| `committee-bonus.router.ts` | `committeeBonusRouter` |

### Tes

- `packages/api/src/modules/committee/committee.test.ts`
- `packages/api/src/modules/committee/tests/integration/committee.integration.test.ts`
<!-- OTOMATIS:SELESAI -->
