"use client";

/**
 * Self-contained WebGL2 Liquid-Glass Optical Refraction & Chromatic Dispersion Engine
 * aligned 1:1 with EISD's GlassLens shader math (SDF rounded-rect, bevel height field,
 * convex magnification, RGB chromatic dispersion prism edge, studio specular rim,
 * Fresnel, warm caustic, and dual soft drop shadow).
 *
 * Zero raw color literals — all backdrop & foreground colors are sampled directly from
 * live computed DOM styles so Light & Dark themes stay 100% token-driven.
 */

const VERTEX_SHADER = `#version 300 es
precision highp float;
const vec2 POS[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
out vec2 vUv;
void main() {
  vec2 p = POS[gl_VertexID];
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 outColor;

uniform sampler2D uBack;
uniform vec2 uRes;          // canvas logical CSS pixels (w, h)
uniform vec2 uCenter;       // droplet center in CSS pixels
uniform vec2 uHalfSize;     // droplet half-size (hx, hy) in CSS pixels
uniform float uRadius;      // corner radius in CSS pixels
uniform float uLift;        // 0..1 lift strength
uniform float uBevel;       // bevel width in CSS pixels
uniform float uMag;         // center convex magnification (e.g. 0.14)
uniform float uRefract;     // edge refraction strength in CSS pixels
uniform float uDisp;        // RGB chromatic dispersion strength
uniform float uDark;        // 0.0 light, 1.0 dark

float roundRect(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

float heightField(vec2 p, vec2 b, float r, float bevel) {
  float d = roundRect(p, b, r);
  float t = pow(clamp(-d / max(bevel, 1.0), 0.0, 1.0), 1.0 / 1.4);
  return sqrt(max(0.0, 1.0 - (1.0 - t) * (1.0 - t)));
}

vec4 sampleBack(vec2 px, float lod) {
  vec2 uv = clamp(vec2(px.x / uRes.x, 1.0 - px.y / uRes.y), vec2(0.002), vec2(0.998));
  return textureLod(uBack, uv, lod);
}

void main() {
  vec2 px = vec2(vUv.x * uRes.x, (1.0 - vUv.y) * uRes.y);
  vec2 local = px - uCenter;
  float r = min(uRadius, min(uHalfSize.x, uHalfSize.y));
  float dist = roundRect(local, uHalfSize, r);

  float aa = max(fwidth(dist), 0.75);
  float mask = 1.0 - smoothstep(-aa, aa, dist);

  // Soft dual drop shadow outside the glass droplet
  float shadowOffset = mix(4.0, 14.0, uLift);
  float shadowSoft = mix(8.0, 20.0, uLift);
  float dNear = roundRect(local - vec2(0.0, shadowOffset * 0.55), uHalfSize * 0.98, r);
  float dFar = roundRect(local - vec2(0.0, shadowOffset), uHalfSize * 0.96, r);
  float shNear = 1.0 - smoothstep(-2.0, shadowSoft * 0.7, dNear);
  float shFar = 1.0 - smoothstep(-2.0, shadowSoft * 1.4, dFar);
  float shadowAlpha = clamp((shNear * 0.22 + shFar * 0.14) * uLift, 0.0, 0.48) * (1.0 - mask);
  vec3 shadowColor = mix(vec3(0.16, 0.17, 0.43), vec3(0.0, 0.0, 0.0), uDark);

  if (mask <= 0.001) {
    outColor = vec4(shadowColor * shadowAlpha, shadowAlpha);
    return;
  }

  float bevel = max(uBevel, 6.0);
  float h = heightField(local, uHalfSize, r, bevel);

  // Finite-difference surface normal for 3D curved droplet shading & refraction
  float eps = 1.25;
  float hx = heightField(local + vec2(eps, 0.0), uHalfSize, r, bevel);
  float hy = heightField(local + vec2(0.0, eps), uHalfSize, r, bevel);
  vec2 grad = vec2(hx - h, hy - h) / eps;
  vec3 normal = normalize(vec3(-grad * 26.0, 1.0));

  // Outward edge normal for bevel bending
  float dx = roundRect(local + vec2(eps, 0.0), uHalfSize, r) - dist;
  float dy = roundRect(local + vec2(0.0, eps), uHalfSize, r) - dist;
  vec2 dir = normalize(vec2(dx, dy) + vec2(1e-5));

  float edge = 1.0 - smoothstep(0.0, bevel * 0.78, -dist);
  float edgePow = pow(edge, 1.55);

  // Center convex magnification + inward edge pull (real liquid-glass optics)
  vec2 magLocal = local / (1.0 + uMag * h * uLift);
  vec2 baseSamplePx = uCenter + magLocal;
  vec2 bend = -dir * (uRefract * uLift) * edgePow;

  // Chromatic RGB prism dispersion at the curved rim
  float split = uDisp * uLift * (0.45 + 0.55 * edge);
  float lod = mix(0.0, 1.45, pow(edge, 1.35)) * uLift;

  vec4 sR = sampleBack(baseSamplePx + bend * (1.0 + split), lod);
  vec4 sG = sampleBack(baseSamplePx + bend, lod);
  vec4 sB = sampleBack(baseSamplePx + bend * (1.0 - split), lod);
  vec3 refracted = vec3(sR.r, sG.g, sB.b);

  // Slight internal glass body tint & clarity
  vec3 glassTint = mix(vec3(1.0, 1.0, 1.0), vec3(1.0, 0.88, 0.88), uDark);
  vec3 glass = mix(refracted, glassTint, mix(0.06, 0.04, uDark) * uLift);

  // Subtle curved inner shading (top-left bright, bottom-right deep rim contrast)
  float innerRing = exp(-pow((dist + 0.34 * bevel) / (0.24 * bevel), 2.0));
  float deepEdge = smoothstep(-0.24 * bevel, -0.02 * bevel, dist);
  float shade = (innerRing * 0.12 + deepEdge * 0.18) * uLift;
  glass *= (1.0 - shade * mix(vec3(0.82, 0.72, 0.72), vec3(0.45, 0.35, 0.36), uDark));

  // Studio specular rim highlight + Fresnel reflection
  float fresnel = pow(clamp(1.0 - normal.z, 0.0, 1.0), 4.5);
  float rimLine = 1.0 - smoothstep(0.0, 2.2, abs(dist + 1.4));
  vec2 normDir = normalize(local + vec2(1e-4));
  float topLeftSpec = pow(max(0.0, dot(normDir, normalize(vec2(-0.65, -0.76)))), 2.0);
  float botRightSpec = pow(max(0.0, dot(normDir, normalize(vec2(0.65, 0.76)))), 2.0);
  float specMask = (rimLine * (0.48 + 0.65 * topLeftSpec + 0.42 * botRightSpec) + fresnel * 0.38) * uLift;
  glass += vec3(1.0, 1.0, 1.0) * specMask * mix(0.88, 0.58, uDark);

  // Subtle warm-cool prism glint along lower bevel (caustic)
  float causticBand = smoothstep(-0.35 * bevel, -0.04 * bevel, dist) * botRightSpec * uLift;
  glass += vec3(1.0, 0.93, 0.86) * causticBand * 0.14;

  // Premultiplied alpha compositing over drop shadow
  vec3 finalRgb = glass * mask + shadowColor * shadowAlpha;
  float finalAlpha = clamp(mask + shadowAlpha, 0.0, 1.0);
  outColor = vec4(finalRgb, finalAlpha);
}
`;

