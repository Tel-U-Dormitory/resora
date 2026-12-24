/** Dibaca saat permintaan datang, jadi cukup menyalakan ulang server, tanpa build baru. */
export const sedangPemeliharaan = () => process.env.MAINTENANCE === "true";
