"use client";

import { Input } from "@resora/ui/components/input";
import { Label } from "@resora/ui/components/label";
import { Eye, EyeOff } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { ModeToggle } from "@/components/mode-toggle";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { clearClientCache } from "@/utils/trpc";
import { formatAppVersion } from "./app-version";

export default function LoginForm({
	expired = false,
	appVersion,
}: {
	expired?: boolean;
	appVersion?: string;
}) {
	const versionLabel = formatAppVersion(
		appVersion ?? process.env.NEXT_PUBLIC_APP_VERSION,
	);
	const [nim, setNim] = useState("");
	const [password, setPassword] = useState("");
	const [showPassword, setShowPassword] = useState(false);
	const [status, setStatus] = useState<"idle" | "processing" | "redirecting">(
		"idle",
	);
	const pending = status !== "idle";
	const submitting = useRef(false);

	return (
		<div className="relative flex min-h-dvh w-full flex-col bg-background lg:flex-row">
			{/* Desktop brand panel: soft coral tint. Mobile keeps its own header below. */}
			<aside className="relative hidden flex-col justify-between overflow-hidden bg-[#fff0f0] p-12 lg:flex lg:flex-1 xl:p-16 dark:bg-[#2a1d23]">
				<Link href="/" className="relative z-10 flex items-center gap-3">
					<Image
						src="/Logo-Teldorm.png"
						alt="Logo Telkom University Dormitory"
						width={937}
						height={1024}
						priority
						className="h-10 w-auto object-contain"
					/>
					<span className="font-extrabold text-foreground text-xl tracking-tight">
						RESORA<span className="text-[#ff6f6f]">.</span>
					</span>
				</Link>
				<div className="relative z-10 max-w-md">
					<h1 className="font-extrabold text-4xl text-foreground leading-tight tracking-tight">
						Kegiatan asrama,{" "}
						<span className="text-[#c03838] dark:text-[#ff8a8a]">
							tercatat dalam satu tempat
						</span>
						.
					</h1>
					<p className="mt-5 text-muted-foreground leading-relaxed">
						Sistem informasi dan presensi kegiatan asrama terpadu Asrama Putra &
						Putri Telkom University.
					</p>
				</div>
				<p className="relative z-10 text-muted-foreground text-sm">
					RESORA &copy; {new Date().getFullYear()} · Telkom University Dormitory
				</p>
				<svg
					aria-hidden="true"
					viewBox="0 0 400 400"
					className="pointer-events-none absolute -right-24 -bottom-24 size-[460px] text-[#ff6f6f] opacity-15"
				>
					<circle
						cx="200"
						cy="200"
						r="190"
						fill="none"
						stroke="currentColor"
						strokeWidth="2"
					/>
					<circle
						cx="200"
						cy="200"
						r="130"
						fill="none"
						stroke="currentColor"
						strokeWidth="2"
					/>
					<circle cx="200" cy="200" r="70" fill="currentColor" />
				</svg>
			</aside>

			{/* Right Column (Desktop) & Responsive Container (Mobile) */}
			<div className="relative flex min-h-dvh flex-1 flex-col justify-between overflow-x-hidden bg-background sm:justify-center lg:w-[420px] lg:flex-none lg:justify-center lg:px-12 xl:w-[480px] xl:px-16 2xl:w-[520px]">
				{/* Top-right mode toggle on desktop */}
				<div className="absolute top-6 right-6 z-30 hidden lg:block">
					<ModeToggle />
				</div>

				{/* Mobile-only Curved Wave Header (< lg) */}
				<div className="relative h-[210px] w-full shrink-0 overflow-hidden bg-gradient-to-br from-[#ef4444] via-[#dc2626] to-[#991b1b] lg:hidden">
					{/* Subtle diagonal stripes in mobile header */}
					<svg
						className="pointer-events-none absolute inset-0 h-full w-full opacity-15"
						preserveAspectRatio="none"
						viewBox="0 0 400 210"
						aria-hidden="true"
					>
						<g transform="rotate(-35 200 105)">
							<rect
								x="-100"
								y="-40"
								width="600"
								height="40"
								rx="20"
								fill="white"
								fillOpacity="0.12"
							/>
							<rect
								x="-150"
								y="20"
								width="700"
								height="60"
								rx="30"
								fill="white"
								fillOpacity="0.08"
							/>
							<rect
								x="-50"
								y="100"
								width="500"
								height="50"
								rx="25"
								fill="black"
								fillOpacity="0.15"
							/>
						</g>
					</svg>

					{/* SVG Organic Wave Shape at bottom */}
					<svg
						className="pointer-events-none absolute inset-0 h-full w-full"
						viewBox="0 0 400 210"
						preserveAspectRatio="none"
						aria-hidden="true"
					>
						<defs>
							<linearGradient
								id="mobileWaveGrad"
								x1="0%"
								y1="0%"
								x2="100%"
								y2="100%"
							>
								<stop offset="0%" stopColor="#ef4444" />
								<stop offset="50%" stopColor="#dc2626" />
								<stop offset="100%" stopColor="#991b1b" />
							</linearGradient>
						</defs>
						<path
							d="M 0,0 L 400,0 L 400,145 C 310,190 230,200 150,170 C 90,150 40,160 0,180 Z"
							fill="url(#mobileWaveGrad)"
						/>
					</svg>

					{/* Mobile Top Bar: Logo, Brand & Glassmorphic ModeToggle */}
					<div className="relative z-10 flex items-center justify-between px-6 pt-5">
						<Link href="/" className="flex items-center gap-2.5">
							<Image
								src="/Logo-Teldorm.png"
								alt="Logo Tel-U Dormitory"
								width={937}
								height={1024}
								priority
								className="h-8 w-auto object-contain"
							/>
							<div>
								<span className="font-extrabold text-base text-white leading-none tracking-tight">
									RESORA<span className="text-amber-300">.</span>
								</span>
								<p className="mt-0.5 font-medium text-[9px] text-white/80 leading-none">
									Tel-U Dormitory
								</p>
							</div>
						</Link>
						<div className="[&_button]:border-white/20 [&_button]:bg-white/20 [&_button]:text-white [&_button]:backdrop-blur-md [&_button]:hover:bg-white/30">
							<ModeToggle />
						</div>
					</div>

					{/* Mobile Greeting Title inside Wave - Spaced from top bar, closer to login card */}
					<div className="relative z-10 mt-7 px-6 pb-2 text-center">
						<p className="font-medium text-white/80 text-xs tracking-wide">
							Selamat Datang di
						</p>
						<h1 className="mt-0.5 font-black text-2xl text-white tracking-tight sm:text-3xl">
							RESORA Portal
						</h1>
					</div>
				</div>

				{/* Card Wrapper:
					- Mobile: Floating rounded card overlapping the wave (-mt-9 mx-4 p-6 shadow-xl bg-surface border border-border/80)
					- Desktop: Clean, flat, uncluttered, no border, no shadow (lg:m-0 lg:p-0 lg:border-none lg:shadow-none lg:bg-transparent)
				*/}
				<div className="relative z-20 -mt-9 mb-6 flex-1 px-4 sm:flex-none sm:px-6 lg:m-0 lg:flex-none lg:p-0">
					<div className="mx-auto w-full max-w-sm rounded-3xl border border-border/80 bg-surface p-6 shadow-xl backdrop-blur-xl sm:p-8 lg:rounded-2xl lg:border-border/60 lg:p-8 lg:shadow-sm">
						{/* Heading - Centered on mobile */}
						<div className="mb-6 text-center lg:text-left">
							<h2 className="font-bold text-2xl text-foreground tracking-tight sm:text-3xl">
								Login
							</h2>
							<p className="mt-1.5 text-muted-foreground text-xs leading-relaxed sm:text-sm">
								Masuk menggunakan akun RESORA Senior Resident Anda
							</p>
						</div>

						{expired && (
							<div
								role="status"
								className="mb-5 rounded-xl border border-border bg-muted/60 p-3 text-center text-muted-foreground text-xs"
							>
								Sesi Anda telah berakhir. Silakan masuk kembali.
							</div>
						)}

						<form
							method="post"
							className="space-y-4 sm:space-y-5"
							onSubmit={async (event) => {
								event.preventDefault();
								if (submitting.current) return;
								submitting.current = true;
								setStatus("processing");
								let redirecting = false;
								try {
									const result = await authClient.signIn.username({
										username: nim,
										password,
									});
									if (result.error) {
										toast.error(
											result.error.code === "SR_TENURE_EXPIRED"
												? "maaf periode jabatan anda telah purna"
												: result.error.code === "SR_TENURE_NOT_ACTIVE"
													? "Periode jabatan Anda belum aktif. Hubungi administrator."
													: result.error.code === "DT_MEMBERSHIP_EXPIRED"
														? "Masa keanggotaan Dorm Team Anda telah berakhir."
														: result.error.code === "DT_MEMBERSHIP_NOT_ACTIVE"
															? "Keanggotaan Dorm Team Anda belum aktif. Hubungi Departemen Adaptif."
															: result.error.code === "DT_MEMBERSHIP_INACTIVE"
																? "Akun Dorm Team Anda tidak aktif. Hubungi Departemen Adaptif."
																: result.error.status === 429
																	? "Terlalu banyak percobaan. Tunggu satu menit sebelum mencoba kembali."
																	: result.error.status >= 500
																		? "Layanan masuk sedang tidak tersedia. Silakan coba kembali."
																		: "NIM / username atau password tidak valid.",
										);
										return;
									}
									clearClientCache();
									setStatus("redirecting");
									window.location.replace("/dashboard");
									redirecting = true;
								} catch {
									toast.error(
										"Tidak dapat menghubungi layanan masuk. Silakan coba kembali.",
									);
								} finally {
									if (!redirecting) {
										submitting.current = false;
										setStatus("idle");
									}
								}
							}}
						>
							{/* Username Field */}
							<div className="space-y-1.5 text-left">
								<Label
									htmlFor="nim"
									className="font-semibold text-foreground text-xs sm:text-sm"
								>
									Username
								</Label>
								<Input
									id="nim"
									name="username"
									type="text"
									autoComplete="username"
									required
									placeholder="NIM / Username"
									value={nim}
									onChange={(e) => setNim(e.target.value)}
									disabled={pending}
									className="h-11 w-full rounded-xl border border-input bg-surface px-3 text-sm transition-colors focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
								/>
							</div>

							{/* Password Field */}
							<div className="space-y-1.5 text-left">
								<Label
									htmlFor="password"
									className="font-semibold text-foreground text-xs sm:text-sm"
								>
									Password
								</Label>
								<div className="relative">
									<Input
										id="password"
										name="password"
										type={showPassword ? "text" : "password"}
										autoComplete="current-password"
										required
										placeholder="••••••••••••"
										value={password}
										onChange={(e) => setPassword(e.target.value)}
										disabled={pending}
										className="h-11 w-full rounded-xl border border-input bg-surface px-3 pr-12 text-sm transition-colors focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
									/>
									<Button
										type="button"
										variant="ghost"
										size="icon"
										className="resora-password-toggle text-muted-foreground hover:bg-transparent hover:text-foreground"
										aria-label={
											showPassword
												? "Sembunyikan password"
												: "Tampilkan password"
										}
										aria-pressed={showPassword}
										aria-controls="password"
										disabled={pending}
										onClick={() => setShowPassword((visible) => !visible)}
									>
										{showPassword ? (
											<EyeOff className="size-4" aria-hidden="true" />
										) : (
											<Eye className="size-4" aria-hidden="true" />
										)}
									</Button>
								</div>
							</div>

							{/* Error Message */}

							{/* Submit Button */}
							<Link
								href="/forgot-password"
								className="block text-right text-primary text-sm hover:underline focus-visible:outline-2"
							>
								Lupa Password?
							</Link>
							<Button
								type="submit"
								className="mt-2 h-11 w-full rounded-xl bg-primary font-bold text-primary-foreground text-sm shadow-brand transition-all hover:bg-primary-hover active:scale-[0.99]"
								disabled={pending}
								loading={pending}
							>
								{status === "redirecting"
									? "Mengalihkan…"
									: pending
										? "Memproses…"
										: "Login"}
							</Button>

							{/* Bottom Link: Back to Welcome */}
							<div className="pt-3 text-center">
								<Link
									href="/"
									className="font-medium text-muted-foreground text-xs transition-colors hover:text-foreground hover:underline"
								>
									&larr; Kembali ke halaman awal
								</Link>
							</div>

							{/* Version Info */}
							<div className="pt-2 text-center">
								<span
									data-testid="app-version"
									className="font-mono text-[11px] text-muted-foreground/60"
								>
									{versionLabel}
								</span>
							</div>
						</form>
					</div>
				</div>

				{/* Mobile footer for copyright & visual balance */}
				<div className="z-10 pb-6 text-center text-[11px] text-muted-foreground lg:hidden">
					<span>
						RESORA &copy; {new Date().getFullYear()} • Asrama Telkom University
					</span>
				</div>
			</div>
		</div>
	);
}