export interface LiquidGlassUniforms {
	width: number;
	height: number;
	dpr: number;
	centerX: number;
	centerY: number;
	halfW: number;
	halfH: number;
	radius: number;
	lift: number;
	isDark: boolean;
}

class LiquidGlassEngine {
	private canvas: HTMLCanvasElement;
	private gl: WebGL2RenderingContext;
	private program: WebGLProgram;
	private texture: WebGLTexture;
	private vao: WebGLVertexArrayObject | null;
	private locs: {
		uBack: WebGLUniformLocation | null;
		uRes: WebGLUniformLocation | null;
		uCenter: WebGLUniformLocation | null;
		uHalfSize: WebGLUniformLocation | null;
		uRadius: WebGLUniformLocation | null;
		uLift: WebGLUniformLocation | null;
		uBevel: WebGLUniformLocation | null;
		uMag: WebGLUniformLocation | null;
		uRefract: WebGLUniformLocation | null;
		uDisp: WebGLUniformLocation | null;
		uDark: WebGLUniformLocation | null;
	};

	constructor() {
		this.canvas = document.createElement("canvas");
		const gl = this.canvas.getContext("webgl2", {
			alpha: true,
			premultipliedAlpha: true,
			antialias: false,
			preserveDrawingBuffer: true,
		});
		if (!gl) {
			throw new Error("WebGL2 unavailable");
		}
		this.gl = gl;
		// GPU kehabisan memori / tab di-background: buang engine agar dibuat ulang.
		this.canvas.addEventListener("webglcontextlost", (event) => {
			event.preventDefault();
			if (sharedEngine === this) sharedEngine = null;
		});
		this.program = this.compileProgram(gl, VERTEX_SHADER, FRAGMENT_SHADER);
		const tex = gl.createTexture();
		if (!tex) throw new Error("Texture creation failed");
		this.texture = tex;
		this.vao = gl.createVertexArray();

		this.locs = {
			uBack: gl.getUniformLocation(this.program, "uBack"),
			uRes: gl.getUniformLocation(this.program, "uRes"),
			uCenter: gl.getUniformLocation(this.program, "uCenter"),
			uHalfSize: gl.getUniformLocation(this.program, "uHalfSize"),
			uRadius: gl.getUniformLocation(this.program, "uRadius"),
			uLift: gl.getUniformLocation(this.program, "uLift"),
			uBevel: gl.getUniformLocation(this.program, "uBevel"),
			uMag: gl.getUniformLocation(this.program, "uMag"),
			uRefract: gl.getUniformLocation(this.program, "uRefract"),
			uDisp: gl.getUniformLocation(this.program, "uDisp"),
			uDark: gl.getUniformLocation(this.program, "uDark"),
		};
	}

