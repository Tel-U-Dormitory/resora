import type { ManagedRegistrationConfiguration } from "@resora/api/modules/activity/activity.contracts";
import { Card, CardContent } from "@/components/ui/card";

const numberFormat = new Intl.NumberFormat("id-ID");

export function RegistrationCapacitySummary({
	capacity,
	registrationCount,
	remainingCapacity,
}: Pick<
	ManagedRegistrationConfiguration,
	"capacity" | "registrationCount" | "remainingCapacity"
>) {
	const full = capacity !== null && remainingCapacity === 0;
	return (
		<Card className="resora-panel">
			<CardContent className="space-y-4">
				<div className="flex flex-wrap items-center justify-between gap-2">
					<h2 className="text-foreground text-subtitle">
						Kapasitas pendaftaran
					</h2>
					{full && (
						<span className="inline-flex items-center rounded-md bg-warning-tint px-2.5 py-0.5 text-caption text-warning">
							Kuota penuh
						</span>
					)}
				</div>
				<dl
					className="grid grid-cols-3 gap-2 text-body sm:gap-3"
					data-keep-cols=""
				>
					<div className="min-w-0 rounded-xl bg-surface-subtle p-3 sm:p-3.5">
						<dt className="truncate font-normal text-caption text-muted-foreground">
							Pendaftar aktif
						</dt>
						<dd className="mt-1 break-words text-foreground text-metric tabular-nums">
							{numberFormat.format(registrationCount)}
						</dd>
					</div>
					<div className="min-w-0 rounded-xl bg-surface-subtle p-3 sm:p-3.5">
						<dt className="truncate font-normal text-caption text-muted-foreground">
							Kuota ditetapkan
						</dt>
						<dd className="mt-1 break-words text-foreground text-metric tabular-nums">
							{capacity === null
								? "Tanpa batas kuota"
								: numberFormat.format(capacity)}
						</dd>
					</div>
					<div className="min-w-0 rounded-xl bg-surface-subtle p-3 sm:p-3.5">
						<dt className="truncate font-normal text-caption text-muted-foreground">
							Sisa kuota
						</dt>
						<dd className="mt-1 break-words text-foreground text-metric tabular-nums">
							{remainingCapacity === null
								? "Tanpa batas"
								: numberFormat.format(remainingCapacity)}
						</dd>
					</div>
				</dl>
				{capacity !== null && (
					<progress
						aria-label="Penggunaan kuota pendaftaran"
						className="block h-2 w-full appearance-none overflow-hidden rounded-full bg-muted [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-transparent [&::-webkit-progress-value]:bg-primary"
						value={registrationCount}
						max={capacity}
					/>
				)}
			</CardContent>
		</Card>
	);
}
