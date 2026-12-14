import { expect, test } from "bun:test";
import { cmsCreateActivitySchema } from "./cms.contracts";
import { projectPublicEventDetail } from "./cms-activities";
import {
	buildTrustedYouTubeEmbedUrl,
	CMS_MAX_VIDEO_BYTES,
	inspectMp4HeaderBytes,
	parseYouTubeVideoId,
	UploadedVideoValidationError,
} from "./cms-video";

function makeSyntheticMp4Header(options: {
	brand?: string;
	durationSeconds?: number;
	timescale?: number;
	faststart?: boolean;
}) {
	const brand = options.brand ?? "isom";
	const timescale = options.timescale ?? 1000;
	const duration = (options.durationSeconds ?? 60) * timescale;
	const faststart = options.faststart ?? true;

	// ftyp box (20 bytes): size(4) + "ftyp"(4) + major(4) + minor(4) + compat(4)
	const ftyp = new Uint8Array(20);
	const ftypView = new DataView(ftyp.buffer);
	ftypView.setUint32(0, 20);
	ftyp.set([0x66, 0x74, 0x79, 0x70], 4); // ftyp
	for (let i = 0; i < 4; i++) ftyp[8 + i] = brand.charCodeAt(i);
	for (let i = 0; i < 4; i++) ftyp[16 + i] = "mp42".charCodeAt(i);

	if (!faststart) {
		const mdat = new Uint8Array(16);
		new DataView(mdat.buffer).setUint32(0, 16);
		mdat.set([0x6d, 0x64, 0x61, 0x74], 4); // mdat
		const out = new Uint8Array(ftyp.length + mdat.length);
		out.set(ftyp, 0);
		out.set(mdat, ftyp.length);
		return out;
	}

	// mvhd v0 box (28 bytes): header(8) + version/flags(4) + creation(4) + mod(4) + timescale(4) + duration(4)
	const mvhd = new Uint8Array(28);
	const mvhdView = new DataView(mvhd.buffer);
	mvhdView.setUint32(0, 28);
	mvhd.set([0x6d, 0x76, 0x68, 0x64], 4); // mvhd
	mvhdView.setUint32(8, 0); // version 0
	mvhdView.setUint32(20, timescale);
	mvhdView.setUint32(24, duration);

	// moov box (8 + 28 = 36 bytes)
	const moov = new Uint8Array(8 + mvhd.length);
	new DataView(moov.buffer).setUint32(0, moov.length);
	moov.set([0x6d, 0x6f, 0x6f, 0x76], 4); // moov
	moov.set(mvhd, 8);

	const out = new Uint8Array(ftyp.length + moov.length);
	out.set(ftyp, 0);
	out.set(moov, ftyp.length);
	return out;
}

test("YouTube URL parser accepts watch, youtu.be, and Shorts and rejects unsafe/lookalike inputs", () => {
	expect(
		parseYouTubeVideoId("https://www.youtube.com/watch?v=dQw4w9WgXcQ"),
	).toBe("dQw4w9WgXcQ");
	expect(parseYouTubeVideoId("https://youtu.be/dQw4w9WgXcQ?si=tracking")).toBe(
		"dQw4w9WgXcQ",
	);
	expect(
		parseYouTubeVideoId("https://www.youtube.com/shorts/dQw4w9WgXcQ"),
	).toBe("dQw4w9WgXcQ");
	expect(buildTrustedYouTubeEmbedUrl("dQw4w9WgXcQ")).toBe(
		"https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0&modestbranding=1",
	);

	for (const unsafe of [
		"<iframe src='https://youtube.com/embed/dQw4w9WgXcQ'></iframe>",
		"javascript:alert(1)",
		"https://evil-youtube.com/watch?v=dQw4w9WgXcQ",
		"https://youtube.com.evil.tld/watch?v=dQw4w9WgXcQ",
		"https://vimeo.com/123456789",
		"https://user:pass@www.youtube.com/watch?v=dQw4w9WgXcQ",
		"https://www.youtube.com/watch?v=too-short",
		"https://youtu.be/dQw4w9WgXcQ/extra",
	]) {
		expect(parseYouTubeVideoId(unsafe)).toBeNull();
	}
});