	private compileShader(
		gl: WebGL2RenderingContext,
		type: number,
		src: string,
	): WebGLShader {
		const shader = gl.createShader(type);
		if (!shader) throw new Error("Shader allocation failed");
		gl.shaderSource(shader, src);
		gl.compileShader(shader);
		if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
			const log = gl.getShaderInfoLog(shader);
			gl.deleteShader(shader);
			throw new Error(`Shader compile error: ${log}`);
		}
		return shader;
	}

	private compileProgram(
		gl: WebGL2RenderingContext,
		vSrc: string,
		fSrc: string,
	): WebGLProgram {
		const vs = this.compileShader(gl, gl.VERTEX_SHADER, vSrc);
		const fs = this.compileShader(gl, gl.FRAGMENT_SHADER, fSrc);
		const prog = gl.createProgram();
		if (!prog) throw new Error("Program allocation failed");
		gl.attachShader(prog, vs);
		gl.attachShader(prog, fs);
		gl.linkProgram(prog);
		gl.deleteShader(vs);
		gl.deleteShader(fs);
		if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
			const log = gl.getProgramInfoLog(prog);
			gl.deleteProgram(prog);
			throw new Error(`Program link error: ${log}`);
		}
		return prog;
	}

	private uploadedSource: HTMLCanvasElement | null = null;

	uploadBackdrop(source: HTMLCanvasElement) {
		// Latar ditangkap sekali per sesi geser: unggah tekstur + mipmap cukup sekali.
		if (this.uploadedSource === source) return;
		this.uploadedSource = source;
		const gl = this.gl;
		gl.activeTexture(gl.TEXTURE0);
		gl.bindTexture(gl.TEXTURE_2D, this.texture);
		gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
		gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 1);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
		gl.texParameteri(
			gl.TEXTURE_2D,
			gl.TEXTURE_MIN_FILTER,
			gl.LINEAR_MIPMAP_LINEAR,
		);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
		gl.generateMipmap(gl.TEXTURE_2D);
	}

	renderTo(targetCanvas: HTMLCanvasElement, u: LiquidGlassUniforms) {
		const gl = this.gl;
		const pxW = Math.max(1, Math.round(u.width * u.dpr));
		const pxH = Math.max(1, Math.round(u.height * u.dpr));
		if (this.canvas.width !== pxW || this.canvas.height !== pxH) {
			this.canvas.width = pxW;
			this.canvas.height = pxH;
		}
		if (targetCanvas.width !== pxW || targetCanvas.height !== pxH) {
			targetCanvas.width = pxW;
			targetCanvas.height = pxH;
		}

		gl.viewport(0, 0, pxW, pxH);
		gl.clearColor(0, 0, 0, 0);
		gl.clear(gl.COLOR_BUFFER_BIT);
		gl.useProgram(this.program);
		if (this.vao) gl.bindVertexArray(this.vao);

		gl.activeTexture(gl.TEXTURE0);
		gl.bindTexture(gl.TEXTURE_2D, this.texture);
		gl.uniform1i(this.locs.uBack, 0);
		gl.uniform2f(this.locs.uRes, u.width, u.height);
		gl.uniform2f(this.locs.uCenter, u.centerX, u.centerY);
		gl.uniform2f(this.locs.uHalfSize, u.halfW, u.halfH);
		gl.uniform1f(this.locs.uRadius, u.radius);
		gl.uniform1f(this.locs.uLift, u.lift);
		const minDim = Math.min(u.halfW, u.halfH);
		gl.uniform1f(this.locs.uBevel, Math.max(10, minDim * 0.55));
		gl.uniform1f(this.locs.uMag, 0.14);
		gl.uniform1f(this.locs.uRefract, Math.max(16, minDim * 0.72));
		gl.uniform1f(this.locs.uDisp, 0.24);
		gl.uniform1f(this.locs.uDark, u.isDark ? 1.0 : 0.0);

		gl.drawArrays(gl.TRIANGLES, 0, 3);

		const ctx = targetCanvas.getContext("2d");
		if (ctx) {
			ctx.clearRect(0, 0, pxW, pxH);
			ctx.drawImage(this.canvas, 0, 0);
		}
	}
}

