"use client";

import { TextField } from "@resora/ui/components/field";

export const EMAIL = /^\S+@\S+\.\S+$/;

export function periksaPeserta(nilai) {
	const rapi = Object.fromEntries(
		Object.entries(nilai).map(([a, b]) => [a, b.trim()]),
	);
	rapi.email = rapi.email.toLowerCase();
	const temuan = {};
	if (rapi.nama.length < 3) temuan.nama = "Nama lengkapnya belum diisi.";
	if (!EMAIL.test(rapi.email))
		temuan.email = "Emailnya kayaknya salah ketik. Cek lagi, ya.";
	if (rapi.nim.length < 4) temuan.nim = "Isi NIM atau nomor identitas.";
	if (rapi.wa && !/^[+\d][\d\s-]{7,}$/.test(rapi.wa))
		temuan.wa = "Isi nomor WhatsApp yang benar, atau kosongkan.";
	return { rapi, temuan };
}

export function IsianPeserta({ awalan, nilai, salah, ubah, isiSendiri }) {
	const teks = (kunci, label, lain) => (
		<TextField
			id={`${awalan}-${kunci}`}
			label={label}
			maxLength={100}
			autoComplete="off"
			value={nilai[kunci]}
			error={salah[kunci]}
			onChange={(e) => ubah(kunci, e.target.value)}
			{...lain}
		/>
	);
	return (
		<>
			{teks("nama", "Nama lengkap", isiSendiri && { autoComplete: "name" })}
			{teks("email", "Email", {
				type: "email",
				inputMode: "email",
				autoCapitalize: "none",
				...(isiSendiri && {
					autoComplete: "email",
					helper: "Satu email untuk satu pendaftaran.",
				}),
			})}
			{teks("nim", "NIM atau nomor identitas", { maxLength: 30 })}
			{teks("wa", "WhatsApp (opsional)", {
				type: "tel",
				inputMode: "tel",
				maxLength: 20,
				...(isiSendiri && { autoComplete: "tel" }),
			})}
		</>
	);
}
