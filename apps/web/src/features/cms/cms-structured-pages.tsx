"use client";

import type { CmsStructuredSectionKey } from "@resora/api/modules/cms/cms.contracts";
import { Input } from "@resora/ui/components/input";
import { Label } from "@resora/ui/components/label";
import { Textarea } from "@resora/ui/components/textarea";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
	ArrowDown,
	ArrowLeft,
	ArrowUp,
	EyeOff,
	Plus,
	RefreshCw,
	Send,
	Trash2,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AppBarAction, Page } from "@/components/native/page";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { IconAction } from "@/components/ui/icon-action";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { trpc, trpcClient } from "@/utils/trpc";
import { StatusPill } from "./cms-list";
import { cmsErrorMessage, formatWib } from "./cms-ui";

type DraftCard = {
	title: string;
	text: string;
};

export function CmsStructuredPagesManager() {
	const queryClient = useQueryClient();
	const [selectedKey, setSelectedKey] =
		useState<CmsStructuredSectionKey>("dorm-life");
	const [mode, setMode] = useState<"edit" | "preview">("edit");
	const [intro, setIntro] = useState("");
	const [items, setItems] = useState<DraftCard[]>([]);
	const [loadedKeyVersion, setLoadedKeyVersion] = useState<string | null>(null);

	const pagesQuery = useQuery({
		...trpc.cms.pages.queryOptions(),
		meta: { errorHandledLocally: true },
	});

	const sections = pagesQuery.data?.items ?? [];
	const current = sections.find((s) => s.sectionKey === selectedKey);

	useEffect(() => {
		if (!current) return;
		const signature = `${current.sectionKey}:${current.version}`;
		if (loadedKeyVersion === signature) return;
		setLoadedKeyVersion(signature);
		setIntro(current.intro);
		setItems(
			current.items.map((item) => ({
				title: item.title,
				text: item.text ?? "",
			})),
		);
	}, [current, loadedKeyVersion]);

	const invalidate = () =>
		queryClient.invalidateQueries({ queryKey: trpc.cms.pathKey() });

	function buildItemsPayload() {
		return items.map((item) => ({
			title: item.title.trim(),
			text: item.text.trim() || null,
		}));
	}

	const saveMutation = useMutation({
		mutationFn: async () => {
			if (!current) return null;
			return trpcClient.cms.savePageSection.mutate({
				sectionKey: current.sectionKey,
				expectedVersion: current.version,
				intro: intro.trim(),
				items: buildItemsPayload(),
			});
		},
		onSuccess: async (result) => {
			if (!result) return;
			toast.success("Section informasi disimpan.");
			await invalidate();
		},
		onError: (error) => toast.error(cmsErrorMessage(error)),
	});

	const publishMutation = useMutation({
		mutationFn: async () => {
			if (!current) return null;
			const saved = await trpcClient.cms.savePageSection.mutate({
				sectionKey: current.sectionKey,
				expectedVersion: current.version,
				intro: intro.trim(),
				items: buildItemsPayload(),
			});
			return trpcClient.cms.publishPageSection.mutate({
				sectionKey: current.sectionKey,
				expectedVersion: saved.version,
			});
		},
		onSuccess: async (result) => {
			if (!result) return;
			toast.success("Section informasi diterbitkan ke website.");
			await invalidate();
		},
		onError: (error) => toast.error(cmsErrorMessage(error)),
	});

	const unpublishMutation = useMutation({
		mutationFn: async () => {
			if (!current) return null;
			return trpcClient.cms.unpublishPageSection.mutate({
				sectionKey: current.sectionKey,
				expectedVersion: current.version,
			});
		},
		onSuccess: async (result) => {
			if (!result) return;
			toast.success("Section informasi ditarik dari website.");
			await invalidate();
		},
		onError: (error) => toast.error(cmsErrorMessage(error)),
	});

	function moveItem(index: number, target: number) {
		setItems((prev) => {
			const next = [...prev];
			const [moved] = next.splice(index, 1);
			if (!moved) return prev;
			next.splice(target, 0, moved);
			return next;
		});
	}

	const busy =
		saveMutation.isPending ||
		publishMutation.isPending ||
		unpublishMutation.isPending;

	return (
		<Page
			title="Informasi Terstruktur"
			subtitle="Kelola tiga section tetap (dorm-life, sr-organization, sr-roles) dalam format plain text"
			actions={
				<AppBarAction
					label="Perbarui section informasi"
					icon={<RefreshCw aria-hidden="true" />}
					onClick={() => void invalidate()}
				/>
			}
		>
			<div className="mb-4 flex flex-wrap items-center justify-between gap-3">
				<Link
					href="/cms"
					className="inline-flex items-center gap-1.5 text-body text-link underline"
				>
					<ArrowLeft className="h-4 w-4" aria-hidden="true" />
					Kembali ke CMS
				</Link>
				{current && (
					<div className="flex items-center gap-2">
						<StatusPill status={current.status} />
						<span className="text-caption text-muted-foreground">
							Halaman: /{current.pageSlug} · v{current.version}
							{current.updatedAt ? ` · ${formatWib(current.updatedAt)}` : ""}
						</span>
					</div>
				)}
			</div>

			<Tabs
				value={selectedKey}
				onValueChange={(value) => {
					setSelectedKey(value as CmsStructuredSectionKey);
					setLoadedKeyVersion(null);
				}}
			>
				<TabsList className="mb-4 flex-wrap">
					{sections.map((section) => (
						<TabsTrigger key={section.sectionKey} value={section.sectionKey}>
							{section.label}
						</TabsTrigger>
					))}
				</TabsList>
			</Tabs>

			<div className="mb-4 flex flex-wrap items-center justify-between gap-3">
				<Tabs
					value={mode}
					onValueChange={(value) => setMode(value as "edit" | "preview")}
				>
					<TabsList>
						<TabsTrigger value="edit">Editor</TabsTrigger>
						<TabsTrigger value="preview">Pratinjau</TabsTrigger>
					</TabsList>
				</Tabs>

				<div className="flex flex-wrap gap-2">
					<Button
						type="button"
						variant="outline"
						disabled={busy || !current}
						loading={saveMutation.isPending}
						onClick={() => saveMutation.mutate()}
					>
						Simpan draft
					</Button>
					{current?.status === "PUBLISHED" ? (
						<Button
							type="button"
							variant="outline"
							disabled={busy}
							loading={unpublishMutation.isPending}
							leftIcon={<EyeOff size={15} aria-hidden="true" />}
							onClick={() => unpublishMutation.mutate()}
						>
							Tarik dari website
						</Button>
					) : (
						<Button
							type="button"
							disabled={busy || !current}
							loading={publishMutation.isPending}
							leftIcon={<Send size={15} aria-hidden="true" />}
							onClick={() => publishMutation.mutate()}
						>
							Terbitkan
						</Button>
					)}
				</div>
			</div>

			{mode === "preview" ? (
				<Card>
					<CardContent className="space-y-4 pt-6">
						<div>
							<p className="text-caption text-muted-foreground">
								Key: {selectedKey}
							</p>
							<h2 className="font-semibold text-title">
								{current?.label ?? selectedKey}
							</h2>
							<p className="mt-1 text-body text-text-secondary">
								{intro.trim() || "(Belum ada intro)"}
							</p>
						</div>
						{items.length === 0 ? (
							<p className="text-body text-muted-foreground">
								Belum ada item kartu.
							</p>
						) : (
							<div className="grid gap-3 sm:grid-cols-2">
								{items.map((item, idx) => (
									<div
										key={`${idx}-${item.title}`}
										className="rounded-xl border border-border bg-surface-subtle p-4"
									>
										<h3 className="font-semibold text-body">
											{item.title || "(Tanpa judul)"}
										</h3>
										{item.text.trim() && (
											<p className="mt-1 whitespace-pre-line text-body text-text-secondary">
												{item.text}
											</p>
										)}
									</div>
								))}
							</div>
						)}
					</CardContent>
				</Card>
			) : (
				<div className="space-y-5">
					<div className="space-y-1.5">
						<Label htmlFor="cms-page-intro">Intro section</Label>
						<Textarea
							id="cms-page-intro"
							rows={3}
							maxLength={600}
							value={intro}
							onChange={(e) => setIntro(e.target.value)}
							placeholder="Ringkasan pengantar untuk section ini…"
						/>
					</div>

					<div className="space-y-3">
						<div className="flex items-center justify-between gap-2">
							<Label>Item kartu ({items.length}/20)</Label>
							<Button
								type="button"
								size="sm"
								variant="outline"
								disabled={busy || items.length >= 20}
								leftIcon={<Plus size={15} aria-hidden="true" />}
								onClick={() =>
									setItems((prev) => [...prev, { title: "", text: "" }])
								}
							>
								Tambah kartu
							</Button>
						</div>

						{items.length === 0 ? (
							<p className="rounded-2xl border border-border border-dashed p-6 text-center text-body text-muted-foreground">
								Belum ada kartu informasi pada section ini.
							</p>
						) : (
							<ul className="space-y-3">
								{items.map((item, index) => (
									<li
										key={`card-${index}`}
										className="space-y-3 rounded-2xl border border-border bg-surface p-4"
									>
										<div className="flex items-center justify-between gap-2">
											<span className="font-medium text-caption text-muted-foreground">
												Kartu #{index + 1}
											</span>
											<div className="flex gap-1">
												<IconAction
													label={`Geser kartu ${index + 1} ke atas`}
													tooltip="Geser ke atas"
													disabled={index === 0}
													icon={<ArrowUp size={15} aria-hidden="true" />}
													onClick={() => moveItem(index, index - 1)}
												/>
												<IconAction
													label={`Geser kartu ${index + 1} ke bawah`}
													tooltip="Geser ke bawah"
													disabled={index === items.length - 1}
													icon={<ArrowDown size={15} aria-hidden="true" />}
													onClick={() => moveItem(index, index + 1)}
												/>
												<IconAction
													label={`Hapus kartu ${index + 1}`}
													tooltip="Hapus kartu"
													tone="danger"
													icon={<Trash2 size={15} aria-hidden="true" />}
													onClick={() =>
														setItems((prev) =>
															prev.filter((_, i) => i !== index),
														)
													}
												/>
											</div>
										</div>
										<div className="space-y-1.5">
											<Label htmlFor={`card-title-${index}`}>
												Judul kartu (wajib)
											</Label>
											<Input
												id={`card-title-${index}`}
												value={item.title}
												maxLength={140}
												onChange={(e) =>
													setItems((prev) =>
														prev.map((row, i) =>
															i === index
																? { ...row, title: e.target.value }
																: row,
														),
													)
												}
											/>
										</div>
										<div className="space-y-1.5">
											<Label htmlFor={`card-text-${index}`}>
												Isi teks (opsional, plain text)
											</Label>
											<Textarea
												id={`card-text-${index}`}
												rows={3}
												maxLength={2000}
												value={item.text}
												onChange={(e) =>
													setItems((prev) =>
														prev.map((row, i) =>
															i === index
																? { ...row, text: e.target.value }
																: row,
														),
													)
												}
											/>
										</div>
									</li>
								))}
							</ul>
						)}
					</div>
				</div>
			)}
		</Page>
	);
}