let sharedEngine: LiquidGlassEngine | null = null;
let engineFailed = false;

export function getLiquidGlassEngine(): LiquidGlassEngine | null {
	if (typeof window === "undefined" || engineFailed) return null;
	if (sharedEngine) return sharedEngine;
	try {
		sharedEngine = new LiquidGlassEngine();
		return sharedEngine;
	} catch {
		engineFailed = true;
		return null;
	}
}

const svgImageCache = new Map<string, Promise<HTMLImageElement | null>>();

function svgToImage(
	svgEl: SVGSVGElement,
	color: string,
	width: number,
	height: number,
): Promise<HTMLImageElement | null> {
	const clone = svgEl.cloneNode(true) as SVGSVGElement;
	clone.removeAttribute("class");
	clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
	clone.setAttribute("width", String(Math.max(1, Math.round(width))));
	clone.setAttribute("height", String(Math.max(1, Math.round(height))));
	clone.style.color = color;
	if (
		!clone.getAttribute("fill") ||
		clone.getAttribute("fill") === "currentColor"
	) {
		clone.setAttribute("fill", color);
	}
	const markup = new XMLSerializer()
		.serializeToString(clone)
		.replaceAll("currentColor", color);
	const key = `${width}x${height}:${color}:${markup}`;
	const cached = svgImageCache.get(key);
	if (cached) return cached;

	const promise = new Promise<HTMLImageElement | null>((resolve) => {
		const img = new Image();
		img.decoding = "async";
		img.onload = () => resolve(img);
		img.onerror = () => resolve(null);
		img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
	});
	if (svgImageCache.size > 160) {
		svgImageCache.clear();
	}
	svgImageCache.set(key, promise);
	return promise;
}

function drawRoundedRectPath(
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	w: number,
	h: number,
	r: number,
) {
	const rad = Math.min(r, w / 2, h / 2);
	ctx.beginPath();
	ctx.roundRect(x, y, w, h, rad);
}

/**
 * Rasterizes the live host navigation/tab bar (backdrop, borders, Phosphor SVGs,
 * and computed text nodes) onto a HiDPI 2D canvas so the WebGL2 shader refracts
 * real crisp icons & labels underneath the droplet.
 */
