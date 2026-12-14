"use client";

import type { CmsStructuredSectionKey } from "@resora/api/modules/cms/cms.contracts";
import { Input } from "@resora/ui/components/input";
import { Label } from "@resora/ui/components/label";
import { Textarea } from "@resora/ui/components/textarea";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ChipTabs } from "@/components/native/chip-tabs";
import { Page, RefreshButton } from "@/components/native/page";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { IconAction } from "@/components/ui/icon-action";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { trpc, trpcClient } from "@/utils/trpc";
import { CmsNav, CmsPublishBar, ConfirmDialog, FieldHint } from "./cms-shared";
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
	const [baseline, setBaseline] = useState(() => JSON.stringify(["", []]));
	const [pendingKey, setPendingKey] = useState<CmsStructuredSectionKey | null>(
		null,
	);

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
		const nextItems = current.items.map((item) => ({
			title: item.title,
			text: item.text ?? "",
		}));
		setIntro(current.intro);
		setItems(nextItems);
		setBaseline(JSON.stringify([current.intro, nextItems]));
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
			toast.success("Bagian informasi disimpan.");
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
			toast.success("Bagian informasi diterbitkan ke website.");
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
			toast.success("Bagian informasi ditarik dari website.");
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

	const dirty =
		loadedKeyVersion !== null && JSON.stringify([intro, items]) !== baseline;
	const status = current?.status ?? "DRAFT";
	const selectSection = (key: CmsStructuredSectionKey) => {
		setSelectedKey(key);
		setLoadedKeyVersion(null);
	};
	const busy =
		saveMutation.isPending ||
		publishMutation.isPending ||
		unpublishMutation.isPending;

	return (
		<Page
			title="Halaman Informasi"
			subtitle="Teks pengantar dan kartu informasi untuk tiga bagian halaman website"
			toolbar={<CmsNav />}
			task
			actions={
				<RefreshButton
					label="Refresh section informasi"
					onClick={() => void invalidate()}
				/>
			}
		>
			<ChipTabs
				label="Bagian informasi"
				value={selectedKey}
				onValueChange={(key) => {
					if (key === selectedKey) return;
					if (dirty) setPendingKey(key);
					else selectSection(key);
				}}
				options={sections.map((section) => ({
					value: section.sectionKey,
					label: section.label,
				}))}
			/>

			<div className="flex flex-wrap items-center justify-between gap-3">
				<Tabs
					value={mode}
					onValueChange={(value) => setMode(value as "edit" | "preview")}
				>
					<TabsList aria-label="Mode editor informasi">
						<TabsTrigger value="edit">Tulis</TabsTrigger>
						<TabsTrigger value="preview">Pratinjau</TabsTrigger>
					</TabsList>
				</Tabs>
				{current && (
					<p className="text-caption text-muted-foreground">
						Tampil di halaman /{current.pageSlug}
						{current.updatedAt
							? ` · diubah ${formatWib(current.updatedAt)}`
							: ""}
					</p>
				)}
			</div>

			{mode === "preview" ? (
				<Card>
					<CardContent className="space-y-4 pt-6">
						<div>
							<h2 className="font-semibold text-title">
								{current?.label ?? selectedKey}
							</h2>
							<p className="mt-1 text-body text-text-secondary">
								{intro.trim() || "(Belum ada teks pengantar)"}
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
						<Label htmlFor="cms-page-intro">Teks pengantar</Label>
						<Textarea
							id="cms-page-intro"
							rows={3}
							maxLength={600}
							value={intro}
							onChange={(e) => setIntro(e.target.value)}
							placeholder="Ringkasan pengantar untuk bagian ini…"
						/>
						<FieldHint length={intro.length} max={600} />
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
								Belum ada kartu informasi pada bagian ini.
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
												Isi teks (opsional)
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

			<CmsPublishBar
				status={status}
				dirty={dirty}
				busy={busy || !current}
				subject="bagian informasi"
				saveLabel={status === "PUBLISHED" ? "Simpan perubahan" : "Simpan draft"}
				saveDisabled={!dirty}
				saving={saveMutation.isPending}
				onSave={() => saveMutation.mutate()}
				publishing={publishMutation.isPending}
				onPublish={() => publishMutation.mutate()}
				unpublishing={unpublishMutation.isPending}
				onUnpublish={() => unpublishMutation.mutateAsync()}
			/>
			<ConfirmDialog
				open={pendingKey !== null}
				onOpenChange={(open) => {
					if (!open) setPendingKey(null);
				}}
				title="Pindah tanpa menyimpan?"
				description="Perubahan pada bagian ini belum disimpan dan akan hilang."
				confirmLabel="Pindah bagian"
				onConfirm={() => {
					if (pendingKey) selectSection(pendingKey);
					setPendingKey(null);
				}}
			/>
		</Page>
	);
}
