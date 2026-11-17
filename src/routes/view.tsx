import { createFileRoute } from "@tanstack/react-router";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { cn } from "cn";
import {
	Asterisk,
	BookBookmark,
	BookHeart,
	CalendarClock,
	Check,
	Coins,
	CornerDownLeft,
	Download,
	Eye,
	Info,
	List,
	ListClock,
	Plus,
	Save,
	Search,
	Sparkles,
	Square,
	Trash,
	Workflow,
	X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { usePanelCallbackRef } from "react-resizable-panels";
import TabsRoot, {
	TabsIndicator,
	TabsList,
	TabsPanel,
	TabsTab,
} from "@/components/smoothui/tabs";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogClose,
	DialogContent,
	DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupInput,
} from "@/components/ui/input-group";
import { Kbd } from "@/components/ui/kbd";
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
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@/components/ui/tooltip";
import type { CourseState, SemesterState } from "@/types/state";

export const Route = createFileRoute("/view")({
	component: HomeComponent,
});

function HomeComponent() {
	const [defaultScheduleName, setDefaultSemesterName] = useState<string>("");
	const [scheduleName, setScheduleName] = useState<string>("");
	const [selSemester, setSelSemester] = useState<string | null>("");
	const [semesters, setSemesters] = useState<SemesterState>([]);
	const [courses, setCourses] = useState<CourseState[1]>([]);
	const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
	const [courseCollapsed, setCourseCollapsed] = useState(false);
	const [previewCollapsed, setPreviewCollapsed] = useState(false);
	const [previewPanelRef, setPreviewPanelRef] = usePanelCallbackRef();
	const [courseTabSelection, setCourseTabSelection] = useState("courses");
	const [previewTabSelection, setPreviewTabSelection] = useState("list");
	const [courseDialogOpen, setCourseDialogOpen] = useState(false);
	const [search, setSearch] = useState("");

	useEffect(() => {
		(async () => {
			const call = await invoke<CourseState>("search_courses", {
				semesterId: selSemester ?? "",
				search,
			});
			if (call[0] !== search) return;
			setCourses(
				call[1],
			);
		})();
	}, [search, selSemester]);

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

	const sidebar = (
		<>
			<ScrollArea className="flex flex-col w-full h-36 flex-1 overflow-y-clip">
				<div className="p-2">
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
				</div>
			</ScrollArea>
			<div className="border-t p-2 flex items-center justify-between">
				<Tooltip>
					<TooltipTrigger
						render={
							<Button
								variant="ghost"
								size="sm"
								className="text-xs text-muted-foreground"
							>
								<Save /> Saved
							</Button>
						}
					/>
					<TooltipContent side="right">Auto Saves to Disk</TooltipContent>
				</Tooltip>
				<Tooltip>
					<TooltipTrigger
						render={
							<Button size="sm" variant="destructive">
								Delete <Trash />
							</Button>
						}
					/>
					<TooltipContent side="left">Delete Schedule</TooltipContent>
				</Tooltip>
			</div>
		</>
	);

	const courseTabList = (
		<>
			<TabsTab
				value="courses"
				className="**:data-label:overflow-clip **:data-label:whitespace-nowrap **:data-label:transition-all **:data-label:-ml-4 **:data-label:max-w-0 @2xs/tablist:**:data-label:ml-0 @2xs/tablist:**:data-label:max-w-[10ch] data-active:**:data-label:ml-0 data-active:**:data-label:max-w-[10ch]"
			>
				<Tooltip>
					<TooltipTrigger
						render={
							<span className="flex items-center gap-1">
								<BookHeart />
								<span data-label>Courses</span>
							</span>
						}
					/>
					<TooltipContent side="bottom" sideOffset={16}>
						Courses <Kbd>c</Kbd>
					</TooltipContent>
				</Tooltip>
			</TabsTab>
			<TabsTab
				value="sections"
				className="**:data-label:overflow-clip **:data-label:whitespace-nowrap **:data-label:transition-all **:data-label:-ml-4 **:data-label:max-w-0 @2xs/tablist:**:data-label:ml-0 @2xs/tablist:**:data-label:max-w-[10ch] data-active:**:data-label:ml-0 data-active:**:data-label:max-w-[10ch]"
			>
				<Tooltip>
					<TooltipTrigger
						render={
							<span className="flex items-center gap-1">
								<ListClock />
								<span data-label>Sections</span>
							</span>
						}
					/>
					<TooltipContent side="bottom" sideOffset={16}>
						Sections <Kbd>s</Kbd>
					</TooltipContent>
				</Tooltip>
			</TabsTab>
			<TabsIndicator />
		</>
	);

	const classSearch = (
		<Dialog open={courseDialogOpen} onOpenChange={setCourseDialogOpen}>
			<DialogTrigger
				render={
					<Button variant="secondary" size="sm">
						Add Class <Plus />
					</Button>
				}
			/>
			<DialogContent className="p-2 w-[80ch]! max-w-[calc(100vw-2rem)]! gap-2 rounded-xl">
				<InputGroup className="h-12 bg-background! rounded-lg">
					<InputGroupAddon align="inline-start" className="text-xs pl-4 pr-2">
						<Search />
					</InputGroupAddon>
					<InputGroupInput
						autoFocus
						className="p-4 border-none bg-transparent flex-[unset] font-mono pr-0!"
						placeholder="Search for a class..."
						value={search}
						style={{
							width: `calc(0.5rem + ${search.length || 21}ch)`
						}}
						onChange={(v) => setSearch(v.target.value)}
					/>
					<InputGroupAddon
						align="inline-end"
						className="flex-1 text-left! justify-start font-mono pl-0"
					>
						After text
					</InputGroupAddon>
					<InputGroupAddon align="inline-end" className="text-xs px-3.5">
						<Tooltip>
							<TooltipTrigger
								render={
									<DialogClose
										render={
											<Button
												size="sm"
												variant="outline"
												className="text-xs rounded-sm h-7"
											/>
										}
									>
										Close <X />
									</DialogClose>
								}
							/>
							<TooltipContent
								side="left"
								className="bg-muted/40 text-xs text-muted-foreground h-6"
							>
								Close Search{" "}
								<Kbd className="text-[0.5rem] h-4 -mr-0.5">esc</Kbd>
							</TooltipContent>
						</Tooltip>
					</InputGroupAddon>
				</InputGroup>
				<div className="flex h-72 -my-2">
					<div className="flex-1 flex flex-col gap-1 pl-2 pr-1 pt-2">
						<span className="text-xs text-muted-foreground font-bold flex items-center gap-1 pl-1">
							<Search className="stroke-3" /> Results
						</span>
						<ScrollArea className="flex flex-col w-full h-36 flex-1 pt-1 overflow-y-clip">
							<div className="pr-3 flex flex-col gap-1 pb-2">
								{courses.map((c, i) => (
									<button
										type="button"
										// biome-ignore lint/suspicious/noArrayIndexKey: test
										key={i}
										className={cn(
											"group/btn pr-4 px-2 py-2 rounded-md flex items-center gap-2 transition-all hover:bg-foreground/5",
											i === 0 && "bg-primary/20 hover:bg-primary/30",
										)}
									>
										<div
											className={cn(
												"rounded-full w-1 shrink-0 bg-black opacity-0 group-hover/btn:h-2 group-hover/btn:opacity-20 transition-all",
												i === 0 &&
													"bg-primary h-3 opacity-90 group-hover/btn:h-4 group-hover/btn:opacity-100",
											)}
										/>
										{/** biome-ignore lint/security/noDangerouslySetInnerHtml: OK */}
										<span className="flex-1 truncate text-start w-full" dangerouslySetInnerHTML={{__html: `${c.course_id}: ${c.course_name}`}}/>
									</button>
								))}
								{/* {Array.from({ length: 30 }).map((_, i) => (
									<button
										type="button"
										// biome-ignore lint/suspicious/noArrayIndexKey: test
										key={i}
										className={cn("group/btn pr-4 px-2 py-2 rounded-md flex items-center gap-2 transition-all hover:bg-foreground/5", i === 0 && "bg-primary/20 hover:bg-primary/30")}
									>
										<div className={cn("rounded-full w-1 shrink-0 bg-black opacity-0 group-hover/btn:h-2 group-hover/btn:opacity-20 transition-all", i === 0 && "bg-primary h-3 opacity-90 group-hover/btn:h-4 group-hover/btn:opacity-100")} />
										<span className="flex-1 truncate">MATH 221: Analytic Geometry and Calculus II</span>
									</button>
								))} */}
							</div>
						</ScrollArea>
					</div>
					<div className="flex-1 flex flex-col gap-2 border-l py-2 px-4">
						<span className="text-xs text-muted-foreground font-bold flex items-center gap-1">
							<Info className="stroke-3" /> Details
						</span>
						<h2 className="text-xl font-bold flex items-start gap-2">
							<BookBookmark className="stroke-3 shrink-0 mt-1.5" />{" "}
							<span>MATH 221: Analytic Geometry and Calculus II</span>
						</h2>
						<span className="text-xs text-muted-foreground flex items-start gap-2">
							<Workflow className="shrink-0 mx-1 stroke-foreground stroke-2" />
							<div>
								<div className="text-foreground font-bold">Section Types:</div>
								<ol className="list-disc ml-4 mt-1">
									<li>Lecture</li>
									<li>Recitation</li>
									<li>Quiz</li>
								</ol>
							</div>
						</span>
						<span className="text-xs text-muted-foreground flex items-start gap-2">
							<Coins className="shrink-0 mx-1 stroke-foreground stroke-2" />
							<div className="flex items-center gap-1">
								<div className="text-foreground font-bold w-[11ch]">
									Credit Hours:
								</div>
								<span className="px-1">4 credit hours</span>
							</div>
						</span>
						<span className="text-xs text-muted-foreground flex items-start gap-2">
							<Asterisk className="shrink-0 mx-1 stroke-foreground stroke-2" />
							<div className="flex items-center gap-1 truncate">
								<div className="text-foreground font-bold w-[11ch]">
									K-State Core:
								</div>
								<Tooltip>
									<TooltipTrigger className="border-b px-1 flex items-center gap-1">
										K-State 8 <Info className="text-[0.5rem]" />
									</TooltipTrigger>
									<TooltipContent className="bg-background border">
										K-State 8: Empirical and Quantitative Reasoning
									</TooltipContent>
								</Tooltip>
							</div>
						</span>
						<DialogClose
							render={
								<Button
									variant="secondary"
									className="mt-auto ml-auto -mr-4 rounded-lg"
								>
									Select{" "}
									<Kbd className="text-primary! bg-primary/8!">
										<CornerDownLeft />
									</Kbd>
								</Button>
							}
						/>
					</div>
				</div>
			</DialogContent>
		</Dialog>
	);

	const courseAndSection = (
		<>
			<TabsRoot
				className="w-auto h-[calc(100%-3rem-1px)] overflow-hidden"
				value={courseTabSelection}
				onValueChange={setCourseTabSelection}
			>
				<TabsList variant="underline">
					{courseTabList}
					<button
						type="button"
						className={cn(
							"absolute right-0 h-[calc(100%+1px)] text-muted-foreground flex items-center gap-2 px-4 text-sm **:data-label:transition-all **:data-label:overflow-clip **:data-label:whitespace-nowrap **:data-label:-mr-2 **:data-label:max-w-0 @sm/tablist:**:data-label:mr-0 @sm/tablist:**:data-label:max-w-[10ch]",
							!previewCollapsed &&
								"text-foreground border-b-3 border-b-primary",
						)}
						onClick={() => {
							if (previewPanelRef?.isCollapsed()) {
								previewPanelRef?.expand();
							} else {
								previewPanelRef?.collapse();
							}
						}}
					>
						<Tooltip>
							<TooltipTrigger
								render={
									<span className="flex items-center gap-1">
										<span data-label>Preview</span>
										<Eye />
									</span>
								}
							/>
							<TooltipContent side="bottom" sideOffset={16}>
								Toggle Preview
							</TooltipContent>
						</Tooltip>
					</button>
					<TabsIndicator />
				</TabsList>
				<TabsPanel animated value="courses" className="p-2">
					<h2 className="text-xl flex items-center gap-1 text-foreground font-bold mt-2">
						<BookHeart /> Courses
					</h2>
					<p className="text-xs text-muted-foreground">
						Pick your desired courses from the course list to create a schedule.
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
			<div className="p-2 border-t flex justify-end">
				<Tooltip>
					<TooltipTrigger render={classSearch} />
					<TooltipContent side="left">
						Add Class <Kbd>=</Kbd>
					</TooltipContent>
				</Tooltip>
			</div>
		</>
	);

	const preview = (
		<>
			<TabsRoot
				className="w-auto h-[calc(100%-3rem-1px)] overflow-hidden"
				value={previewTabSelection}
				onValueChange={setPreviewTabSelection}
			>
				<TabsList variant="underline">
					<TabsTab
						value="list"
						className="**:data-label:overflow-clip **:data-label:whitespace-nowrap **:data-label:transition-all **:data-label:-ml-4 **:data-label:max-w-0 @2xs/tablist:**:data-label:ml-0 @2xs/tablist:**:data-label:max-w-[10ch] data-active:**:data-label:ml-0 data-active:**:data-label:max-w-[10ch]"
					>
						<Tooltip>
							<TooltipTrigger
								render={
									<span className="flex items-center gap-1">
										<List />
										<span data-label>List View</span>
									</span>
								}
							/>
							<TooltipContent side="bottom" sideOffset={16}>
								List View <Kbd>l</Kbd>
							</TooltipContent>
						</Tooltip>
					</TabsTab>
					<TabsTab
						value="week"
						className="**:data-label:overflow-clip **:data-label:whitespace-nowrap **:data-label:transition-all **:data-label:-ml-4 **:data-label:max-w-0 @2xs/tablist:**:data-label:ml-0 @2xs/tablist:**:data-label:max-w-[10ch] data-active:**:data-label:ml-0 data-active:**:data-label:max-w-[10ch]"
					>
						<Tooltip>
							<TooltipTrigger
								render={
									<span className="flex items-center gap-1">
										<CalendarClock />
										<span data-label>Week View</span>
									</span>
								}
							/>
							<TooltipContent side="bottom" sideOffset={16}>
								Week View <Kbd>w</Kbd>
							</TooltipContent>
						</Tooltip>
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
			<div className="p-2 border-t flex justify-end">
				<Tooltip>
					<TooltipTrigger
						render={
							<Button variant="secondary" size="sm">
								Generate <Sparkles />
							</Button>
						}
					/>
					<TooltipContent side="left">
						Magically generate schedule
					</TooltipContent>
				</Tooltip>
			</div>
		</>
	);

	return (
		<main className="flex flex-1">
			<ResizablePanelGroup
				orientation="horizontal"
				onLayoutChange={(l) => {
					setSidebarCollapsed(l.sidebar <= 10);
				}}
			>
				<ResizablePanel
					id="sidebar"
					minSize={240}
					maxSize={500}
					defaultSize={250}
					collapsible
					collapsedSize={8}
					className={cn(
						"overflow-hidden! gap-2 flex flex-col",
						sidebarCollapsed && "opacity-0",
					)}
				>
					{sidebar}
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
							id="courses"
							minSize={210}
							defaultSize="50%"
							className={cn("overflow-hidden", courseCollapsed && "opacity-0")}
						>
							{courseAndSection}
						</ResizablePanel>
						<ResizableHandle withHandle />
						<ResizablePanel
							id="preview"
							panelRef={setPreviewPanelRef}
							minSize={170}
							defaultSize="50%"
							collapsible
							collapsedSize={8}
							className={cn("overflow-hidden", previewCollapsed && "opacity-0")}
						>
							{preview}
						</ResizablePanel>
					</ResizablePanelGroup>
				</ResizablePanel>
			</ResizablePanelGroup>
		</main>
	);
}