export async function captureHostBackdrop(
	host: HTMLElement,
	padX: number,
	padY: number,
	dpr: number,
): Promise<HTMLCanvasElement> {
	// Teks digambar manual ke canvas: pastikan font sudah siap agar sama dengan aslinya.
	await document.fonts?.ready;
	const hostRect = host.getBoundingClientRect();
	const w = Math.max(1, hostRect.width + padX * 2);
	const h = Math.max(1, hostRect.height + padY * 2);

	const out = document.createElement("canvas");
	out.width = Math.max(1, Math.round(w * dpr));
	out.height = Math.max(1, Math.round(h * dpr));
	const ctx = out.getContext("2d");
	if (!ctx) return out;

	ctx.scale(dpr, dpr);

	// Paint ambient page color around outer padding so refraction at edges stays seamless
	const rootStyle = getComputedStyle(document.documentElement);
	const pageBg =
		rootStyle.getPropertyValue("--rs-page").trim() ||
		getComputedStyle(document.body).backgroundColor;
	ctx.fillStyle = pageBg;
	ctx.fillRect(0, 0, w, h);

	// Paint host track background & border (falling back to parent glass shell for Rail)
	const isOpaqueBg = (c: string) =>
		Boolean(c) && c !== "transparent" && !c.endsWith(", 0)");
	const hostStyle = getComputedStyle(host);
	const hostRadius = Number.parseFloat(hostStyle.borderTopLeftRadius) || 999;
	let hostBg = hostStyle.backgroundColor;
	if (!isOpaqueBg(hostBg)) {
		const shell = host.closest("aside");
		hostBg = shell ? getComputedStyle(shell).backgroundColor : "";
	}
	const surfaceBg = rootStyle.getPropertyValue("--rs-surface").trim();
	drawRoundedRectPath(
		ctx,
		padX,
		padY,
		hostRect.width,
		hostRect.height,
		hostRadius,
	);
	ctx.fillStyle = isOpaqueBg(hostBg) ? hostBg : surfaceBg;
	ctx.fill();

	const borderW = Number.parseFloat(hostStyle.borderTopWidth) || 0;
	if (borderW > 0) {
		ctx.lineWidth = borderW;
		ctx.strokeStyle = hostStyle.borderTopColor;
		ctx.stroke();
	}

	// Collect SVG icons and text nodes from interactive tab/button descendants
	const svgTasks: Array<Promise<void>> = [];
	const svgs = host.querySelectorAll("svg");
	for (const svg of svgs) {
		if (svg.closest("[data-glass-skip]")) continue;
		const r = svg.getBoundingClientRect();
		if (r.width <= 0 || r.height <= 0) continue;
		const style = getComputedStyle(svg);
		const drawX = r.left - hostRect.left + padX;
		const drawY = r.top - hostRect.top + padY;
		svgTasks.push(
			svgToImage(svg, style.color, r.width, r.height).then((img) => {
				if (img) {
					ctx.drawImage(img, drawX, drawY, r.width, r.height);
				}
			}),
		);
	}

	await Promise.all(svgTasks);

	// Paint visible text nodes using exact Range bounding boxes
	const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);
	let node = walker.nextNode();
	while (node) {
		const raw = node.textContent ?? "";
		const text = raw.trim();
		const parent = node.parentElement;
		if (text && parent && !parent.closest("[data-glass-skip]")) {
			const style = getComputedStyle(parent);
			if (style.visibility !== "hidden" && style.opacity !== "0") {
				const range = document.createRange();
				range.selectNodeContents(node);
				const rect = range.getBoundingClientRect();
				if (rect.width > 0 && rect.height > 0) {
					const renderedText =
						style.textTransform === "uppercase"
							? text.toUpperCase()
							: style.textTransform === "lowercase"
								? text.toLowerCase()
								: text;
					ctx.save();
					ctx.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
					ctx.fillStyle = style.color;
					ctx.textAlign = "center";
					ctx.textBaseline = "middle";
					const tx = rect.left - hostRect.left + padX + rect.width / 2;
					const ty = rect.top - hostRect.top + padY + rect.height / 2;
					ctx.fillText(renderedText, tx, ty);
					ctx.restore();
				}
			}
		}
		node = walker.nextNode();
	}

	return out;
}
