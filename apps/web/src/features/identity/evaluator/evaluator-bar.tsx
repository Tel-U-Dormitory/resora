"use client";

import { useState } from "react";
import type { EvaluatorRole } from "./evaluator-config";

export function EvaluatorBar({
	roles,
	currentRole,
}: {
	roles: EvaluatorRole[];
	currentRole: string | null;
}) {
	const [pending, setPending] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);

	const switchRole = async (role: EvaluatorRole) => {
		if (pending) return;
		setPending(role.id);
		setError(null);
		try {
			const response = await fetch("/api/evaluator/session", {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({ role: role.id }),
			});
			if (!response.ok) {
				const body = (await response.json().catch(() => null)) as {
					message?: string;
				} | null;
				setError(body?.message ?? "Gagal berpindah role.");
				setPending(null);
				return;
			}
			const path = window.location.pathname;
			window.location.replace(
				path.startsWith("/login") || path === "/" ? "/dashboard" : path,
			);
		} catch {
			setError("Gagal berpindah role.");
			setPending(null);
		}
	};

	return (
		<section className="resora-evaluator-bar" aria-label="Mode evaluator">
			<span className="resora-evaluator-tag">Mode evaluator</span>
			<div className="resora-evaluator-roles">
				{roles.map((role) => {
					const active = role.id === currentRole;
					return (
						<button
							key={role.id}
							type="button"
							aria-pressed={active}
							disabled={pending !== null}
							onClick={() => void switchRole(role)}
							className="resora-evaluator-role focus-ring"
						>
							{pending === role.id ? "Masuk…" : role.label}
						</button>
					);
				})}
			</div>
			{error && (
				<p role="alert" className="resora-evaluator-error">
					{error}
				</p>
			)}
		</section>
	);
}
