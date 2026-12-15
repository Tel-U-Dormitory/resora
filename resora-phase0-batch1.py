#!/usr/bin/env python3
"""Generate Phase 0 Batch 1 replacement Markdown files, from the exact original Git blobs.
Run from repository root: python resora-phase0-batch1.py
Writes only to a new sibling output directory (or --out). Does not modify tracked files.
"""
import argparse
import hashlib
import re
import subprocess
from pathlib import Path

COMMIT = '4b8dea71d99b60d250ec24f06856e60656f5c046'
SPECS = {'docs/prd.md': '4a1554ef920bf202d36e37a3d345264e11c72bf6',
         'docs/modules/identity/prd.md': 'edc42d648c418443ae6a161a9ac3a07edd4eaf18'}

def blob_sha(b):
    return hashlib.sha1(b'blob ' + str(len(b)).encode() + b'\0' + b).hexdigest()

def read_original(repo, path):
    r = subprocess.run(['git', '-C', str(repo), 'show', f'{COMMIT}:{path}'], capture_output=True)
    data = r.stdout if r.returncode == 0 else (repo / path).read_bytes()
    if blob_sha(data) != SPECS[path]:
        data = data.replace(b'\r\n', b'\n')
    if blob_sha(data) != SPECS[path]:
        raise ValueError(f'Baseline blob mismatch: {path}. Use the exact {COMMIT} source, not a modified PRD.')
    return data.decode('utf-8')

def edit(s, old, new):
    if s.count(old) != 1:
        raise ValueError(f'Expected exactly one matching text: {old[:100]}')
    return s.replace(old, new, 1)

