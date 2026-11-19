import { createFileRoute } from "@tanstack/react-router";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import {
	AlertCircle,
	BookCopy,
	Dot,
	Download,
	Plus,
	Settings,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
	Empty,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from "@/components/ui/empty";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Spinner } from "@/components/ui/spinner";
import type { ProjectState } from "@/types/projects";
import type { SemesterState } from "@/types/semesters";

export const Route = createFileRoute("/dashboard")({
	component: HomeComponent,
});

function HomeComponent() {
	const [semesters, setSemesters] = useState<SemesterState>([]);
	const [projects, setProjects] = useState<ProjectState>([]);
	const [_update, setUpdate] = useState(0);

	useEffect(() => {
		listen<SemesterState>("semesters", (ev) => setSemesters(ev.payload));
		listen<ProjectState>("projects", (ev) => setProjects(ev.payload));
	}, []);

	useEffect(() => {
		const interval = setInterval(() => {
			setUpdate(Math.random());
		}, 30 * 10000);
		return () => clearInterval(interval);
	}, []);

	return (
		<main className="flex flex-1">
			<div className="flex flex-col flex-1">
				<ScrollArea className="flex-1 p-2">
					<div className="flex flex-col gap-2 min-h-full">
						{projects.length === 0 && (
							<Empty className="h-full pb-30 py-0 px-4">
								<EmptyHeader>
									<EmptyMedia variant="icon" className="bg-primary/30">
										<BookCopy />
									</EmptyMedia>
									<EmptyTitle>No Projects Created</EmptyTitle>
									<EmptyDescription>
										Create your first project below!
									</EmptyDescription>
								</EmptyHeader>
							</Empty>
						)}
						{projects.map((p) => (
							<Button
								key={p.id}
								onClick={() => invoke("open_project", { id: p.id })}
								variant="outline"
								className="h-auto flex flex-col gap-0.5 items-start w-full py-2"
							>
								<span className="font-bold">
									{p.data.name ||
										`${semesters.find((s) => s.id === p.data.semester_id)?.name ?? "Unnamed"} Schedule`}
								</span>
								<div className="italic text-xs text-muted-foreground flex items-center gap-0 font-mono">
									Saved{" "}
									{(
										(["day", "hour", "minute", "second"] as const).reduce(
											(s, u) => {
												if (s !== "") return s;
												const d = Math.floor(
													Temporal.Duration.from({
														milliseconds: Date.now() - p.updated,
													}).total(u),
												);
												if (d === 0) return s;
												return `${d}${u.substring(0, 1)}`;
											},
											"",
										) || "0s"
									).padStart(3, "0")}{" "}
									ago
									{!p.saved && (
										<>
											<Dot className="size-[1.2em] mx-0.5" />
											<span className="text-amber-500 flex items-center gap-1">
												<AlertCircle className="size-2.5!" />
												Unsaved Changes
											</span>
										</>
									)}
								</div>
							</Button>
						))}
					</div>
				</ScrollArea>
				<div>
					<div className="border-y! border-y-border! px-1 flex items-center justify-between">
						<Button
							variant="link"
							className="text-xs text-foreground border-r border-r-border rounded-none flex-1"
							onClick={() => invoke("open_downloads")}
						>
							{semesters.some(
								(sem) =>
									sem.download_state.toLowerCase() === "downloading" ||
									sem.download_state.toLowerCase() === "queued",
							) ? (
								<Spinner />
							) : (
								<Download />
							)}
							Downloads
						</Button>
						<Button
							variant="link"
							className="text-xs text-foreground flex-1"
							disabled
						>
							<Settings /> Settings
						</Button>
					</div>
					<Button
						variant="ghost"
						className="rounded-none w-full h-12 border-t!"
						onClick={() => invoke("open_project", { id: "NEW" })}
					>
						<Plus /> Create
					</Button>
				</div>
			</div>
		</main>
	);
}
