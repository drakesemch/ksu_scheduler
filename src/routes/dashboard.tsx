import { createFileRoute } from "@tanstack/react-router";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import {
	AlertCircle,
	BookCopy,
	Dot,
	Download,
	GripVertical,
	Plus,
	Settings,
} from "lucide-react";
import { Reorder, useDragControls } from "motion/react";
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
import type { Project, ProjectState } from "@/types/projects";
import type { SemesterState } from "@/types/semesters";

export const Route = createFileRoute("/dashboard")({
	component: HomeComponent,
});

function HomeComponent() {
	const [semesters, setSemesters] = useState<SemesterState>([]);
	const [projects, setProjects] = useState<ProjectState>([]);

	useEffect(() => {
		setTimeout(() => invoke("window_refocus"), 400);
		listen<SemesterState>("semesters", (ev) => setSemesters(ev.payload));
		listen<ProjectState>("projects", (ev) =>
			setProjects(ev.payload.toSorted((a, b) => a.data.order - b.data.order)),
		);
	}, []);

	return (
		<main className="flex flex-1">
			<div className="flex flex-col flex-1">
				<ScrollArea className="flex-1">
					<div className="flex flex-col gap-2 min-h-full p-2">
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
						<Reorder.Group
							values={projects}
							onReorder={(v) =>
								v.map((p, i) =>
									invoke("reorder_projects", { id: p.id, order: i + 1 }),
								)
							}
							className="flex flex-col gap-2"
						>
							{projects.map((p) => (
								<ProjectCard key={p.id} semesters={semesters} project={p} />
							))}
						</Reorder.Group>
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

function ProjectCard({
	project,
	semesters,
}: {
	project: Project;
	semesters: SemesterState;
}) {
	const [lastSaved, setLastSaved] = useState("00s");
	const controls = useDragControls();

	useEffect(() => {
		const callback = () => {
			setLastSaved(
				(
					(["day", "hour", "minute", "second"] as const).reduce((s, u) => {
						if (s !== "") return s;
						const d = Math.floor(
							Temporal.Duration.from({
								milliseconds: Date.now() - project.updated,
							}).total(u),
						);
						if (d === 0) return s;
						return `${d}${u.substring(0, 1)}`;
					}, "") || "0s"
				).padStart(3, "0"),
			);
		};
		callback();
		const interval = setInterval(callback, 30 * 10000);
		return () => clearInterval(interval);
	}, [project.updated]);

	return (
		<Reorder.Item
			value={project}
			dragListener={false}
			dragControls={controls}
			whileDrag={{
				scale: 1.02,
				zIndex: 100,
			}}
			className="relative"
		>
			<Button
				key={project.id}
				onClick={() => invoke("open_project", { id: project.id })}
				variant="outline"
				className="h-auto flex gap-2 items-start w-full py-2 rounded-lg"
			>
				{/** biome-ignore lint/a11y/noStaticElementInteractions: drag handle */}
				{/** biome-ignore lint/a11y/useKeyWithClickEvents: drag handle */}
				<div
					className="w-6 h-10 rounded-md bg-primary/10 grid place-items-center cursor-grab active:cursor-grabbing text-primary -ml-0.5"
					onClick={(e) => e.preventDefault()}
					onPointerDown={(e) => {
						e.preventDefault();
						controls.start(e);
					}}
				>
					<GripVertical />
				</div>
				<div className="flex flex-col gap-0.5 flex-1 items-start">
					<span className="font-bold">
						{project.data.name ||
							`${semesters.find((s) => s.id === project.data.semester_id)?.name ?? "Unnamed"} Schedule`}
					</span>
					<div className="italic text-xs text-muted-foreground flex items-center gap-0 font-mono">
						Saved {lastSaved} ago
						{!project.saved && (
							<>
								<Dot className="size-[1.2em] mx-0.5" />
								<span className="text-amber-500 flex items-center gap-1">
									<AlertCircle className="size-2.5!" />
									Unsaved Changes
								</span>
							</>
						)}
					</div>
				</div>
			</Button>
		</Reorder.Item>
	);
}