def main_prd(p):
    p = edit(p, '**Version:** 0.3 — aligned with decisions through 2026-10-11', '**Version:** 0.3.1 — Phase 0 documentation reconciliation (2026-12-14)')
    p = edit(p, '**Status:** Working product baseline. Business rules explicitly identified as _PM-confirmed_ are agreed for planning; stakeholder UAT, deployment approval, and unvalidated modules remain pending.', f'''**Status:** Working product baseline; existing approved requirements retained. Current implementation observations are based on `Tel-U-Dormitory/resora@{COMMIT}`. Code presence does not prove migration, runtime behavior, stakeholder UAT, or release approval. Historical decisions and verification records retain their dates.

> Phase 0 is factual documentation alignment only. No code, permission, business rule, environment, or release change is authorized. Conflicts remain open in §15; original requirements and Pending/Rejected decisions are not silently overwritten.''')
    p = edit(p, 'Public landing pages, content delivery, and management interfaces may use distinct subdomains within the same product; final hostnames remain undecided.', 'The public dormitory landing page is assigned `telkomdormitory.com`; the RESORA application is assigned `resora.telkomdormitory.com` (see [ADR 0005](decisions/0005-deployment-and-integrations.md)). These are domain decisions, not evidence of the active production deployment.')
    p = edit(p, 'general non-SR student/staff logins (dedicated SYSTEM_ADMIN is explicitly approved by SA-03)', 'general student/ASUS logins (dedicated SYSTEM_ADMIN is explicitly approved by SA-03; DT and Ditmawa account flows are implemented separately)')
    p = edit(p, 'tidak ada backend agregator dashboard khusus yang disetujui.', 'baseline P1-04 tidak mensyaratkan agregator khusus untuk dashboard utama SR.')
    p = edit(p, 'Tab yang diperiksa belum mencantumkan Jira untuk modul Dashboard RESORA.', '''Tab yang diperiksa belum mencantumkan Jira untuk modul Dashboard RESORA.

Dashboard Ditmawa merupakan cakupan terpisah: `dashboard.ditmawa.*` mengagregasi read model melalui public interface modul pemilik, tidak memiliki tabel bisnis sendiri, dan bersifat read-only. Lihat [PRD Dashboard RESORA](modules/dashboard/prd.md), [PRD Ditmawa](modules/dashboard/ditmawa-prd.md), dan [ADR 0006](decisions/0006-modular-monolith.md). Permission granular, assignment evaluasi eksternal, ekspor PDF/Excel, kalender, serta pelaporan isu sosial belum lengkap.''')
    start = p.index('| Primary actor | Role in RESORA')
    end = p.index('\n\nA user has **exactly one primary actor**', start)
    p = p[:start] + '''| Primary actor | Role in RESORA | Login / access implementation at the Phase 0 code baseline |
| --- | --- | --- |
| `SR` | Senior Resident and internal operational departments | NIM/password; privileged provisioning and active account/assignment/tenure checks implemented. |
| `DT` | Dorm Team member | NIM/username and password; membership lifecycle and eligibility checks implemented. |
| `DITMAWA` | University administration stakeholder | Username/password and dedicated account administration; read-only oversight within implemented scope. Granular assignment/permission remains incomplete. |
| `SYSTEM_ADMIN` | Dedicated system administrator | Administrative username/password, active identity and explicit SUPERADMIN grant required; not an SR participant. |
| `MAHASISWA` | Student/dormitory user, including eligible new students | General account login/provisioning not implemented as an operational actor flow; NEED-007 student login remains a separate requirement. Public forms do not imply account login. |
| `ASUS` | Dormitory operational/administrative stakeholder | General ASUS login remains deferred; external evaluation data does not imply login eligibility. |

See [Identity PRD](modules/identity/prd.md) and [Identity implementation](modules/identity/implementation.md). For protected access the actual password gate is `requiresPasswordChange()`: `passwordResetRequired === true`, or `mustChangePassword` for SYSTEM_ADMIN, DITMAWA, or an explicitly granted SUPERADMIN. Ordinary SR/DT first-login behavior must not be generalized from historical pilot rules. This is an implementation observation, not PM approval to weaken or change prior password requirements. Historical SA-01/SA-03 and Phase 2B language remains traceable; conflicts require separate policy review.''' + p[end:]
    p = edit(p, 'attendance records and identity-admin UI remain deferred.', 'attendance records and identity-admin UI were deferred at that historical point; they are now implemented in the code baseline. See the module PRDs and §7.')
    p = edit(p, '**P1/P2 — explicit manual attendance delegation:** SUPERADMIN may grant/revoke the single `ATTENDANCE_MANUAL_MANAGE` permission', '**P1/P2 — explicit manual attendance delegation (historical initial catalog):** SUPERADMIN may grant/revoke `ATTENDANCE_MANUAL_MANAGE` permission')
    p = edit(p, "See Architecture's P1/P2 section for API, testing and concurrency contracts.", """See Architecture's P1/P2 section for API, testing and concurrency contracts.

**Current permission catalog (Phase 0 observation):** `packages/api/src/modules/identity/permission-catalog.ts` lists `ATTENDANCE_MANUAL_MANAGE` and `EVALUATION_MANUAL_MANAGE`, both HCO-category permissions with HCO department eligibility. The latter covers manual evaluation input/correction, initial configuration and comment moderation as defined by Penilaian policy. `CLEAN_DORM_PERIOD_MANAGE` is recognized by schema and consumed by the Clean-Dorm service but absent from the general catalog; provisioning/effective access remains open under PM-04. See [Identity PRD](modules/identity/prd.md) and [Penilaian PRD](modules/penilaian/prd.md).""")
    p = edit(p, 'The following are candidate product NEEDs; their owners, scope, and status are not uniformly approved.', 'The following table preserves the original NEED registry and initial owners. Individual scopes are not uniformly approved; delivery statements distinguish code observations from historical planning. Detailed FR status remains in the module PRDs and official master registry.')
    replacements = [
        ('**First implementation focus; PM-confirmed feature rules**, HCO UAT pending.', 'Internal event/QR/attendance, recap and manual workflows implemented; release/UAT evidence remains separate.'),
        ('| Further stakeholder validation.                                                        |\n| `NEED-005`', '| Clean-Dorm inventory, inspection periods, drafts and finalization implemented; remaining scope follows module PRD. |\n| `NEED-005`'),
        ('Planned subsequent/parallel candidate; scoring and privacy rules TBD.', 'Evaluation, analytics, scoring, forms and finalization implemented; remaining HCO rules and verification tracked in module PRD.'),
        ('PM-confirmed registration and attendance rules; student login and Adaptif UAT pending.', 'Activity configuration, sessions, quotas and participant flows implemented; menu readiness and general student login remain separate.'),
        ('Ownership/workflow details require validation.', 'Broadcast and CMS capabilities implemented; other CoD/communication scope requires separate validation.'),
        ('Need discovery.', 'Anonymous aspiration module implemented for approved actors; broader feedback/social-issue scope remains separate.'),
        ('Data contracts first; full warehouse deferred.', 'Dashboard and read-only Ditmawa aggregator implemented for available sources; full warehouse deferred.'),
        ('One platform; public subdomain design TBD.', 'Separate public landing consumer and RESORA CMS; versioned public API implemented. Consumer deployment/UAT not inferred.'),
        ('### 6.4 Upcoming P1 files and publication — reviewed 2026-11-24\n\nThis records approved planning scope, not delivered modules.', '### 6.4 P1 files and publication — historical planning baseline reviewed 2026-11-24\n\nThis records approved planning scope at that date, not current implementation status; see §7 and the module PRDs.'),
        ('RSA-27/28; category remains Pending under RSA-31. Do not invent these policies.', 'RSA-27/28; category was Pending under RSA-31 at the earlier snapshot. The [Pelanggaran PRD](modules/pelanggaran/prd.md) records the later 2026-12-02 approval of six fixed categories. Remaining decisions not explicitly superseded stay open. Do not invent these policies.'),
    ]
    for old, new in replacements:
        p = edit(p, old, new)
    p = edit(p, 'The earlier plan identifies **2026-10-18 as a target for a controlled NEED-001 pilot**. Treat this as a **planning target**, not evidence that release is feasible or approved; reassess scope, readiness and UAT against actual team capacity before committing.', '''The earlier plan identified **2026-10-18 as a target for a controlled NEED-001 pilot**. It is a historical planning target, not an upcoming deadline or evidence of approval.

### Current implementation inventory — Phase 0 (2026-12-14)

| Capability | Code status / remaining boundary |
| --- | --- |
| Identity / authentication | SR, DT, Ditmawa, SYSTEM_ADMIN; account/period management, live eligibility, password reset and QR identity for SR/DT implemented. SMTP delivery and actual environment state not verified here. |
| NEED-001 / Attendance | Internal events, snapshots, QR/geofence, manual correction, scoring, excuse evidence, recap/history/CSV implemented; PM-07 open. |
| Committee / Broadcast / Activity | Committee catalog and member management, broadcasts, activity configuration, sessions, quotas and participant/management flows present; PM-06 open. |
| Clean-Dorm | Inventory, periods, inspections, drafts, evidence media and finalization present; PM-04 open. |
| Penilaian | Evaluation periods, event/department evaluation, GForm/import, in-app/public forms, points, analytics, revision/finalization implemented in code; HCO rules and open evaluation scope tracked separately. |
| Pelanggaran | Reports, private KTM evidence, normalized offender data, audit and analytics implemented. |
| CMS | Article/achievement, editorial events, building metadata, SR preview, structured pages, photo tour and video implemented in code; canonical prefix `/api/v1/public/cms`, legacy core compatibility; see [CMS OpenAPI](../packages/api/src/modules/cms/public-api.openapi.json). Remote media/consumer UAT not inferred. |
| DT | Membership/account lifecycle and portal implemented; independent PX eligibility decisions remain open. |
| Aspirasi / Berita Acara | Approved internal capability implemented; public publication/DT scope and Berita Acara navigation PM-05 remain subject to their documented decisions. |
| Dashboard | Personal/management views and separate Ditmawa read-only aggregator implemented; unavailable sources, granular permissions, assignment and export tracked in Ditmawa PRD. |
| Deployment | Coolify-based release workflow and Supabase-managed PostgreSQL configuration present; see [ADR 0005](decisions/0005-deployment-and-integrations.md). Actual production state not checked. |

This inventory does not claim every FR, UAT, migration, or runtime integration is complete. Module-specific reconciliation remains in subsequent batches.

### Historical delivery evidence (October 2026; retained for traceability)

The following table records earlier phase evidence and gates, not current delivery status.''')
    p = edit(p, '- Use Better Auth with Username Plugin for SR login via **NIM/password**. Preserve NIM formatting, including leading zeros; NIM is not a numerical counter.', '- Use Better Auth with Username Plugin for SR/DT NIM or username and administrative/Ditmawa username/password login. Preserve NIM formatting, including leading zeros; NIM is not a numerical counter. See §3 for current eligibility boundaries.')
    p = edit(p, '- First-login password change, authenticated sessions, disabled-account rejection and password recovery using real email are required. SMTP sender display name is planned as **RnD SR XIV**; mail credentials remain server-side. Student identity/login needed for NEED-007 is a later separate readiness gate.', '- Historical first-login password-change requirements, authenticated sessions, disabled-account rejection and password recovery using real email remain recorded. Current mandatory rotation behavior is described in §3 and the Identity PRD; discrepancies require explicit policy review. Better Auth password recovery is implemented (15-minute token, session revocation on reset, server-side SMTP configuration); delivery depends on configured SMTP and is not verified here. Historical sender display name: **RnD SR XIV**. Student login for NEED-007 remains a separate readiness gate.')
    p = edit(p, '## 15. Open decisions (do not infer answers)\n', '''## 15. Open decisions (do not infer answers)

### Phase 0 PM decision register — 2026-12-14

All seven entries are **Open — Further Audit Required** by PM direction. Do not change normative specifications or application code on their basis.

| ID | Topic | Evidence / unresolved question |
| --- | --- | --- |
| PM-01 | Authenticated workspace font | Inter vs Plus Jakarta Sans declarations and actual inheritance. |
| PM-02 | Responsive breakpoint | 1200px presentation spec vs 1024px workspace rules; verify actual shell/pointer behavior. |
| PM-03 | Design authority | Current v1.3.1 + mobile-native spec vs draft v2; no automatic supersession. |
| PM-04 | Clean-Dorm permission | Backend/schema recognize CLEAN_DORM_PERIOD_MANAGE; general permission catalog does not list it. |
| PM-05 | Berita Acara menu | Route/API presence vs navigation activation and actor eligibility. |
| PM-06 | Event registration menu | Registration code exists; navigation placeholders/readiness require audit. |
| PM-07 | Attendance lateness basis | HCO rule vs current grace-period-based calculation; do not change scoring. |

### Earlier open decisions (historical scope; revalidate against module PRDs)
''')
    p = edit(p, '## 17. Snapshot user flow frontend terimplementasi — 6 Desember 2026', '## 17. Snapshot user flow frontend terimplementasi — 6 Desember 2026 (historis) dan inventaris Phase 0')
    p = edit(p, 'Snapshot ini adalah observasi kode frontend, **bukan perubahan persetujuan bisnis, bukti runtime/UAT, atau rilis**.', '''**Inventaris Phase 0 (14 Desember 2026):** `main@4b8dea7` berisi 57 file `page.tsx`, sementara indeks 6 Desember mencakup 49. Delapan route belum masuk indeks: `/cms/buildings`, `/cms/senior-residents`, `/cms/pages`, `/cms/photo-tour`, `/cms/events`, `/cms/events/new`, `/cms/events/[contentId]`, dan `/i/[token]`. Pembaruan indeks dan PRD CMS merupakan pekerjaan terpisah; flow QR identitas ditambahkan pada PRD Identity batch ini.

Snapshot ini adalah observasi kode frontend, **bukan perubahan persetujuan bisnis, bukti runtime/UAT, atau rilis**.''')
    return p

