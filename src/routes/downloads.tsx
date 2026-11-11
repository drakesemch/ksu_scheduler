import { createFileRoute } from "@tanstack/react-router";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { Check, Download, Play, Square, Trash } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { TextSwap } from "@/components/text-swap";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Spinner } from "@/components/ui/spinner";
import type { SemesterState } from "@/types/state";

export const Route = createFileRoute("/downloads")({
	component: RouteComponent,
});

function RouteComponent() {
	const [semesters, setSemesters] = useState<SemesterState>([]);

	useEffect(() => {
		listen<SemesterState>("semesters", (ev) => setSemesters(ev.payload));
	}, []);

	return (
		<main className="flex flex-1 flex-col max-h-[calc(100vh-2.5rem)]">
			<ScrollArea
				className="flex flex-col w-full h-36 flex-1"
				overflowEdgeThreshold={10000}
			>
				{semesters.map((s) => (
					<DownloadItem
						key={s.name}
						label={s.name}
						rows={s.rows}
						state={s.download_state.toLowerCase() as "downloaded"}
					/>
				))}
			</ScrollArea>
			<div className="flex items-center justify-center p-2 border-t">
				<ButtonGroup className="flex-1">
					<Button
						size="sm"
						variant="outline"
						className="border-border/30 h-7 text-xs flex-1"
						onClick={() => {
							semesters.forEach(async (sem, i) => {
								await new Promise((res) => setTimeout(res, 20 * i));
								invoke("start_download", {
									name: sem.name,
								});
							});
						}}
					>
						<Download /> Download All
					</Button>
					<Button
						size="sm"
						variant="destructive"
						className="border-destructive/30 h-7 text-xs flex-1"
						disabled={semesters.every(
							(sem) => sem.download_state.toLowerCase() === "none",
						)}
						onClick={() => {
							semesters.forEach(async (sem, i) => {
								await new Promise((res) => setTimeout(res, 20 * i));
								invoke("remove_download", {
									name: sem.name,
								});
							});
						}}
					>
						<Trash /> Remove All
					</Button>
				</ButtonGroup>
			</div>
		</main>
	);
}

function DownloadItem({
	label,
	state,
	rows,
}: {
	label: string;
	state: "downloaded" | "downloading" | "queued" | "none";
	rows: number;
}) {
	const [guessedState, setState] = useState(state);
	const [stateLabel, setStateLabel] = useState<React.ReactNode | null>(null);

	const clearStateLabel = useCallback(() => setStateLabel(null), []);

	useEffect(() => setState(state), [state]);

	const el = useMemo(
		() => (
			<div className="flex items-center justify-between gap-4 p-4 border-b">
				<div className="flex flex-col items-start gap-1 flex-1">
					<h2 className="font-bold text-sm">{label}</h2>
					<TextSwap
						className="text-xs text-muted-foreground flex items-center gap-1"
						direction={stateLabel === null ? 1 : -1}
					>
						{stateLabel ??
							(() => {
								switch (guessedState) {
									case "downloaded":
										return (
											<>
												<Check />{" "}
												<span className="text-right font-mono w-[5ch]">
													{rows}
												</span>{" "}
												rows — Downloaded
											</>
										);
									case "downloading":
										return (
											<span className="flex items-center gap-1 shimmer">
												<Spinner />{" "}
												{rows === 0 ? (
													"Initializing..."
												) : (
													<>
														<span className="text-right font-mono w-[5ch]">
															{rows}
														</span>{" "}
														rows — Downloading...
													</>
												)}
											</span>
										);
									case "queued":
										return (
											<span className="flex items-center gap-1 shimmer">
												<Spinner /> Queued...
											</span>
										);
									case "none":
										return (
											<>
												<Download /> Download
											</>
										);
								}
							})()}
					</TextSwap>
				</div>
				<ButtonGroup>
					{(() => {
						switch (guessedState) {
							case "downloaded":
								return (
									<>
										<Button
											size="icon"
											variant="outline"
											onMouseEnter={() =>
												setStateLabel(
													<>
														<Download /> Download Latest
													</>,
												)
											}
											onMouseLeave={clearStateLabel}
											onClick={() => {
												invoke("start_download", {
													name: label,
												});
												clearStateLabel();
											}}
										>
											<Download />
										</Button>
										<Button
											size="icon"
											variant="destructive"
											className="border-destructive/30"
											onMouseEnter={() =>
												setStateLabel(
													<>
														<Trash /> Remove
													</>,
												)
											}
											onMouseLeave={clearStateLabel}
											onClick={() => {
												invoke("remove_download", {
													name: label,
												});
												setState("none");
												clearStateLabel();
											}}
										>
											<Trash />
										</Button>
									</>
								);
							case "downloading":
								return (
									<Button
										size="icon"
										variant="destructive"
										className="border-destructive/30"
										onMouseEnter={() =>
											setStateLabel(
												<>
													<Square /> Stop
												</>,
											)
										}
										onMouseLeave={clearStateLabel}
										onClick={() => {
											invoke("remove_download", {
												name: label,
											});
											setState("none");
											clearStateLabel();
										}}
									>
										<Square />
									</Button>
								);
							case "queued":
								return (
									<Button
										size="icon"
										variant="destructive"
										className="border-destructive/30"
										onClick={() => {
											invoke("remove_download", {
												name: label,
											});
											setState("none");
										}}
									>
										<Square />
									</Button>
								);
							case "none":
								return (
									<Button
										size="icon"
										variant="outline"
										onMouseEnter={() =>
											setStateLabel(
												<>
													<Play /> Begin
												</>,
											)
										}
										onMouseLeave={clearStateLabel}
										onClick={() => {
											invoke("start_download", {
												name: label,
											});
											clearStateLabel();
										}}
									>
										<Download />
									</Button>
								);
						}
					})()}
				</ButtonGroup>
			</div>
		),
		[clearStateLabel, label, guessedState, stateLabel, rows],
	);

	return el;
}
