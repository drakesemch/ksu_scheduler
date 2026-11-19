import { useHotkey } from "@tanstack/react-hotkeys";
import { createFileRoute, useParams } from "@tanstack/react-router";
import { createStore, useSelector } from "@tanstack/react-store";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { cn } from "cn";
import { deepmerge } from "deepmerge-ts";
import {
	AlertCircle,
	Asterisk,
	BookBookmark,
	BookHeart,
	CalendarClock,
	Check,
	CircleCheck,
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
	Sigma,
	Sparkles,
	Square,
	Trash,
	Workflow,
	X,
	XCircle,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { usePanelCallbackRef } from "react-resizable-panels";
import TabsRoot, {
	TabsIndicator,
	TabsList,
	TabsPanel,
	TabsTab,
} from "@/components/smoothui/tabs";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
	Dialog,
	DialogClose,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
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
import {
	type EnrollmentState,
	enrollmentStates,
	type ProjectData,
	type ProjectState,
} from "@/types/projects";
import type { CourseState, SemesterState } from "@/types/semesters";

const store = createStore({
	projectData: {
		name: "",
		semester_id: "",
		state: "Future" as EnrollmentState,
		classes: [] as string[],
	} satisfies ProjectData,
	refs: {
		previewPanel: null as ReturnType<typeof usePanelCallbackRef> | null,
		courseSearch: {
			searchBox: null as HTMLInputElement | null,
			listedCourses: null as HTMLButtonElement[] | null,
		},
	},
	backendData: {
		semesters: [] as SemesterState,
		coursesSearched: [] as CourseState[1],
	},
	appState: {
		projectId: "",
		loaded: false,
		saved: true,
		defaultScheduleName: "",
		sidebarCollapsed: false,
		previewCollapsed: false,
		selectionTabSelection: "course" as "course" | "section",
		previewTabSelection: "list" as "list" | "week",
		courseSearch: {
			open: false,
			search: "",
			quieriedEmpty: true,
			selection: 0,
			animate: true,
		},
	},
});

type DeepPartial<T> = T extends object
	? {
			[P in keyof T]?: DeepPartial<T[P]>;
		}
	: T;

type StoreUpdateParam = DeepPartial<typeof store.state>;

function updateStore(
	newS: StoreUpdateParam | ((s: typeof store.state) => StoreUpdateParam),
) {
	return store.setState((s) =>
		deepmerge(
			s,
			typeof newS === "function"
				? (newS(s) as typeof store.state)
				: (newS as typeof store.state),
			{ arrayMerge: (_: unknown[], n: unknown[]) => n },
		),
	);
}

function save() {
	invoke("save_project", { id: store.state.appState.projectId });
	updateStore({
		appState: {
			saved: true,
		},
	});
}

export const Route = createFileRoute("/view/$id")({
	component: HomeComponent,
});

function HomeComponent() {
	const { id: projectId } = useParams({
		from: "/view/$id",
	});
	const [previewPanelRef, setPreviewPanelRef] = usePanelCallbackRef();

	useEffect(() => {
		updateStore({
			appState: {
				projectId: projectId,
			},
		});
	}, [projectId]);

	useEffect(() => {
		updateStore({
			refs: {
				previewPanel: [previewPanelRef, setPreviewPanelRef],
			},
		});
	}, [previewPanelRef, setPreviewPanelRef]);

	useEffect(() => {
		let prevState = store.state;
		const listener = store.subscribe((state) => {
			if (!state.appState.loaded) return;
			if (
				JSON.stringify(state.projectData) ===
				JSON.stringify(prevState.projectData)
			)
				return;
			prevState = state;

			updateStore({
				appState: {
					saved: false,
				},
			});

			invoke("set_project_data", {
				id: state.appState.projectId,
				data: state.projectData,
			});
		});

		return () => listener.unsubscribe();
	}, []);

	useEffect(() => {
		let prevState = store.state;
		const listener = store.subscribe(async (state) => {
			if (!state.appState.loaded) return;
			if (
				state.projectData.semester_id === prevState.projectData.semester_id &&
				state.appState.courseSearch.search ===
					prevState.appState.courseSearch.search
			)
				return;
			prevState = state;

			const search = state.appState.courseSearch.search;

			const call = await invoke<CourseState>("search_courses", {
				semesterId: state.projectData.semester_id,
				search: search,
			});
			if (call[0] !== search) return;

			updateStore({
				backendData: {
					coursesSearched: call[1],
				},
				refs: {
					courseSearch: {
						listedCourses: [],
					},
				},
				appState: {
					courseSearch: {
						quieriedEmpty: search.trim() === "",
						selection: 0,
					},
				},
			});

			invoke("set_project_data", {
				id: state.appState.projectId,
				data: state.projectData,
			});
		});

		return () => listener.unsubscribe();
	}, []);

	useEffect(() => {
		let prevState = store.state;
		const listener = store.subscribe(async (state) => {
			if (!state.appState.loaded) return;
			if (
				state.appState.courseSearch.selection ===
				prevState.appState.courseSearch.selection
			)
				return;
			prevState = state;

			state.refs.courseSearch.listedCourses?.[
				state.appState.courseSearch.selection
			]?.scrollIntoView({
				behavior: "instant",
				block: "nearest",
				inline: "center",
			});
		});

		return () => listener.unsubscribe();
	}, []);

	useEffect(() => {
		let timeout: ReturnType<typeof setTimeout> | null = null;
		let prevState = store.state;
		const listener = store.subscribe(async (state) => {
			if (!state.appState.loaded) return;
			if (
				state.appState.courseSearch.animate ===
					prevState.appState.courseSearch.animate ||
				state.appState.courseSearch.animate === false
			)
				return;
			prevState = state;
			if (timeout) clearTimeout(timeout);

			timeout = setTimeout(() => {
				updateStore({
					appState: {
						courseSearch: {
							animate: true,
						},
					},
				});
			}, 400);
		});

		return () => {
			if (timeout) clearTimeout(timeout);
			listener.unsubscribe();
		};
	}, []);

	useEffect(() => {
		const keydownListener = (_evt: KeyboardEvent) => {
			const searchBox = store.state.refs.courseSearch.searchBox;
			if (document.activeElement !== searchBox) {
				searchBox?.focus();
			}
		};

		let prevState = store.state;
		const listener = store.subscribe(async (state) => {
			if (!state.appState.loaded) return;
			if (
				state.appState.courseSearch.open ===
				prevState.appState.courseSearch.open
			)
				return;
			prevState = state;

			if (state.appState.courseSearch.open === false) {
				window.removeEventListener("keydown", keydownListener);
				return;
			}

			window.addEventListener("keydown", keydownListener);
		});

		return () => {
			window.removeEventListener("keydown", keydownListener);
			listener.unsubscribe();
		};
	}, []);

	useEffect(() => {
		listen<SemesterState>("semesters", (ev) => {
			const semesters = ev.payload;
			updateStore((s) => {
				const semester_id =
					s.projectData.semester_id || semesters.at(0)?.id || "";
				return {
					backendData: {
						semesters: semesters,
					},
					projectData: {
						semester_id: semester_id,
					},
					appState: {
						defaultScheduleName: `${semesters.find((s) => s.id === semester_id)?.name ?? "Untitled"} Schedule`,
					},
				};
			});
		});
	}, []);

	useEffect(() => {
		listen<ProjectState>("projects", (ev) => {
			if (store.state.appState.loaded) return;
			const project = ev.payload.find(
				(p) => p.id === store.state.appState.projectId,
			);
			updateStore({
				appState: {
					saved: project?.saved ?? true,
					loaded: true,
				},
				projectData: project?.data ?? undefined,
			});
		});
	}, []);

	useHotkey("Mod+S", save);

	const sidebarCollapsed = useSelector(
		store,
		(s) => s.appState.sidebarCollapsed,
	);
	const previewCollapsed = useSelector(
		store,
		(s) => s.appState.previewCollapsed,
	);

	return (
		<main className="flex flex-1">
			<ResizablePanelGroup
				orientation="horizontal"
				onLayoutChange={(l) => {
					updateStore({
						appState: {
							sidebarCollapsed: Object.values(l)[0] <= 10,
						},
					});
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
					<Sidebar />
				</ResizablePanel>
				<ResizableHandle withHandle />
				<ResizablePanel
					minSize={400}
					className="overflow-hidden gap-2 flex flex-col"
				>
					<ResizablePanelGroup
						orientation="horizontal"
						onLayoutChange={(l) =>
							updateStore({
								appState: {
									previewCollapsed: Object.values(l)[1] <= 10,
								},
							})
						}
					>
						<ResizablePanel
							id="courses"
							minSize={240}
							defaultSize="50%"
							className={cn("overflow-hidden")}
						>
							<SelectionPanel />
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
							<PreviewPanel />
						</ResizablePanel>
					</ResizablePanelGroup>
				</ResizablePanel>
			</ResizablePanelGroup>
		</main>
	);
}

function Sidebar() {
	// App State
	const projectId = useSelector(store, (s) => s.appState.projectId);
	const saved = useSelector(store, (s) => s.appState.saved);

	// Backend Data
	const semesters = useSelector(store, (s) => s.backendData.semesters);

	// Project Data
	const name = useSelector(store, (s) => s.projectData.name);
	const defaultScheduleName = useSelector(
		store,
		(s) => s.appState.defaultScheduleName,
	);
	const state = useSelector(store, (s) => s.projectData.state);
	const selectedSemester = useSelector(store, (s) => s.projectData.semester_id);

	return (
		<>
			<ScrollArea className="flex flex-col w-full h-36 flex-1 overflow-y-clip">
				<div className="p-2">
					<h2 className="text-md font-bold">Schedule Details</h2>
					{/** biome-ignore lint/a11y/noLabelWithoutControl: Input component is control */}
					<label>
						<span className="text-xs text-muted-foreground pb-1">
							Schedule Name
						</span>
						<Input
							placeholder={defaultScheduleName ?? ""}
							className="text-sm h-8"
							onDoubleClick={() => name === "" && store}
							value={name}
							onChange={(e) =>
								updateStore({ projectData: { name: e.target.value } })
							}
							autoCapitalize="none"
							autoCorrect="off"
							autoComplete="off"
							spellCheck={false}
						/>
					</label>
					{/** biome-ignore lint/a11y/noLabelWithoutControl: Select component is control */}
					<label>
						<span className="text-xs text-muted-foreground pb-1">
							Planning State
						</span>
						<Select
							items={enrollmentStates.map((s) => ({
								label: (
									<>
										<s.icon /> {s.label}
									</>
								),
								value: s.id,
							}))}
							value={state}
							onValueChange={(v) =>
								updateStore({ projectData: { state: v || "Future" } })
							}
						>
							<SelectTrigger
								className={cn("w-full", semesters.length === 0 && "hidden")}
							>
								<SelectValue placeholder="Spring 1970" />
							</SelectTrigger>
							<SelectContent>
								<SelectGroup>
									{enrollmentStates.map((s) => (
										<SelectItem key={s.id} value={s.id}>
											<div className="flex items-center gap-1.5">
												<s.icon /> {s.label}
											</div>
										</SelectItem>
									))}
								</SelectGroup>
							</SelectContent>
						</Select>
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
								value={selectedSemester}
								onValueChange={(v) =>
									updateStore({
										projectData: {
											semester_id: v || semesters.at(0)?.id || "",
										},
									})
								}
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
												<div className="text-xs -mr-0.5 text-muted-foreground h-full my-auto">
													{(() => {
														switch (s.download_state) {
															case "Downloaded":
																return <CircleCheck />;
															case "Downloading":
															case "Queued":
																return <Spinner />;
															case "None":
																return <XCircle className="opacity-0" />;
														}
													})()}
												</div>
												<span>{s.name}</span>
											</SelectItem>
										))}
									</SelectGroup>
								</SelectContent>
							</Select>
						</div>
					</label>
					<div className="flex items-center justify-between -mt-1 -mb-2">
						<span className="text-xs text-muted-foreground pl-2 flex items-center gap-1">
							{(() => {
								switch (
									semesters.find((sem) => sem.id === selectedSemester)
										?.download_state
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
									(sem) => sem.id === selectedSemester,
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
									semesters.find((sem) => sem.id === selectedSemester)
										?.download_state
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
					<Separator className="mt-2" />
				</div>
			</ScrollArea>
			<div className="border-t p-2 flex items-center justify-between">
				<Tooltip>
					<TooltipTrigger
						render={
							<Button
								variant="ghost"
								size="sm"
								onClick={() => save}
								disabled={saved}
							>
								{saved ? (
									<>
										<Check /> Saved
									</>
								) : (
									<>
										<Save /> Save
									</>
								)}
							</Button>
						}
					/>
					<TooltipContent side="right">
						Save{saved && "d"} to Disk
					</TooltipContent>
				</Tooltip>
				<Tooltip>
					<TooltipTrigger
						render={
							<Dialog>
								<DialogTrigger
									render={<Button size="sm" variant="destructive" />}
								>
									Delete <Trash />
								</DialogTrigger>
								<DialogContent className="w-[max(calc(100vw-2rem),80ch)]">
									<DialogHeader>
										<DialogTitle className="text-lg font-black">
											Delete "{name || defaultScheduleName}"?
										</DialogTitle>
										<DialogDescription>
											This action is irreversible!
										</DialogDescription>
									</DialogHeader>
									<DialogFooter>
										<DialogClose>
											<Button variant="secondary">
												<X /> Cancel
											</Button>
										</DialogClose>
										<Button
											variant="destructive"
											onClick={async () =>
												await invoke("delete_project", { id: projectId })
											}
										>
											<Trash /> Delete Forever
										</Button>
									</DialogFooter>
								</DialogContent>
							</Dialog>
						}
					/>
					<TooltipContent side="left">Delete Schedule</TooltipContent>
				</Tooltip>
			</div>
		</>
	);
}

function CourseSearch() {
	// App State
	const dialogOpen = useSelector(store, (s) => s.appState.courseSearch.open);
	const animate = useSelector(store, (s) => s.appState.courseSearch.animate);
	const quieriedEmpty = useSelector(
		store,
		(s) => s.appState.courseSearch.quieriedEmpty,
	);
	const search = useSelector(store, (s) => s.appState.courseSearch.search);
	const selection = useSelector(
		store,
		(s) => s.appState.courseSearch.selection,
	);

	// Backend Data
	const semesters = useSelector(store, (s) => s.backendData.semesters);
	const courses = useSelector(store, (s) => s.backendData.coursesSearched);

	// Project Data
	const selectedSemester = useSelector(store, (s) => s.projectData.semester_id);

	return (
		<Dialog
			open={dialogOpen}
			onOpenChange={(v) =>
				updateStore({ appState: { courseSearch: { open: v } } })
			}
		>
			<DialogTrigger
				render={
					<Button
						variant="secondary"
						size="sm"
						disabled={
							semesters.find((s) => s.id === selectedSemester)
								?.download_state !== "Downloaded"
						}
					>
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
						className="p-0 pl-4 border-none bg-transparent flex-[unset] font-mono h-8! pr-0!"
						placeholder="Search for a class..."
						value={search}
						style={{
							width: `calc(0.5rem + ${search.length || 21}ch)`,
						}}
						onKeyDown={(evt) => {
							let managed = true;
							switch (evt.key) {
								case "Home":
									updateStore({ appState: { courseSearch: { selection: 0 } } });
									break;
								case "End":
									updateStore({
										appState: {
											courseSearch: { selection: courses.length - 1 },
										},
									});
									break;
								case "ArrowUp":
									updateStore((s) => ({
										appState: {
											courseSearch: {
												selection:
													(s.appState.courseSearch.selection -
														1 +
														courses.length) %
													courses.length,
											},
										},
									}));
									break;
								case "ArrowDown":
									updateStore((s) => ({
										appState: {
											courseSearch: {
												selection:
													(s.appState.courseSearch.selection +
														1 +
														courses.length) %
													courses.length,
											},
										},
									}));
									break;
								default:
									managed = false;
									break;
							}
							if (managed) evt.preventDefault();
							updateStore({
								appState: {
									courseSearch: {
										animate: false,
									},
								},
							});
						}}
						autoCapitalize="none"
						autoCorrect="off"
						autoComplete="off"
						spellCheck={false}
						onChange={(v) =>
							updateStore({
								appState: {
									courseSearch: {
										search: v.target.value,
									},
								},
							})
						}
						ref={(r) =>
							updateStore({
								refs: {
									courseSearch: {
										searchBox: r,
									},
								},
							} as StoreUpdateParam)
						}
					/>
					<InputGroupAddon
						align="inline-end"
						className="flex-1 text-left! justify-start font-mono pl-0 -translate-x-0.5"
					>
						<div
							className="max-w-full truncate"
							// biome-ignore lint/security/noDangerouslySetInnerHtml: OK
							dangerouslySetInnerHTML={{
								__html: (() => {
									const c = courses[selection];
									if (search.trim() === "" || quieriedEmpty || !c) {
										return "";
									}
									const selectedLabel = `${c.course_id}: ${c.course_name}`;

									if (
										selectedLabel.toLowerCase().startsWith(search.toLowerCase())
									) {
										return selectedLabel
											.replace(
												new RegExp(search.replaceAll("\\", "\\\\"), "i"),
												"",
											)
											.replaceAll(" ", "&nbsp;");
									} else {
										return `${search.endsWith(" ") ? "" : " "}— ${selectedLabel}`.replaceAll(
											" ",
											"&nbsp;",
										);
									}
								})(),
							}}
						/>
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
								Close Search
								<Kbd className="text-[0.5rem] h-4 -mr-0.5">esc</Kbd>
							</TooltipContent>
						</Tooltip>
					</InputGroupAddon>
				</InputGroup>
				<div className="flex h-80 -my-2">
					<div className="flex-1 flex flex-col gap-1 pl-2 pr-1 pt-2">
						<span className="text-xs text-muted-foreground font-bold flex items-center gap-1 pl-1">
							<Search className="stroke-3" /> Results
						</span>
						<ScrollArea
							className="flex flex-col w-full h-36 flex-1 pt-1 overflow-y-clip [&>div]:scroll-p-2"
							overflowEdgeThreshold={10000}
						>
							<div className="pr-3 flex flex-col gap-1 pb-2">
								{courses.map((c, i) => (
									<button
										type="button"
										key={c.course_id}
										ref={(btn) =>
											updateStore(
												(s) =>
													({
														refs: {
															courseSearch: {
																listedCourses: [
																	...(s.refs.courseSearch.listedCourses ?? []),
																	btn,
																],
															},
														},
													}) as StoreUpdateParam,
											)
										}
										onClick={() =>
											updateStore({
												appState: { courseSearch: { selection: i } },
											})
										}
										onDoubleClick={() =>
											updateStore({
												appState: {
													courseSearch: {
														search: `${c.course_id}: ${c.course_name}`,
													},
												},
											})
										}
										className={cn(
											"group/btn pr-4 px-2 py-2 rounded-md flex items-center gap-2 hover:bg-foreground/5",
											i === selection && "bg-primary/20 hover:bg-primary/30",
											animate && "transition-all",
										)}
									>
										<div
											className={cn(
												"rounded-full w-1 shrink-0 bg-black opacity-0 group-hover/btn:h-2 group-hover/btn:opacity-20",
												i === selection &&
													"bg-primary h-3 opacity-90 group-hover/btn:h-4 group-hover/btn:opacity-100",
												animate && "transition-all",
											)}
										/>
										<span
											className="flex-1 truncate text-start w-full"
											// biome-ignore lint/security/noDangerouslySetInnerHtml: safe data from rust backend
											dangerouslySetInnerHTML={{
												__html: `${c.course_id}: ${c.course_name}`,
											}}
										/>
									</button>
								))}
							</div>
						</ScrollArea>
					</div>
					<div className="flex-1 flex flex-col gap-2 border-l py-2 px-4">
						<span className="text-xs text-muted-foreground font-bold flex items-center gap-1">
							<Info className="stroke-3" /> Details
						</span>
						{(() => {
							const course = courses[selection];
							const minCredHours = course?.credit_hours.min;
							const maxCredHours = course?.credit_hours.max;

							const kscRegex = /K-State (?:Core: |)(\d)/;

							const kscReq = course?.additional_information.find(
								(i) => i.search(kscRegex) !== -1,
							);

							const kscReqShort = kscReq?.match(kscRegex)?.at(1);

							return (
								<>
									<h2 className="text-xl font-bold flex items-start gap-2">
										<BookBookmark className="stroke-3 shrink-0 mt-1.5" />{" "}
										<span
											className="h-20 line-clamp-3"
											// biome-ignore lint/security/noDangerouslySetInnerHtml: safe data from rust backend
											dangerouslySetInnerHTML={{
												__html: `${course?.course_id}: ${course?.course_name}`,
											}}
										/>
									</h2>
									<span className="text-xs text-muted-foreground flex items-start gap-2">
										<Workflow className="shrink-0 mx-1 stroke-foreground stroke-2" />
										<div>
											<div className="text-foreground font-bold">
												Section Types:
											</div>
											<ol className="list-disc ml-4 mt-1 h-16">
												{course?.section_types.map((t) => (
													<li key={t}>{t}</li>
												))}
											</ol>
										</div>
									</span>
									<span className="text-xs text-muted-foreground flex items-start gap-2">
										<Coins className="shrink-0 mx-1 stroke-foreground stroke-2" />
										<div className="flex items-center gap-1">
											<div className="text-foreground font-bold w-[11ch]">
												Credit Hours:
											</div>
											<span className="px-1">
												<code className="font-mono">
													{minCredHours}
													{minCredHours !== maxCredHours && `–${maxCredHours}`}
												</code>{" "}
												credit hours
											</span>
										</div>
									</span>
									<span className="text-xs text-muted-foreground flex items-start gap-2">
										<Asterisk className="shrink-0 mx-1 stroke-foreground stroke-2" />
										<div className="flex items-center gap-1 truncate">
											<div className="text-foreground font-bold w-[11ch]">
												K-State Core:
											</div>
											{kscReq ? (
												<Tooltip>
													<TooltipTrigger className="border-b px-1 flex items-center gap-1">
														K-State Core {kscReqShort}
														<Info className="text-[0.5rem]" />
													</TooltipTrigger>
													<TooltipContent className="bg-background border">
														{kscReq}
													</TooltipContent>
												</Tooltip>
											) : (
												<Tooltip>
													<TooltipTrigger className="border-b px-1 flex items-center gap-1">
														None <Info className="text-[0.5rem]" />
													</TooltipTrigger>
													<TooltipContent className="bg-background border">
														This course doesn't fulfil any KSC requirements
													</TooltipContent>
												</Tooltip>
											)}
										</div>
									</span>
								</>
							);
						})()}
						<DialogClose
							render={
								<Button
									variant="secondary"
									className="mt-auto ml-auto -mr-4 rounded-lg"
								>
									Select
									<Kbd className="text-primary! bg-primary/10!">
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
}

function SelectionPanel() {
	// Project Data
	const selectedSemester = useSelector(store, (s) => s.projectData.semester_id);

	// App State
	const selection = useSelector(store, (s) => s.appState.selectionTabSelection);
	const previewCollapsed = useSelector(
		store,
		(s) => s.appState.previewCollapsed,
	);

	// Refs
	const previewPanelRef = useSelector(store, (s) => s.refs.previewPanel?.[0]);

	// Backend Data
	const semesters = useSelector(store, (s) => s.backendData.semesters);

	return (
		<>
			<TabsRoot
				className="w-auto h-[calc(100%-3rem-1px)] overflow-hidden"
				value={selection}
				onValueChange={(v) =>
					updateStore({ appState: { selectionTabSelection: v } })
				}
			>
				<TabsList variant="underline">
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
			<div className="p-2 border-t flex justify-between">
				{(() => {
					if (
						semesters.find((s) => s.id === selectedSemester)?.download_state ===
						"None"
					) {
						return (
							<span className="text-xs text-destructive flex gap-1 items-center">
								<AlertCircle /> Not Downloaded
							</span>
						);
					}
					if (
						semesters.find((s) => s.id === selectedSemester)?.download_state !==
						"Downloaded"
					) {
						return (
							<span className="text-xs text-muted-foreground flex gap-1 items-center">
								<Spinner /> Downloading...
							</span>
						);
					}
					return (
						<span className="text-xs text-muted-foreground flex gap-1 items-center">
							<Sigma /> 0 credit hours
						</span>
					);
				})()}
				<Tooltip>
					<TooltipTrigger render={<CourseSearch />} />
					<TooltipContent side="left">
						Add Class <Kbd>=</Kbd>
					</TooltipContent>
				</Tooltip>
			</div>
		</>
	);
}

function PreviewPanel() {
	// App State
	const selection = useSelector(store, (s) => s.appState.previewTabSelection);

	return (
		<>
			<TabsRoot
				className="w-auto h-[calc(100%-3rem-1px)] overflow-hidden"
				value={selection}
				onValueChange={(v) =>
					updateStore({ appState: { previewTabSelection: v } })
				}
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
}
