// On-device video compression for evidence uploads, using only built-in browser
// APIs (no extra bundle): the video is played into a downscaled canvas and
// re-recorded with MediaRecorder at a low bitrate. Processing runs at playback
// speed, so the caller caps the duration. Server-side checks still decide
// acceptance of the resulting bytes.

export type VideoCompressOptions = {
	/** Longest output edge in pixels (480p keeps evidence readable and light). */
	maxEdge?: number;
	videoBitsPerSecond?: number;
	audioBitsPerSecond?: number;
	frameRate?: number;
	/** Reject sources longer than this many seconds. */
	maxSeconds: number;
	/** Upper bound for the uploaded file, compressed or original fallback. */
	maxBytes: number;
	/** Original types the server accepts when compression is unavailable. */
	acceptedTypes: readonly string[];
	onProgress?: (ratio: number) => void;
};

export class VideoCompressError extends Error {
	constructor(message: string) {
		super(message);
		this.name = "VideoCompressError";
	}
}

/** MP4 first: MediaRecorder MP4 starts with its moov box, so playback can begin immediately. */
const recorderTypes = [
	"video/mp4;codecs=avc1.42E01E,mp4a.40.2",
	"video/mp4;codecs=avc1",
	"video/mp4",
	"video/webm;codecs=vp9,opus",
	"video/webm;codecs=vp8,opus",
	"video/webm",
];

function pickRecorderType() {
	if (typeof MediaRecorder === "undefined") return null;
	return (
		recorderTypes.find((type) => MediaRecorder.isTypeSupported(type)) ?? null
	);
}

function loadMetadata(video: HTMLVideoElement) {
	return new Promise<void>((resolve, reject) => {
		video.onloadedmetadata = () => resolve();
		video.onerror = () =>
			reject(
				new VideoCompressError("Video tidak bisa dibaca. Pilih file lain."),
			);
	});
}

function originalFallback(file: File, options: VideoCompressOptions) {
	if (
		options.acceptedTypes.includes(file.type) &&
		file.size <= options.maxBytes
	)
		return { blob: file as Blob, contentType: file.type, compressed: false };
	throw new VideoCompressError(
		`Browser ini tidak bisa mengompres video dan ukuran video melebihi ${Math.round(options.maxBytes / 1024 / 1024)} MB. Rekam ulang dengan durasi lebih pendek atau resolusi lebih rendah.`,
	);
}

export async function compressVideoForUpload(
	file: File,
	options: VideoCompressOptions,
): Promise<{ blob: Blob; contentType: string; compressed: boolean }> {
	const {
		maxEdge = 854,
		videoBitsPerSecond = 600_000,
		audioBitsPerSecond = 48_000,
		frameRate = 24,
		maxSeconds,
		onProgress,
	} = options;
	const sourceUrl = URL.createObjectURL(file);
	const video = document.createElement("video");
	video.preload = "auto";
	video.playsInline = true;
	video.src = sourceUrl;
	let audioContext: AudioContext | null = null;
	try {
		await loadMetadata(video);
		const duration = Number.isFinite(video.duration) ? video.duration : null;
		if (duration !== null && duration > maxSeconds + 0.5)
			throw new VideoCompressError(
				`Durasi video maksimal ${maxSeconds} detik. Potong video terlebih dahulu.`,
			);

		const recorderType = pickRecorderType();
		const canvas = document.createElement("canvas");
		if (
			!recorderType ||
			typeof canvas.captureStream !== "function" ||
			!video.videoWidth ||
			!video.videoHeight
		)
			return originalFallback(file, options);

		const scale = Math.min(
			1,
			maxEdge / Math.max(video.videoWidth, video.videoHeight),
		);
		// Even dimensions keep H.264 encoders happy.
		canvas.width = Math.max(2, Math.round((video.videoWidth * scale) / 2) * 2);
		canvas.height = Math.max(
			2,
			Math.round((video.videoHeight * scale) / 2) * 2,
		);
		const context = canvas.getContext("2d", { alpha: false });
		if (!context) return originalFallback(file, options);

		const stream = canvas.captureStream(frameRate);
		// Route the soundtrack into the recording only (not to the speakers).
		try {
			audioContext = new AudioContext();
			const source = audioContext.createMediaElementSource(video);
			const destination = audioContext.createMediaStreamDestination();
			source.connect(destination);
			for (const track of destination.stream.getAudioTracks())
				stream.addTrack(track);
		} catch {
			audioContext = null;
			video.muted = true;
		}

		const recorder = new MediaRecorder(stream, {
			mimeType: recorderType,
			videoBitsPerSecond,
			audioBitsPerSecond,
		});
		const chunks: Blob[] = [];
		recorder.ondataavailable = (event) => {
			if (event.data.size > 0) chunks.push(event.data);
		};
		const stopped = new Promise<void>((resolve) => {
			recorder.onstop = () => resolve();
		});

		let drawing = true;
		const draw = () => {
			if (!drawing) return;
			context.drawImage(video, 0, 0, canvas.width, canvas.height);
			const total = duration ?? maxSeconds;
			onProgress?.(Math.min(0.99, video.currentTime / total));
			if (video.currentTime >= maxSeconds) video.pause();
			if ("requestVideoFrameCallback" in video)
				video.requestVideoFrameCallback(draw);
			else requestAnimationFrame(draw);
		};

		const finished = new Promise<void>((resolve) => {
			video.onended = () => resolve();
			video.onpause = () => resolve();
		});
		await audioContext?.resume().catch(() => undefined);
		context.drawImage(video, 0, 0, canvas.width, canvas.height);
		recorder.start(1000);
		try {
			await video.play();
		} catch {
			// Autoplay with sound can be refused; record silently instead.
			video.muted = true;
			await video.play().catch(() => {
				throw new VideoCompressError(
					"Video tidak bisa diproses di browser ini. Pilih file lain.",
				);
			});
		}
		draw();
		await finished;
		drawing = false;
		recorder.stop();
		await stopped;
		for (const track of stream.getTracks()) track.stop();

		const contentType = recorderType.split(";")[0] ?? "video/webm";
		const blob = new Blob(chunks, { type: contentType });
		onProgress?.(1);
		if (blob.size === 0) return originalFallback(file, options);
		// Never upload something larger than an acceptable original.
		if (
			blob.size >= file.size &&
			options.acceptedTypes.includes(file.type) &&
			file.size <= options.maxBytes
		)
			return { blob: file, contentType: file.type, compressed: false };
		if (blob.size > options.maxBytes)
			throw new VideoCompressError(
				"Video masih terlalu besar setelah dikompresi. Gunakan durasi lebih pendek.",
			);
		return { blob, contentType, compressed: true };
	} finally {
		video.pause();
		video.removeAttribute("src");
		video.load();
		URL.revokeObjectURL(sourceUrl);
		await audioContext?.close().catch(() => undefined);
	}
}
