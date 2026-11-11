import { createFileRoute } from "@tanstack/react-router";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { cn } from "cn";
import {
	BookHeart,
	CalendarClock,
	Check,
	Download,
	List,
	ListClock,
	Square,
	Trash,
	WandSparkles,
	X,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import TabsRoot, {
	TabsIndicator,
	TabsList,
	TabsPanel,
	TabsTab,
} from "@/components/smoothui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
	ResizableHandle,
	ResizablePanel,
	ResizablePanelGroup,
} from "@/components/ui/resizable";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
	Select,
	SelectContent,
	SelectGroup,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import type { SemesterState } from "@/types/state";

export const Route = createFileRoute("/view")({
	component: HomeComponent,
});

function HomeComponent() {
	const [defaultScheduleName, setDefaultSemesterName] = useState<string>("");
	const [scheduleName, setScheduleName] = useState<string>("");
	const [selSemester, setSelSemester] = useState<string | null>("");
	const [semesters, setSemesters] = useState<SemesterState>([]);
	const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
	const [courseCollapsed, setCourseCollapsed] = useState(false);
	const [previewCollapsed, setPreviewCollapsed] = useState(false);

	useEffect(() => {
		listen<SemesterState>("semesters", (ev) => setSemesters(ev.payload));
	}, []);

	useEffect(() => {
		if (selSemester !== "") return;
		setSelSemester(semesters[0]?.name.toLowerCase().replaceAll(" ", "_") ?? "");
	}, [selSemester, semesters]);

	useEffect(() => {
		setDefaultSemesterName(
			semesters.find(
				(s) => s?.name.toLowerCase().replaceAll(" ", "_") === selSemester,
			)?.name ?? "",
		);
	}, [semesters, selSemester]);

	const Sidebar = useCallback(() => {
		return (
			<>
				<ScrollArea
					className="flex flex-col w-full h-36 flex-1"
					overflowEdgeThreshold={10000}
				>
					<h2 className="text-md font-bold">Schedule Details</h2>
					{/** biome-ignore lint/a11y/noLabelWithoutControl: Input component is control */}
					<label>
						<span className="text-xs text-muted-foreground pb-1">Label</span>
						<Input
							placeholder={`${defaultScheduleName ?? ""} Schedule`.trim()}
							className="text-sm h-8"
							onDoubleClick={() =>
								scheduleName === "" && setScheduleName(defaultScheduleName)
							}
							value={scheduleName}
							onChange={(e) => setScheduleName(e.target.value)}
						/>
					</label>
					{/** biome-ignore lint/a11y/noLabelWithoutControl: Select component is control */}
					<label>
						<span className="text-xs text-muted-foreground pb-1">Semester</span>
						<div className="stack">
							{semesters.length === 0 && <Skeleton className="w-full h-8" />}
							<Select
								items={semesters.map((s) => ({
									label: s.name,
									value: s.name.toLowerCase().replaceAll(" ", "_"),
								}))}
								value={selSemester}
								onValueChange={setSelSemester}
								disabled={semesters.length === 0}
							>
								<SelectTrigger
									className={cn("w-full", semesters.length === 0 && "hidden")}
								>
									<SelectValue placeholder="Spring 1970" />
								</SelectTrigger>
								<SelectContent>
									<SelectGroup>
										{semesters.map((s) => (
											<SelectItem
												key={s.name.toLowerCase().replaceAll(" ", "_")}
												value={s.name.toLowerCase().replaceAll(" ", "_")}
											>
												{s.name}
											</SelectItem>
										))}
									</SelectGroup>
								</SelectContent>
							</Select>
						</div>
					</label>
					<div className="flex items-center justify-between -mt-1">
						<span className="text-xs text-muted-foreground pl-2 flex items-center gap-1">
							{(() => {
								switch (
									semesters.find(
										(sem) =>
											sem.name.toLowerCase().replaceAll(" ", "_") ===
											selSemester,
									)?.download_state
								) {
									case "Downloaded":
										return (
											<>
												<Check /> Downloaded
											</>
										);
									case "Downloading":
										return (
											<>
												<Spinner /> Downloading...
											</>
										);
									case "Queued":
										return (
											<>
												<Spinner /> Queued...
											</>
										);
									case "None":
										return (
											<>
												<X /> Not downloaded
											</>
										);
								}
							})()}
						</span>
						<Button
							variant="link"
							className="text-xs"
							onClick={() => {
								const sem = semesters.find(
									(sem) =>
										sem.name.toLowerCase().replaceAll(" ", "_") === selSemester,
								);
								const stop =
									sem?.download_state === "Queued" ||
									sem?.download_state === "Downloading";
								console.log("s/s", stop);
								invoke(stop ? "stop_download" : "start_download", {
									name: sem?.name,
								});
							}}
						>
							{(() => {
								switch (
									semesters.find(
										(sem) =>
											sem.name.toLowerCase().replaceAll(" ", "_") ===
											selSemester,
									)?.download_state
								) {
									case "Downloaded":
										return (
											<>
												<Download /> Get Latest
											</>
										);
									case "Downloading":
									case "Queued":
										return (
											<>
												<Square /> Stop
											</>
										);
									case "None":
										return (
											<>
												<Download /> Download
											</>
										);
								}
							})()}
						</Button>
					</div>
					<Separator />
				</ScrollArea>
				<Separator />
				<Button variant="destructive">
					<Trash /> Delete Schedule
				</Button>
			</>
		);
	}, [
		defaultScheduleName,
		scheduleName,
		selSemester,
		semesters.find,
		semesters.length,
		semesters.map,
	]);

	const CourseAndSection = useCallback(() => {
		return (
			<>
				<TabsRoot className="w-auto overflow-hidden" defaultValue="overview">
					<TabsList variant="underline">
						<TabsTab
							value="courses"
							className="*:data-label:overflow-clip *:data-label:whitespace-nowrap *:data-label:transition-all *:data-label:-ml-4 *:data-label:max-w-0 @2xs/tablist:*:data-label:ml-0 @2xs/tablist:*:data-label:max-w-[10ch] data-active:*:data-label:ml-0 data-active:*:data-label:max-w-[10ch]"
						>
							<BookHeart />
							<span data-label>Courses</span>
						</TabsTab>
						<TabsTab
							value="sections"
							className="*:data-label:overflow-clip *:data-label:whitespace-nowrap *:data-label:transition-all *:data-label:-ml-4 *:data-label:max-w-0 @2xs/tablist:*:data-label:ml-0 @2xs/tablist:*:data-label:max-w-[10ch] data-active:*:data-label:ml-0 data-active:*:data-label:max-w-[10ch]"
						>
							<ListClock />
							<span data-label>Sections</span>
						</TabsTab>
						<TabsIndicator />
					</TabsList>
					<TabsPanel animated value="courses" className="p-2">
						<h2 className="text-xl flex items-center gap-1 text-foreground font-bold mt-2">
							<BookHeart /> Courses
						</h2>
						<p className="text-xs text-muted-foreground">
							Pick your desired courses from the course list to create a
							schedule.
						</p>
					</TabsPanel>
					<TabsPanel animated value="sections" className="p-2">
						<h2 className="text-xl flex items-center gap-1 text-foreground font-bold mt-2">
							<ListClock /> Sections
						</h2>
						<p className="text-xs text-muted-foreground">
							Select section timings or use magic!
						</p>
					</TabsPanel>
				</TabsRoot>
				<div></div>
			</>
		);
	}, []);

	const Preview = useCallback(() => {
		return (
			<TabsRoot className="w-auto overflow-hidden" defaultValue="overview">
				<TabsList variant="underline">
					<TabsTab
						value="list"
						className="*:data-label:overflow-clip *:data-label:whitespace-nowrap *:data-label:transition-all *:data-label:-ml-4 *:data-label:max-w-0 @2xs/tablist:*:data-label:ml-0 @2xs/tablist:*:data-label:max-w-[10ch] data-active:*:data-label:ml-0 data-active:*:data-label:max-w-[10ch]"
					>
						<List />
						<span data-label>List View</span>
					</TabsTab>
					<TabsTab
						value="week"
						className="*:data-label:overflow-clip *:data-label:whitespace-nowrap *:data-label:transition-all *:data-label:-ml-4 *:data-label:max-w-0 @2xs/tablist:*:data-label:ml-0 @2xs/tablist:*:data-label:max-w-[10ch] data-active:*:data-label:ml-0 data-active:*:data-label:max-w-[10ch]"
					>
						<CalendarClock />
						<span data-label>Week View</span>
					</TabsTab>
					<TabsIndicator />
				</TabsList>
				<TabsPanel animated value="list" className="p-2">
					<h2 className="text-xl flex items-center gap-1 text-foreground font-bold mt-2">
						<List /> List View
					</h2>
					<p className="text-xs text-muted-foreground">
						Course & section timings in a list form.
					</p>
				</TabsPanel>
				<TabsPanel animated value="week" className="p-2">
					<h2 className="text-xl flex items-center gap-1 text-foreground font-bold mt-2">
						<CalendarClock /> Week View
					</h2>
					<p className="text-xs text-muted-foreground">
						Course & section timings in a week view.
					</p>
				</TabsPanel>
			</TabsRoot>
		);
	}, []);

	return (
		<main className="flex flex-1">
			<ResizablePanelGroup
				orientation="horizontal"
				onLayoutChange={(l) => {
					setSidebarCollapsed(Object.values(l)[0] <= 10);
				}}
			>
				<ResizablePanel
					minSize={240}
					maxSize={500}
					defaultSize={250}
					collapsible
					collapsedSize={8}
					className={cn(
						"p-2 overflow-hidden gap-2 flex flex-col",
						sidebarCollapsed && "opacity-0",
					)}
				>
					<Sidebar />
				</ResizablePanel>
				<ResizableHandle withHandle />
				<ResizablePanel
					minSize={400}
					className="overflow-hidden gap-2 flex flex-col"
				>
					<ResizablePanelGroup
						orientation="horizontal"
						onLayoutChange={(l) => {
							setCourseCollapsed(Object.values(l)[0] <= 10);
							setPreviewCollapsed(Object.values(l)[1] <= 10);
						}}
					>
						<ResizablePanel
							minSize={300}
							defaultSize="50%"
							collapsible
							collapsedSize={8}
							className={cn(
								"overflow-hidden",
								courseCollapsed && "opacity-0",
							)}
						>
							<CourseAndSection />
						</ResizablePanel>
						<ResizableHandle withHandle />
						<ResizablePanel
							minSize={300}
							defaultSize="50%"
							collapsible
							collapsedSize={8}
							className={cn(
								"overflow-hidden",
								previewCollapsed && "opacity-0",
							)}
						>
							<Preview />
						</ResizablePanel>
					</ResizablePanelGroup>
				</ResizablePanel>
			</ResizablePanelGroup>
		</main>
	);
}