test("MP4 header inspector validates ftyp container, size, duration, and rejects spoofed files", () => {
	const valid = makeSyntheticMp4Header({ durationSeconds: 95 });
	expect(inspectMp4HeaderBytes(valid, 10 * 1024 * 1024)).toEqual({
		contentType: "video/mp4",
		sizeBytes: 10 * 1024 * 1024,
		durationSeconds: 95,
		faststart: true,
	});

	const nonFaststart = makeSyntheticMp4Header({ faststart: false });
	// Duration cannot be read, so the 5-minute limit cannot be enforced.
	expect(() => inspectMp4HeaderBytes(nonFaststart, 5 * 1024 * 1024)).toThrow(
		"CMS_VIDEO_NOT_FASTSTART",
	);

	// Exceeds 100 MB limit
	expect(() => inspectMp4HeaderBytes(valid, CMS_MAX_VIDEO_BYTES + 1)).toThrow(
		UploadedVideoValidationError,
	);

	// Exceeds 5-minute (300s) duration limit
	const tooLong = makeSyntheticMp4Header({ durationSeconds: 301 });
	expect(() => inspectMp4HeaderBytes(tooLong, 5 * 1024 * 1024)).toThrow(
		UploadedVideoValidationError,
	);

	// Spoofed text/HTML file masquerading as .mp4
	const spoofed = new TextEncoder().encode("<html>not a video</html>");
	expect(() => inspectMp4HeaderBytes(spoofed, spoofed.byteLength)).toThrow(
		UploadedVideoValidationError,
	);
});

test("activity schema enforces max 3 videos and rejects unsafe YouTube links", () => {
	const base = {
		title: "Kegiatan Video",
		summary: null,
		startsAt: "2026-12-15T19:00:00+07:00",
		description: "Deskripsi",
		media: [],
	};
	const yt = {
		sourceKind: "YOUTUBE_VIDEO" as const,
		youtubeUrl: "https://youtu.be/dQw4w9WgXcQ",
		title: "Aftermovie",
		caption: null,
		posterMediaId: null,
	};
	expect(
		cmsCreateActivitySchema.safeParse({ ...base, videos: [yt, yt, yt] })
			.success,
	).toBe(true);
	expect(
		cmsCreateActivitySchema.safeParse({ ...base, videos: [yt, yt, yt, yt] })
			.success,
	).toBe(false);
	expect(
		cmsCreateActivitySchema.safeParse({
			...base,
			videos: [{ ...yt, youtubeUrl: "<script>alert(1)</script>" }],
		}).success,
	).toBe(false);
});

test("public event detail mixes images, YouTube, and HTTP_RANGE uploaded videos in order", () => {
	const startsAt = new Date("2026-12-15T12:00:00.000Z");
	const cover = {
		url: "https://cdn.example.com/cms/cover.jpg",
		alt: "Cover",
		width: 1600,
		height: 900,
	};
	const detail = projectPublicEventDetail(
		{
			slug: "makrab-2026",
			title: "Makrab",
			summary: null,
			startsAt,
			body: "Deskripsi",
		},
		[cover],
		[
			{
				kind: "YOUTUBE_VIDEO",
				youtubeId: "dQw4w9WgXcQ",
				title: "Aftermovie",
				caption: null,
				poster: null,
			},
			{
				kind: "UPLOADED_VIDEO",
				playback: {
					method: "HTTP_RANGE",
					url: "https://cdn.example.com/cms/video.mp4",
					contentType: "video/mp4",
					width: null,
					height: null,
					durationSeconds: 95,
				},
				title: "Clip",
				caption: null,
				poster: null,
			},
		],
	);
	expect(detail.media.map((m) => [m.kind, m.sortOrder])).toEqual([
		["IMAGE", 0],
		["YOUTUBE_VIDEO", 1],
		["UPLOADED_VIDEO", 2],
	]);
});