def identity_prd(i):
    i = edit(i, 'Baseline observasi: **6 Desember 2026**, kode frontend `resora-v2/apps/web`.', f'Baseline observasi awal: **6 Desember 2026**, kode frontend historis `resora-v2/apps/web`. Pembaruan faktual Phase 0: **14 Desember 2026**, repository `Tel-U-Dormitory/resora`, `main@{COMMIT}`. Flow lama dipertahankan; bagian yang berubah ditandai sesuai bukti kode.')
    i = edit(i, '## 2. Halaman awal, login, dan gerbang sesi', '''### Matriks aktor dan batas akses aktual

| Aktor | Login / eligibility | Akses khusus |
| --- | --- | --- |
| SR | NIM/username dan password, akun/assignment/tenure valid | Fitur pribadi, riwayat dan QR identitas; manajemen sesuai capability. |
| DT | NIM/username dan password; keanggotaan DT aktif | Portal DT, riwayat/QR sesuai eligibility; bukan SR struktural. |
| DITMAWA | Username/password, akun aktif | Dashboard oversight read-only dalam scope implementasi; bukan peserta SR. |
| SYSTEM_ADMIN | Username/password, akun aktif dan SUPERADMIN grant eksplisit | Administrasi dan akses operasional sah; tanpa assignment/roster SR atau scan attendance pribadi. |
| MAHASISWA / ASUS | Tidak ada flow login umum terimplementasi sebagai aktor operasional | Public form atau evaluasi eksternal tidak sama dengan hak login. |

SUPERADMIN adalah privilege eksplisit, bukan primary actor atau hak otomatis Departemen RnD. Hak akses tetap diverifikasi server; menu/route tidak menentukan otorisasi. Sumber: [live identity dan password gate](../../../packages/auth/src/sr-access.ts), [auth](../../../packages/auth/src/index.ts), [policy Identity](../../../packages/api/src/modules/identity/identity-policy.ts).

## 2. Halaman awal, login, dan gerbang sesi''')
    i = edit(i, '**Batas:** pembacaan sesi server menangkap kegagalan API sebagai sesi `null`; pengalihan login dapat juga terjadi ketika backend gagal memverifikasi sesi, bukan hanya saat cookie kedaluwarsa.', '''**Batas:** pembacaan sesi server menangkap kegagalan API sebagai sesi `null`; pengalihan login dapat juga terjadi ketika backend gagal memverifikasi sesi, bukan hanya saat cookie kedaluwarsa.

**Gate aktual (Phase 0):** `requiresPasswordChange()` true jika `passwordResetRequired === true`, atau `mustChangePassword` true untuk SYSTEM_ADMIN, DITMAWA, atau identity dengan `isSuperadmin === true`. Flag `mustChangePassword` saja pada SR/DT biasa bukan gate wajib. Ini deskripsi implementasi, bukan pengubahan kebijakan historis first-login. Jika ketentuan lama menyatakan semua SR wajib rotasi pada login pertama, tandai sebagai perbedaan untuk review PM; jangan ubah kode atau hapus ketentuan lama.''')
    i = edit(i, 'UI menyampaikan bahwa seluruh sesi diakhiri; efek server tidak diuji pada penelusuran ini.', 'UI menyampaikan bahwa seluruh sesi diakhiri; konfigurasi Better Auth aktual menetapkan `resetPasswordTokenExpiresIn: 900` dan `revokeSessionsOnPasswordReset: true`. Token reset sekali pakai dan recovery bergantung konfigurasi server/SMTP. Efek transaksi, pengiriman email, dan sesi nyata tidak diuji pada penelusuran ini.')
    i = edit(i, '5. Daftar `Segera hadir` bersifat disabled; tidak membuka flow operasional. Menu, label, serta grup mengikuti konfigurasi aktual, termasuk pengelolaan hanya untuk capability terkait.', '5. Daftar `Segera hadir` bersifat disabled; tidak membuka flow operasional melalui menu itu. Menu, label, serta grup mengikuti konfigurasi aktual, termasuk pengelolaan hanya untuk capability terkait. Keberadaan route/backend tidak berarti menu aktif untuk semua aktor. Berita Acara (PM-05) dan Pendaftaran Event (PM-06) masih memerlukan audit aktivasi; tidak ada perubahan eligibility atau menu dalam Phase 0.')
    i = edit(i, '6. Pilih `Ganti password` untuk flow ID-05. Tidak ada form edit nama, email, organisasi, foto, atau gedung pribadi pada halaman ini.', '6. Pilih `Ganti password` untuk flow ID-05. Tidak ada form edit nama, email, organisasi, foto, atau gedung pribadi pada halaman ini.\n7. SR/DT yang memiliki bagian Kehadiran juga mendapat aksi `QR identitas` di bagian data diri; lihat ID-19. SYSTEM_ADMIN dan Ditmawa tidak mendapat kartu identitas SR/DT.')
    i = edit(i, '2. Baca identitas, katalog izin, status eksplisit, izin bawaan jabatan, serta akses efektif. Katalog kosong diberi penjelasan; tidak diasumsikan tersedia editor role/SUPERADMIN universal.', '2. Baca identitas, katalog izin, status eksplisit, izin bawaan jabatan, serta akses efektif. Katalog aktual memuat `ATTENDANCE_MANUAL_MANAGE` (input/koreksi absensi manual dan audit terkait) dan `EVALUATION_MANUAL_MANAGE` (input/koreksi manual, konfigurasi awal, moderasi komentar sesuai policy Penilaian), keduanya dengan `eligibleDepartment: HCO`. Katalog kosong diberi penjelasan; tidak diasumsikan tersedia editor role/SUPERADMIN universal. Sumber: [permission catalog](../../../packages/api/src/modules/identity/permission-catalog.ts). `CLEAN_DORM_PERIOD_MANAGE` tersedia pada schema/dikonsumsi backend Clean-Dorm namun belum tercantum dalam katalog umum; PM-04 tetap terbuka. Jangan menambah, menghapus, atau mengasumsikan provisioning grant.')
    i += '''

## 8. QR identitas SR/DT — tambahan flow Phase 0

### ID-19 — Menampilkan dan memverifikasi kartu identitas

Sumber: [Profil](../../../apps/web/src/features/identity/profile/sr-profile.tsx), [route publik](../../../apps/web/src/app/i/[token]/page.tsx), [server identity-card](../../../packages/api/src/modules/identity/identity-card.ts), [Identity implementation](implementation.md).

1. SR/DT eligible membuka `/profile`, tab Akun, bagian Data diri → `QR identitas`. Bottom sheet memuat QR milik user yang sedang login; UI menawarkan tampilkan, unduh, atau cetak QR verifikasi.
2. Backend hanya mengizinkan aktor SR/DT meminta kartu sendiri. QR mengarah ke `/i/[token]` dan berbeda dari QR check-in kegiatan; scan kartu identitas tidak membuat catatan attendance.
3. Pemindai membuka halaman publik tanpa login. Server memvalidasi signature token dan mengambil status aktual, bukan mengandalkan status ketika dicetak.
4. SR aktif: nama, role, jabatan/departemen, gedung, periode. DT aktif: nama, role, gedung, periode, program kerja jika tersedia. SR/DT tidak aktif: nama, role, status tidak aktif saja. Token salah, subjek tidak ditemukan, atau aktor lain → QR tidak valid; backend `IDENTITY_CARD_INVALID`/NOT_FOUND.
5. Kartu menggunakan token permanen bertanda tangan HMAC, tidak menyimpan status dalam token; rotasi secret autentikasi membatalkan QR yang dicetak. Tidak ada klaim revokasi individual atau rate limit khusus pada baseline ini. NIM, email, kontak, credential dan detail attendance tidak termasuk DTO publik.

**Acceptance berdasarkan kode (belum diuji ulang):** SR/DT eligible dapat memperoleh kartu sendiri; aktor lain ditolak server; status kartu mengikuti eligibility aktual; token tidak sah tidak menghasilkan identitas; DTO terbatas pada field kartu; scan tidak mengubah attendance. Verifikasi perangkat/cetak dan UAT tetap terpisah.

## 9. Catatan rekonsiliasi Phase 0

- PM-01, PM-02, PM-03: font, breakpoint, dan design authority masih memerlukan audit; ketentuan desain tidak diubah.
- PM-04: Clean-Dorm grant masih perlu penelusuran katalog, provisioning dan backend policy.
- PM-05 dan PM-06: aktivasi menu Berita Acara dan Pendaftaran Event masih perlu review. PM-07 (dasar keterlambatan) berada pada NEED-001/Penilaian; lihat [PRD utama §15](../../prd.md#15-open-decisions-do-not-infer-answers).
- Perbedaan historical first-login rule dengan `requiresPasswordChange()` dicatat sebagai observasi tambahan; tidak menetapkan keputusan baru.
- Tidak ada perubahan kode, schema, data, permission, environment, maupun deployment. Pengiriman SMTP, runtime dan UAT tidak diverifikasi pada batch ini.
'''
    return i

