// Kode mengikuti RESORA packages/db/src/organization.ts. Nama dan kelompok mengikuti panduan fasilitas SMB Telkom University.
export const dormitoryGuide = "https://smb.telkomuniversity.ac.id/fasilitas/";
const buildings = [
  ["A", "B01", "Dana", "Putri"],
  ["B", "B02", "Dona", "Putri"],
  ["C", "B03", "Enggano", "Putri"],
  ["D", "B04", "Enu", "Putri"],
  ["E", "B05", "Fani", "Putri"],
  ["F", "B06", "Fanildo", "Putri"],
  ["1", "A01", "Laag", "Putra"],
  ["2", "A02", "Larat", "Putra"],
  ["3", "A03", "Leti", "Putra"],
  ["4", "A04", "Liki", "Putra"],
  ["5", "A05", "Lingian", "Putra"],
  ["6", "A06", "Liran", "Putra"],
  ["7", "A07", "Sambit", "Putra"],
  ["8", "A08", "Sebetul", "Putra"],
  ["9", "A09", "Sekatung", "Putra"],
  ["10", "A10", "Sekel", "Putra"],
  ["11", "A11", "Sebelas", "Putri"],
  ["12", "A12", "Duabelas", "Putri"],
] as const;

export const dormBuildings = buildings.map(([code, campusCode, officialName, group]) => ({
  slug: `gedung-${code.toLowerCase()}`,
  name: `Gedung ${code}`,
  campusCode,
  officialName,
  group,
}));
