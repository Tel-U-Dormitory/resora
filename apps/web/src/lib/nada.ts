"use client";

/** Nada khas RESORA: Re, So, La. */
export const NADA = "/assets/notif/nada-resora.wav";

const KUNCI = "resora-nada";
let konteks: AudioContext | null = null;
let rekaman: Promise<AudioBuffer> | null = null;

export const nadaNyala = () => localStorage.getItem(KUNCI) !== "mati";
export const aturNada = (nyala: boolean) =>
	localStorage.setItem(KUNCI, nyala ? "nyala" : "mati");

/** Peramban baru mengizinkan suara setelah layar pernah disentuh. */
export function siapkanNada(signal: AbortSignal) {
	window.addEventListener(
		"pointerdown",
		() => {
			konteks ??= new AudioContext();
			void konteks.resume();
		},
		{ once: true, signal },
	);
}

/** Mengembalikan false bila nadanya dimatikan atau belum boleh berbunyi. */
export async function bunyikanNada({ paksa = false } = {}) {
	try {
		if (!paksa && !nadaNyala()) return false;
		if (paksa) konteks ??= new AudioContext();
		if (!konteks) return false;
		const suara = konteks;
		if (paksa) await suara.resume();
		if (suara.state !== "running") return false;
		rekaman ??= fetch(NADA)
			.then((jawaban) => jawaban.arrayBuffer())
			.then((isi) => suara.decodeAudioData(isi));
		const sumber = suara.createBufferSource();
		sumber.buffer = await rekaman;
		sumber.connect(suara.destination);
		sumber.start();
		return true;
	} catch {
		rekaman = null;
		return false;
	}
}