def ids(s):
    return set(re.findall(r'\b(?:FR-[A-Z]+-\d+|FR-\d{3}|NEED-\d{3}|SA-\d{2})\b', s))

def run():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--repo', type=Path, default=Path.cwd(), help='Path to existing RESORA checkout')
    parser.add_argument('--out', type=Path, help='New output directory (must not already exist)')
    args = parser.parse_args()
    repo = args.repo.resolve()
    out = (args.out or repo.parent / 'resora-phase0-batch1').resolve()
    if out.exists():
        raise SystemExit(f'Output already exists, refusing overwrite: {out}')
    # Generate and validate both files before writing anything.
    results = {}
    for path, transform in zip(SPECS, (main_prd, identity_prd)):
        old = read_original(repo, path)
        new = transform(old)
        missing = ids(old) - ids(new)
        if missing:
            raise ValueError(f'Traceability IDs missing in {path}: {sorted(missing)}')
        results[path] = new
        print(f'{path}: {len(old.splitlines())} -> {len(new.splitlines())} lines; {len(ids(old))} existing trace IDs retained')
    out.mkdir(parents=True, exist_ok=False)
    for path, new in results.items():
        target = out / path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(new.encode('utf-8'))
    print(f'Generated replacement Markdown files in {out}; original checkout unchanged.')

if __name__ == '__main__':
    run()
