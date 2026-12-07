import { useHotkey } from "@tanstack/react-hotkeys";
import { createFileRoute, useParams } from "@tanstack/react-router";
import { useSelector } from "@tanstack/react-store";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { openUrl } from "@tauri-apps/plugin-opener";
import { cn } from "cn";
import {
	AlertCircle,
	Asterisk,
	BatteryWarning,
	BookBookmark,
	BookHeart,
	Building,
	Calculator,
	CalendarClock,
	Check,
	ChevronLeft,
	ChevronRight,
	CircleCheck,
	Clock,
	ClockAlert,
	Coins,
	CornerDownLeft,
	Dot,
	Download,
	Eye,
	FaceSlightlyFrowning,
	GraduationCap,
	GripVertical,
	Group,
	Info,
	List,
	ListTree,
	Lock,
	Minus,
	NotebookText,
	Pin,
	Plus,
	Save,
	Search,
	Settings,
	Settings2,
	Shapes,
	Sigma,
	Slash,
	Sparkles,
	Square,
	TextInitial,
	Trash,
	Undo,
	Upload,
	UserPlus,
	UserRoundCheck,
	UsersRound,
	Workflow,
	X,
	XCircle,
} from "lucide-react";
import { Reorder, useDragControls } from "motion/react";
import React, {
	type CSSProperties,
	Fragment,
	type HTMLAttributes,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { useAsync } from "react-async-hook";
import { usePanelCallbackRef } from "react-resizable-panels";
import TabsRoot, {
	TabsIndicator,
	TabsList,
	TabsPanel,
	TabsTab,
} from "@/components/smoothui/tabs";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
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
import {
	Empty,
	EmptyContent,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from "@/components/ui/empty";
import {
	HoverCard,
	HoverCardContent,
	HoverCardTrigger,
} from "@/components/ui/hover-card";
import { Input } from "@/components/ui/input";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupButton,
	InputGroupInput,
} from "@/components/ui/input-group";
import {
	InputOTP,
	InputOTPGroup,
	InputOTPSlot,
} from "@/components/ui/input-otp";
import { Kbd } from "@/components/ui/kbd";
import {
	Popover,
	PopoverContent,
	PopoverTitle,
	PopoverTrigger,
} from "@/components/ui/popover";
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
import { Slider } from "@/components/ui/slider";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@/components/ui/tooltip";
import {
	type AllowablePreference,
	type CourseData,
	enrollmentStates,
	type Generations,
	type GeneratorData,
	type ProjectData,
	type ProjectState,
	salinaStates,
} from "@/types/projects";
import {
	type Course,
	type CourseState,
	type DaysOfWeek,
	daysOfWeek,
	formatStructToText,
	type SemesterState,
} from "@/types/semesters";
import { save, store, updateStore } from "./-view.functions";

export const Route = createFileRoute("/view/$id")({
	component: HomeComponent,
});

function HomeComponent() {
	const { id: projectId } = useParams({
		from: "/view/$id",
	});
	const selectionTabSelection = useSelector(
		store,
		(s) => s.appState.selectionTabSelection,
	);
	const [sidebarPanelRef, setSidebarPanelRef] = usePanelCallbackRef();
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
				sidebarPanel: [sidebarPanelRef, setSidebarPanelRef],
				previewPanel: [previewPanelRef, setPreviewPanelRef],
			},
		});
	}, [
		sidebarPanelRef,
		setSidebarPanelRef,
		previewPanelRef,
		setPreviewPanelRef,
	]);

	useEffect(() => {
		let prevState = store.state;
		const listener = store.subscribe((state) => {
			if (
				JSON.stringify(state.projectData) ===
				JSON.stringify(prevState.projectData)
			)
				return;
			if (!prevState.appState.loaded) {
				prevState = state;
				return;
			}
			prevState = state;

			updateStore({
				appState: {
					saved: false,
				},
			});

			invoke("set_project_data", {
				id: state.appState.projectId,
				data: {
					...state.projectData,
					generator: {
						...state.projectData.generator,
						pinned: state.projectData.generator.pinned ?? {},
					},
				} as ProjectData,
			});
		});

		return () => listener.unsubscribe();
	}, []);

	useEffect(() => {
		const listener = store.subscribe((state) => {
			const sorted = state.projectData.generator.breaks.sort(
				(a, b) =>
					a[1].start.hour - b[1].start.hour ||
					a[1].start.minute - b[1].start.minute ||
					a[1].end.hour - b[1].end.hour ||
					a[1].end.minute - b[1].end.minute,
			);

			if (
				JSON.stringify(sorted) ===
				JSON.stringify(state.projectData.generator.breaks)
			)
				return;

			updateStore({
				projectData: {
					generator: {
						breaks: sorted,
					},
				},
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
					prevState.appState.courseSearch.search &&
				state.projectData.salina_courses ===
					prevState.projectData.salina_courses
			)
				return;
			prevState = state;

			const search = state.appState.courseSearch.search;

			const call = await invoke<CourseState>("search_courses", {
				salinaCourses: state.projectData.salina_courses,
				semesterId: state.projectData.semester_id,
				search: search,
			});
			if (call[0] !== search) return;

			const semesters = state.backendData.semesters;

			updateStore({
				backendData: {
					coursesSearched: call[1],
				},
				appState: {
					defaultScheduleName: `${semesters.find((s) => s.id === state.projectData.semester_id)?.name ?? "Untitled"} Schedule`,
					courseSearch: {
						quieriedEmpty: search.trim() === "",
						selection: 0,
					},
				},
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
		let timeout: ReturnType<typeof setTimeout> | null = null;
		let prevState = store.state;
		const listener = store.subscribe(async (state) => {
			if (!state.appState.loaded) return;
			if (
				state.appState.sectionSearch.animate ===
					prevState.appState.sectionSearch.animate ||
				state.appState.sectionSearch.animate === false
			)
				return;
			prevState = state;
			if (timeout) clearTimeout(timeout);

			timeout = setTimeout(() => {
				updateStore({
					appState: {
						sectionSearch: {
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
				projectData: project?.data,
			});
		});
	}, []);

	useHotkey("Mod+S", save);

	const openPrimaryDialog = useCallback(() => {
		if (selectionTabSelection === "courses") {
			if (
				store
					.get()
					.backendData.semesters.find(
						(s) => s.id === store.get().projectData.semester_id,
					)?.download_state !== "Downloaded"
			)
				return;
			updateStore({
				appState: {
					courseSearch: {
						open: true,
					},
				},
			});
		} else {
			if (
				store
					.get()
					.backendData.semesters.find(
						(s) => s.id === store.get().projectData.semester_id,
					)?.download_state !== "Downloaded"
			)
				return;
			updateStore({
				appState: {
					generator: {
						open: true,
					},
				},
			});
		}
	}, [selectionTabSelection]);

	useHotkey("=", openPrimaryDialog);
	useHotkey("Shift+=", openPrimaryDialog);

	useHotkey("\\", () => {
		updateStore((s) => ({
			appState: {
				sidebarCollapsed: !s.appState.sidebarCollapsed,
			},
		}));
		if (store.state.refs.sidebarPanel) {
			if (!store.state.appState.sidebarCollapsed) {
				store.state.refs.sidebarPanel[0]?.expand();
			} else {
				store.state.refs.sidebarPanel[0]?.collapse();
			}
		}
	});
	useHotkey("C", () => {
		updateStore({
			appState: {
				selectionTabSelection: "courses",
			},
		});
	});
	useHotkey("G", () => {
		updateStore({
			appState: {
				selectionTabSelection: "generator",
			},
		});
	});
	useHotkey("P", () => {
		updateStore((s) => ({
			appState: {
				preview: {
					collapsed: !s.appState.preview.collapsed,
				},
			},
		}));
		if (store.state.refs.previewPanel) {
			if (!store.state.appState.preview.collapsed) {
				store.state.refs.previewPanel[0]?.expand();
			} else {
				store.state.refs.previewPanel[0]?.collapse();
			}
		}
	});
	useHotkey("L", () => {
		updateStore({
			appState: {
				preview: {
					collapsed: false,
					selection: "list",
				},
			},
		});
		if (store.state.refs.previewPanel) {
			store.state.refs.previewPanel[0]?.expand();
		}
	});
	useHotkey("W", () => {
		updateStore({
			appState: {
				preview: {
					collapsed: false,
					selection: "week",
				},
			},
		});
		if (store.state.refs.previewPanel) {
			store.state.refs.previewPanel[0]?.expand();
		}
	});

	const sidebarCollapsed = useSelector(
		store,
		(s) => s.appState.sidebarCollapsed,
	);
	const previewCollapsed = useSelector(
		store,
		(s) => s.appState.preview.collapsed,
	);

	return (
		<main className="flex flex-1">
			<ResizablePanelGroup
				orientation="horizontal"
				onLayoutChange={(l) => {
					updateStore({
						appState: {
							sidebarCollapsed: Object.values(l)[0] <= 10,
							preview: {
								collapsed: Object.values(l)[2] <= 10,
							},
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
					panelRef={setSidebarPanelRef}
				>
					<Sidebar />
				</ResizablePanel>
				<ResizableHandle withHandle />
				<ResizablePanel
					id="courses"
					minSize={360}
					defaultSize="50%"
					className={cn("overflow-hidden")}
				>
					<SelectionPanel />
				</ResizablePanel>
				<ResizableHandle withHandle />
				<ResizablePanel
					id="preview"
					panelRef={setPreviewPanelRef}
					minSize={400}
					defaultSize="50%"
					collapsible
					collapsedSize={8}
					className={cn("overflow-hidden", previewCollapsed && "opacity-0")}
				>
					<PreviewPanel />
				</ResizablePanel>
			</ResizablePanelGroup>
			<Generator />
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
	const salinaState = useSelector(store, (s) => s.projectData.salina_courses);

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
							onDoubleClick={() =>
								name === "" &&
								updateStore({
									projectData: {
										name: defaultScheduleName ?? "",
									},
								})
							}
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
					<Separator className="my-2" />
					{/** biome-ignore lint/a11y/noLabelWithoutControl: Select component is control */}
					<label>
						<span className="text-xs text-muted-foreground pb-1">Regions</span>
						<div className="stack">
							{semesters.length === 0 && <Skeleton className="w-full h-8" />}
							<Select
								value={salinaState}
								items={salinaStates.map((s) => ({
									label: (
										<>
											<s.icon /> {s.label}
										</>
									),
									value: s.id,
								}))}
								onValueChange={(v) =>
									updateStore({
										projectData: {
											salina_courses: v as "Include",
										},
									})
								}
							>
								<SelectTrigger className="w-full">
									<SelectValue />
								</SelectTrigger>
								<SelectContent>
									<SelectGroup>
										{salinaStates.map((s) => (
											<SelectItem key={s.id} value={s.id}>
												<div className="flex items-center gap-1.5">
													<s.icon /> {s.label}
												</div>
											</SelectItem>
										))}
									</SelectGroup>
								</SelectContent>
							</Select>
						</div>
					</label>
				</div>
			</ScrollArea>
			<div className="border-t p-2 flex items-center justify-between">
				<Tooltip>
					<TooltipTrigger
						render={
							<Button
								variant="ghost"
								size="sm"
								className={cn("transition-none", saved && "-ml-2 text-xs")}
								onClick={save}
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
					<TooltipContent side="right">Save to Disk</TooltipContent>
				</Tooltip>
				<Tooltip>
					<Dialog>
						<DialogTrigger>
							<TooltipTrigger
								render={
									<Button size="sm" variant="destructive">
										Delete <Trash />
									</Button>
								}
							/>
							<TooltipContent side="left">Delete Schedule</TooltipContent>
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
				</Tooltip>
			</div>
		</>
	);
}

function CourseSearch() {
	// App State
	const sectionPreviewOpen = useSelector(
		store,
		(s) => s.appState.sectionSearch.open,
	);
	const [wasDialogOpen, setWasDialogOpen] = useState(false);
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
	const addedCourses = useSelector(store, (s) => s.projectData.courses);

	const searchBoxRef = useRef<HTMLInputElement>(null);
	const buttonRefs = useRef<HTMLButtonElement[]>([]);

	const courseAlreadyAdded = useMemo(
		() =>
			addedCourses.some((c) => c.course_id === courses[selection].course_id),
		[addedCourses.some, courses, selection],
	);

	const select = useCallback(() => {
		const course = courses[selection];
		if (courseAlreadyAdded) return;

		updateStore((s) => ({
			projectData: {
				courses: [
					...s.projectData.courses,
					{
						course_id: course.course_id,
						credit_hours: course.credit_hours.max,
						order: s.projectData.courses.length,
						notes: "",
						sections: [],
					} as CourseData,
				],
			},
			appState: {
				courseSearch: {
					open: false,
					search: "",
				},
				generator: {
					stale: true,
				},
			},
		}));
	}, [courses, selection, courseAlreadyAdded]);

	useEffect(() => {
		buttonRefs.current[selection]?.scrollIntoView({
			behavior: "instant",
			block: "nearest",
			inline: "center",
		});
	}, [selection]);

	// biome-ignore lint/correctness/useExhaustiveDependencies: intentionaly side effect
	useEffect(() => {
		const value = dialogOpen;
		return () => setWasDialogOpen(value);
	}, [dialogOpen, sectionPreviewOpen]);

	useEffect(() => {
		if (!dialogOpen) return;
		if (sectionPreviewOpen) return;

		searchBoxRef.current?.focus();

		const keydownListener = (evt: KeyboardEvent) => {
			if (document.activeElement !== searchBoxRef.current) {
				searchBoxRef.current?.focus();
			}

			if (evt.key === "Enter") {
				select();
			}
		};
		document.body.addEventListener("keydown", keydownListener);

		return () => document.body.removeEventListener("keydown", keydownListener);
	}, [select, dialogOpen, sectionPreviewOpen]);

	return (
		<Dialog
			open={dialogOpen}
			onOpenChange={(v) =>
				updateStore({ appState: { courseSearch: { open: v } } })
			}
		>
			<Tooltip>
				<TooltipTrigger
					render={
						<DialogTrigger
							render={
								<Button
									size="sm"
									variant="secondary"
									disabled={
										semesters.find((s) => s.id === selectedSemester)
											?.download_state !== "Downloaded"
									}
								>
									Add Course <Plus />
								</Button>
							}
						/>
					}
				/>
				<TooltipContent side="left">
					Add Course <Kbd>=</Kbd>
				</TooltipContent>
			</Tooltip>
			<DialogContent
				className="p-2 w-[80ch]! max-w-[calc(100vw-2rem)]! gap-2 rounded-xl z-20"
				overlayClassName={cn(
					"z-20",
					dialogOpen === wasDialogOpen && "duration-0!",
					sectionPreviewOpen && "opacity-0",
				)}
			>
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
							if (sectionPreviewOpen) {
								evt.preventDefault();
								return;
							}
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
								case "Tab": {
									const c = courses[selection];
									const autocompletedValue = `${c.course_id}: ${c.course_name}`;

									if (searchBoxRef.current?.value === autocompletedValue) {
										return;
									}

									evt.preventDefault();
									updateStore({
										appState: {
											courseSearch: {
												search: `${c.course_id}: ${c.course_name}`,
											},
										},
									});
									return;
								}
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
						onKeyUp={(evt) => {
							if (evt.key === "Alt") {
								evt.preventDefault();
								updateStore({
									appState: {
										sectionSearch: {
											open: true,
											course: courses[selection],
										},
									},
								});
								return;
							}
						}}
						autoCapitalize="none"
						autoCorrect="off"
						autoComplete="off"
						spellCheck={false}
						onChange={(v) => {
							if (sectionPreviewOpen) {
								return;
							}
							updateStore({
								appState: {
									courseSearch: {
										search: v.target.value,
									},
								},
							});
						}}
						ref={searchBoxRef}
					/>
					<InputGroupAddon
						align="inline-end"
						className="flex-1 text-left! justify-start font-mono pl-0 -translate-x-0.5 w-full"
					>
						{/** biome-ignore lint/a11y/useKeyWithClickEvents: as if this were a text field... but it's not */}
						{/** biome-ignore lint/a11y/noStaticElementInteractions: as if this were a text field... but it's not */}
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
							onClick={() => {
								searchBoxRef.current?.setSelectionRange(
									searchBoxRef.current.value.length,
									searchBoxRef.current.value.length,
								);
							}}
							onDoubleClick={() => {
								const c = courses[selection];
								const autocompletedValue = `${c.course_id}: ${c.course_name}`;

								if (searchBoxRef.current?.value === autocompletedValue) {
									searchBoxRef.current?.setSelectionRange(
										0,
										searchBoxRef.current.value.length,
									);
									return;
								}
								updateStore({
									appState: {
										courseSearch: {
											search: `${c.course_id}: ${c.course_name}`,
										},
									},
								});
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
										ref={(btn) => {
											// biome-ignore lint/style/noNonNullAssertion: button guarenteed to exist
											buttonRefs.current[i] = btn!;
										}}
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
											"group/btn pr-4 px-2 py-2 rounded-md flex items-center gap-2 hover:bg-foreground/5 dark:text-muted-foreground",
											i === selection &&
												"text-primary dark:text-foreground bg-primary/20 hover:bg-primary/30",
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

							const kscRegex = /K-State (?:Core: |)(\d{1})(?:\.|:| )/;

							const kscReqs =
								course?.additional_information.filter(
									(i) => i.search(kscRegex) !== -1,
								) ?? [];

							const kscReqShorts =
								kscReqs?.map((r) => r?.match(kscRegex)?.at(1) ?? "") ?? [];

							let sortSeq: number[] = [];

							kscReqShorts.sort((a, b) => {
								const cmp = a?.localeCompare(b);
								sortSeq.push(cmp);
								return cmp;
							});

							kscReqs.sort(() => {
								const cmp = sortSeq.at(0) ?? 0;
								sortSeq = sortSeq.slice(1);
								return cmp;
							});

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
										<div className="flex-1">
											<div className="text-foreground font-bold">
												Section Types:
											</div>
											<ul className="list-disc ml-4 mt-1 h-16 w-full pr-4">
												{course?.section_types.map((t) => (
													<li key={t} className="w-full">
														<div className="w-full flex items-center gap-2 justify-between">
															<span>{formatStructToText(t)}</span> {(() => {
																const ofSectionType = course?.sections?.filter(
																	(s) => s.section_type === t,
																);
																const availableSections = ofSectionType.filter(
																	(s) =>
																		s.enrollment.enrolled <
																		s.enrollment.capacity,
																);
																return (
																	<span
																		className={cn(
																			"font-mono",
																			availableSections.length === 0 &&
																				"text-destructive",
																		)}
																	>
																		(
																		<span className="inline-block w-[2ch] text-end">
																			{availableSections.length}
																		</span>{" "}
																		available /{" "}
																		<span className="inline-block w-[2ch] text-end">
																			{ofSectionType.length}
																		</span>{" "}
																		offered)
																	</span>
																);
															})()}
														</div>
													</li>
												))}
											</ul>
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
											{kscReqs.length > 0 ? (
												<Tooltip>
													<TooltipTrigger className="border-b px-1 flex items-center gap-1">
														K-State Core {kscReqShorts.join(", ")}
														<Info className="text-[0.5rem]" />
													</TooltipTrigger>
													<TooltipContent
														className="bg-background border"
														// biome-ignore lint/security/noDangerouslySetInnerHtml: OK trusted from regex
														dangerouslySetInnerHTML={{
															__html: kscReqs.join("<br>"),
														}}
													/>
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
						<div className="mt-auto -ml-4 -mr-6 flex gap-2 justify-between border-t pt-2 px-2">
							<Button
								variant="outline"
								className="rounded-lg"
								onClick={() => {
									updateStore({
										appState: {
											sectionSearch: {
												open: true,
												course: courses[selection],
											},
										},
									});
								}}
							>
								<Kbd className="text-primary! bg-primary/10!">Alt</Kbd>
								Sections
							</Button>
							<DialogClose
								render={
									<Button
										variant="secondary"
										className="rounded-lg"
										onClick={select}
										disabled={courseAlreadyAdded}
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
				</div>
			</DialogContent>
		</Dialog>
	);
}

function SectionPreview() {
	const courseSearchOpen = useSelector(
		store,
		(s) => s.appState.courseSearch.open,
	);
	const selection = useSelector(
		store,
		(s) => s.appState.sectionSearch.selection,
	);
	const course = useSelector(store, (s) => s.appState.sectionSearch.course);
	const animate = useSelector(store, (s) => s.appState.sectionSearch.animate);
	const dialogOpen = useSelector(store, (s) => s.appState.sectionSearch.open);
	const selectedCourse = useSelector(store, (s) =>
		s.projectData.courses.find((c) => c.course_id === course?.course_id),
	);

	const searchBoxRef = useRef<HTMLInputElement>(null);
	const buttonRefs = useRef<HTMLButtonElement[]>([]);

	const semesterId = useSelector(store, (s) => s.projectData.semester_id);
	const salinaCourses = useSelector(store, (s) => s.projectData.salina_courses);
	const selectedCourses = useSelector(store, (s) => s.projectData.courses);

	// Other State
	const { result: selectedSections } = useAsync(async () => {
		return (
			await Promise.all(
				selectedCourses.flatMap(
					async (course) =>
						(
							await invoke<Course | null>("course_details", {
								semesterId: semesterId,
								courseId: course.course_id,
							})
						)?.sections?.filter((s) =>
							course.sections.some((ss) => ss === s.section_id),
						) ?? [],
				),
			)
		).flat();
	}, [semesterId, selectedCourses]);

	const sections = useMemo(
		() =>
			course?.sections
				.filter(
					(s) =>
						salinaCourses === "Include" ||
						s.department.toLowerCase().includes("salina") ===
							(salinaCourses === "Exclusive"),
				)
				.sort((a, b) => {
					const typeCmp = a.section_type.localeCompare(b.section_type);
					const secCmp = a.section_id.localeCompare(b.section_id);
					return typeCmp !== 0 ? typeCmp : secCmp;
				}),
		[course?.sections, salinaCourses],
	);

	const isSelected = useMemo(
		() =>
			selectedCourse?.sections.includes(
				sections?.[selection]?.section_id ?? "",
			),
		[sections, selectedCourse, selection],
	);

	const doesSectionConflict = useMemo(() => {
		return sections?.map((s) => {
			return s.meeting_details.map((meeting) => {
				if (!meeting.date || !meeting.time) return false;
				if (!selectedSections) return false;

				const meetingStartDate = Temporal.PlainDate.from({
					year: meeting.date?.start.year ?? 1970,
					month: meeting.date?.start.month ?? 1,
					day: meeting.date?.start.day ?? 0,
				});
				const meetingEndDate = Temporal.PlainDate.from({
					year: meeting.date?.end.year ?? 1970,
					month: meeting.date?.end.month ?? 1,
					day: meeting.date?.end.day ?? 0,
				});
				const meetingStartTime = Temporal.PlainTime.from({
					hour: meeting.time?.start.hour ?? 0,
					minute: meeting.time?.start.minute ?? 0,
				});
				const meetingEndTime = Temporal.PlainTime.from({
					hour: meeting.time?.start.hour ?? 0,
					minute: meeting.time?.start.minute ?? 0,
				});

				for (const section of selectedSections
					.filter((ss) => ss.class_number !== s.class_number)
					.flatMap((s) => s.meeting_details)) {
					if (!section.date || !section.time) continue;
					const sectionStartDate = Temporal.PlainDate.from({
						year: section.date?.start.year ?? 1970,
						month: section.date?.start.month ?? 1,
						day: section.date?.start.day ?? 0,
					});
					const sectionEndDate = Temporal.PlainDate.from({
						year: section.date?.end.year ?? 1970,
						month: section.date?.end.month ?? 1,
						day: section.date?.end.day ?? 0,
					});

					const sectionStartTime = Temporal.PlainTime.from({
						hour: section.time?.start.hour ?? 0,
						minute: section.time?.start.minute ?? 0,
					});
					const sectionEndTime = Temporal.PlainTime.from({
						hour: section.time?.start.hour ?? 0,
						minute: section.time?.start.minute ?? 0,
					});

					type TemporalRangeApi =
						| typeof Temporal.PlainDate
						| typeof Temporal.PlainTime;

					type TemporalInstance<T extends TemporalRangeApi> =
						T extends typeof Temporal.PlainDate
							? Temporal.PlainDate
							: Temporal.PlainTime;

					type Range<V> = { start: V; end: V };

					function overlaps_with<T extends TemporalRangeApi>(
						api: T,
						self: Range<TemporalInstance<T>>,
						other: Range<TemporalInstance<T>>,
					): boolean {
						const compare = api.compare as (
							a: TemporalInstance<T>,
							b: TemporalInstance<T>,
						) => -1 | 0 | 1;

						return (
							compare(self.start, other.end) < 0 &&
							compare(other.start, self.end) < 0
						);
					}

					if (
						overlaps_with(
							Temporal.PlainDate,
							{
								start: meetingStartDate,
								end: meetingEndDate,
							},
							{
								start: sectionStartDate,
								end: sectionEndDate,
							},
						)
					)
						continue;
					if (meeting.days.every((d) => !section.days.includes(d))) continue;

					if (
						overlaps_with(
							Temporal.PlainTime,
							{
								start: meetingStartTime,
								end: meetingEndTime,
							},
							{
								start: sectionStartTime,
								end: sectionEndTime,
							},
						)
					)
						continue;

					return true;
				}
				return false;
			});
		});
	}, [selectedSections, sections]);

	const select = useCallback(
		(section: string) => {
			updateStore((s) => ({
				appState: {
					courseSearch: s.appState.courseSearch.open
						? {
								search: "",
								selection: 0,
								quieriedEmpty: true,
							}
						: s.appState.courseSearch,
					generator: {
						stale: true,
					},
				},
				projectData: {
					courses: (s.projectData.courses.some(
						(c) => c.course_id === course?.course_id,
					)
						? s.projectData.courses
						: [
								...s.projectData.courses,
								{
									course_id: course?.course_id,
									credit_hours: course?.credit_hours?.max,
									notes: "",
									sections: [],
								} as CourseData,
							]
					).map((c) =>
						c.course_id === course?.course_id
							? c.sections.includes(section)
								? { ...c, sections: c.sections.filter((s) => s !== section) }
								: { ...c, sections: [...c.sections, section] }
							: c,
					),
				},
			}));
		},
		[course?.course_id, course?.credit_hours?.max],
	);

	useEffect(() => {
		if (!dialogOpen) return;
		updateStore({
			appState: {
				sectionSearch: {
					selection: 0,
				},
			},
		});
	}, [dialogOpen]);

	useEffect(() => {
		if (!dialogOpen) return;
		searchBoxRef.current?.focus();

		const keydownListener = (evt: KeyboardEvent) => {
			if (evt.key === "Enter") {
				evt.preventDefault();
				select(sections?.[selection]?.section_id ?? "");
				return;
			}
			if (document.activeElement !== searchBoxRef.current) {
				evt.preventDefault();
				searchBoxRef.current?.focus();
			}
		};
		document.body.addEventListener("keydown", keydownListener);

		return () => document.body.removeEventListener("keydown", keydownListener);
	}, [dialogOpen, select, sections, selection]);

	useEffect(() => {
		buttonRefs.current[selection]?.scrollIntoView({
			behavior: "instant",
			block: "nearest",
			inline: "center",
		});
	}, [selection]);

	return (
		<Dialog
			open={dialogOpen}
			onOpenChange={(v) =>
				updateStore({ appState: { sectionSearch: { open: v } } })
			}
		>
			<DialogContent
				className="p-2 w-[84ch]! max-w-[calc(100vw-2rem)]! gap-2 rounded-xl"
				overlayClassName={cn(
					"z-20",
					courseSearchOpen && "duration-0!",
					courseSearchOpen && !dialogOpen && "opacity-0!",
				)}
			>
				<InputGroup className="h-12 bg-background! rounded-lg">
					<InputGroupAddon align="inline-start" className="text-xs pl-4 pr-2">
						<ListTree />
					</InputGroupAddon>
					<InputGroupInput
						autoFocus
						className="p-0 pl-4 border-none bg-transparent font-mono h-8! pr-0! caret-transparent"
						placeholder={`Sections for ${course?.course_id}: ${course?.course_name}...`}
						value=""
						onKeyDown={(evt) => {
							let managed = true;
							switch (evt.key) {
								case "Home":
									updateStore({
										appState: { sectionSearch: { selection: 0 } },
									});
									break;
								case "End":
									updateStore({
										appState: {
											sectionSearch: {
												selection: (sections?.length ?? 0) - 1,
											},
										},
									});
									break;
								case "ArrowUp":
									updateStore((s) => ({
										appState: {
											sectionSearch: {
												selection:
													(s.appState.sectionSearch.selection -
														1 +
														(sections?.length ?? 0)) %
													(sections?.length ?? 0),
											},
										},
									}));
									break;
								case "ArrowDown":
									updateStore((s) => ({
										appState: {
											sectionSearch: {
												selection:
													(s.appState.sectionSearch.selection +
														1 +
														(sections?.length ?? 0)) %
													(sections?.length ?? 0),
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
									sectionSearch: {
										animate: false,
									},
								},
							});
						}}
						autoCapitalize="none"
						autoCorrect="off"
						autoComplete="off"
						spellCheck={false}
						readOnly
						ref={searchBoxRef}
					/>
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
								Close Preview
								<Kbd className="text-[0.5rem] h-4 -mr-0.5">esc</Kbd>
							</TooltipContent>
						</Tooltip>
					</InputGroupAddon>
				</InputGroup>
				<div className="flex h-108 -my-2">
					<div className="flex-1 flex flex-col gap-1 pl-2 pr-1 pt-2">
						<span className="text-xs text-muted-foreground font-bold flex items-center gap-1 pl-1">
							<Search className="stroke-3" /> Results
						</span>
						<ScrollArea
							className="flex flex-col w-full h-36 flex-1 pt-1 overflow-y-clip [&>div]:scroll-px-2 [&>div]:scroll-py-20"
							overflowEdgeThreshold={10000}
						>
							<div className="pr-3 flex flex-col gap-1 pb-2 w-full">
								{(() => {
									let buttonIndexIter = 0;

									return course?.section_types
										.sort((a, b) => a.localeCompare(b))
										.map((t, ti) => (
											<Fragment key={t}>
												<span
													className="flex items-center h-6 bg-popover sticky top-0 bottom-0 text-xs text-muted-foreground"
													style={{
														top: `calc(1.5rem * ${ti})`,
														bottom: `calc(1.5rem * ${course.section_types.length - 1 - ti})`,
														zIndex: 20 + ti,
													}}
												>
													<span className="font-black">
														{formatStructToText(t)}
													</span>
													<span>
														&nbsp;{"— "}
														{
															sections?.filter((s) => s.section_type === t)
																.length
														}
													</span>
													<span className="ml-auto">
														{
															sections?.filter(
																(s) =>
																	s.section_type === t &&
																	selectedCourse?.sections.includes(
																		s.section_id,
																	),
															).length
														}{" "}
														selected
													</span>
												</span>
												<div className="w-full flex flex-col gap-1">
													{sections
														?.filter((s) => s.section_type === t)
														.map((s) => {
															const buttonIndex = buttonIndexIter;
															buttonIndexIter++;

															const hasWarning =
																s.enrollment.enrolled >= s.enrollment.capacity;
															const hasConflict = doesSectionConflict?.[
																buttonIndex
															].some((v) => v);
															const isInCourseSelection =
																selectedCourse?.sections.includes(s.section_id);

															return (
																<button
																	type="button"
																	key={s.section_id}
																	ref={(btn) => {
																		// biome-ignore lint/style/noNonNullAssertion: button guarenteed to exist
																		buttonRefs.current[buttonIndex] = btn!;
																	}}
																	onClick={() =>
																		updateStore({
																			appState: {
																				sectionSearch: {
																					selection: buttonIndex,
																				},
																			},
																		})
																	}
																	className={cn(
																		"group/btn w-full px-2 pr-3 py-2 rounded-md flex items-center gap-2 hover:bg-foreground/5 dark:text-muted-foreground",
																		buttonIndex === selection &&
																			"text-primary dark:text-foreground bg-primary/20 hover:bg-primary/30",
																		animate && "transition-all",
																		(hasWarning || hasConflict) &&
																			"text-amber-500!",
																		(hasWarning || hasConflict) &&
																			buttonIndex === selection &&
																			"bg-amber-500/20 hover:bg-amber-500/30",
																	)}
																>
																	<div
																		className={cn(
																			"rounded-full w-1 shrink-0 bg-black opacity-0 group-hover/btn:h-2 group-hover/btn:opacity-20",
																			buttonIndex === selection &&
																				"bg-primary h-3 opacity-90 group-hover/btn:h-4 group-hover/btn:opacity-100",
																			(hasWarning || hasConflict) &&
																				buttonIndex === selection &&
																				"bg-amber-500",
																			animate && "transition-all",
																		)}
																	/>
																	<span className="flex-1 truncate text-start w-full">
																		{s.section_id}
																	</span>
																	<div className="ml-auto" />
																	{hasWarning && !isInCourseSelection && (
																		<BatteryWarning />
																	)}
																	{hasConflict &&
																		!hasWarning &&
																		!isInCourseSelection && <ClockAlert />}
																	{isInCourseSelection && <Check />}
																</button>
															);
														})}
												</div>
											</Fragment>
										));
								})()}
							</div>
						</ScrollArea>
					</div>
					<div className="flex-2 flex flex-col gap-2 border-l">
						<span className="text-xs text-muted-foreground font-bold flex items-center gap-1 px-4 pt-2">
							<Info className="stroke-3" /> Details
						</span>
						<ScrollArea
							className="w-full flex-1 overflow-y-clip [&>div]:scroll-px-2 [&>div]:scroll-py-20 p-0 max-h-full [&>div]:h-86.75 -mr-4"
							overflowEdgeThreshold={10000}
						>
							<div className="flex flex-col gap-2 px-4 pb-8">
								{(() => {
									const section = sections?.[selection];

									return (
										<>
											<h2 className="text-xl font-bold flex items-start gap-2 text-foreground mb-2">
												<ListTree className="stroke-3 shrink-0 mt-1.5" />{" "}
												<span className="h-5">
													Section: {section?.section_id}
												</span>
											</h2>
											<span className="text-xs text-muted-foreground flex items-start gap-2">
												<BookBookmark className="shrink-0 mx-1 stroke-foreground stroke-2" />
												<div className="flex-1">
													<div className="text-foreground font-bold">
														Course:
													</div>
													<span>
														{course?.course_id}: {course?.course_name}
													</span>
												</div>
											</span>
											<span className="text-xs text-muted-foreground flex items-start gap-2">
												<Shapes className="shrink-0 mx-1 stroke-foreground stroke-2" />
												<div className="flex-1">
													<div className="text-foreground font-bold">
														Section Type:
													</div>
													<span>{section?.section_type}</span>
												</div>
											</span>
											<span className="text-xs text-muted-foreground flex items-start gap-2">
												<UsersRound className="shrink-0 mx-1 stroke-foreground stroke-2" />
												<div className="flex-1">
													<div className="text-foreground font-bold">
														Enrollment:
													</div>
													<span
														className={cn(
															(section?.enrollment.enrolled ?? 0) >=
																(section?.enrollment.capacity ?? 0) &&
																"text-amber-500",
														)}
													>
														{section?.enrollment.enrolled} enrolled /{" "}
														{section?.enrollment.capacity} capacity
													</span>
												</div>
											</span>
											<span className="text-xs text-muted-foreground flex items-start gap-2">
												<UserPlus className="shrink-0 mx-1 stroke-foreground stroke-2" />
												<div className="flex-1">
													<div className="text-foreground font-bold">
														Waitlisted:
													</div>
													<span
														className={cn(
															(section?.enrollment.waitlisted ?? 0) > 0 &&
																"text-amber-500",
														)}
													>
														{section?.enrollment.waitlisted ?? 0} waiting
													</span>
												</div>
											</span>
											<span className="text-xs text-muted-foreground flex items-start gap-2">
												<Building className="shrink-0 mx-1 stroke-foreground stroke-2" />
												<div className="flex-1">
													<div className="text-foreground font-bold">
														Department:
													</div>
													<span>
														{section?.department.replaceAll("\\n", "")}
													</span>
												</div>
											</span>
											<span className="text-xs text-muted-foreground flex items-start gap-2">
												<GraduationCap className="shrink-0 mx-1 stroke-foreground stroke-2" />
												<div className="flex-1">
													<div className="text-foreground font-bold">
														Instructors:
													</div>
													<span>
														{JSON.stringify(section?.instructors)?.trim() ===
															'[""]' && (
															<span className="text-xs text-muted-foreground italic">
																none
															</span>
														)}
														{section?.instructors
															.map((i) => (
																<Button
																	key={i}
																	variant="link"
																	className="text-xs h-auto p-0"
																	onClick={() =>
																		openUrl(
																			`https://www.ratemyprofessors.com/search/professors/?q=${i} ${section?.department.replaceAll("\\n", "")} kansas state university`,
																		)
																	}
																>
																	{i}
																</Button>
															))
															.reduce((l, r) => (
																<>
																	{l}, {r}
																</>
															))}
													</span>
												</div>
											</span>
											<span className="text-xs text-muted-foreground flex items-start gap-2">
												<CalendarClock className="shrink-0 mx-1 stroke-foreground stroke-2" />
												<div className="flex-1">
													<div className="text-foreground font-bold">
														Meeting Details:
													</div>
													<ul className="list-disc ml-4 font-mono">
														{section?.meeting_details.map((m, i) => {
															const startDate = new Date(
																m.date?.start.year ?? 0,
																(m.date?.start.month ?? 0) - 1,
																m.date?.start.day,
															).toLocaleDateString("en-US", {
																day: "numeric",
																month: "short",
															});
															const endDate = new Date(
																m.date?.end.year ?? 0,
																(m.date?.end.month ?? 0) - 1,
																m.date?.end.day,
															).toLocaleDateString("en-US", {
																day: "numeric",
																month: "short",
															});

															const isConflict =
																doesSectionConflict?.[selection][i];

															return (
																<li
																	key={JSON.stringify(m)}
																	className={cn(isConflict && "text-amber-500")}
																>
																	<span>
																		{startDate !== endDate
																			? `${startDate} – ${endDate}`
																			: new Date(
																					m.date?.start.year ?? 0,
																					(m.date?.start.month ?? 0) - 1,
																					m.date?.start.day,
																				).toLocaleDateString("en-US", {
																					day: "numeric",
																					month: "short",
																					weekday: "short",
																				})}{" "}
																		({formatStructToText(m.method)})
																	</span>
																	<ul className="list-disc ml-4">
																		{(() => {
																			if (m.days.length !== 0) return;
																			if (m.by_appointment) {
																				return (
																					<li className="italic">
																						By Appointment Only
																					</li>
																				);
																			} else if (m.online) {
																				return (
																					<li className="italic">
																						Online Only
																					</li>
																				);
																			} else {
																				return (
																					<li className="italic opacity-50">
																						No times provided
																					</li>
																				);
																			}
																		})()}
																		{m.days.map((d) => (
																			<li key={d} className="font-mono">
																				{JSON.stringify(m.date?.start) !==
																					JSON.stringify(m.date?.end) &&
																					`${d}s: `}
																				{m.time
																					? `${Temporal.PlainTime.from({
																							hour: m.time.start.hour,
																							minute: m.time.start.minute,
																						})
																							.toLocaleString("en-US", {
																								hour: "2-digit",
																								minute: "2-digit",
																							})
																							.padStart(
																								8,
																								"0",
																							)} – ${Temporal.PlainTime.from({
																							hour: m.time.end.hour,
																							minute: m.time.end.minute,
																						})
																							.toLocaleString("en-US", {
																								hour: "2-digit",
																								minute: "2-digit",
																							})
																							.padStart(8, "0")}`
																					: ""}{" "}
																				(
																				{Temporal.PlainTime.from({
																					hour: m.time?.end.hour,
																					minute: m.time?.end.minute,
																				})
																					.since(
																						Temporal.PlainTime.from({
																							hour: m.time?.start.hour,
																							minute: m.time?.start.minute,
																						}),
																					)
																					.toLocaleString("en-US")
																					.replaceAll(", ", " ")}
																				)
																			</li>
																		))}
																	</ul>
																</li>
															);
														})}
													</ul>
												</div>
											</span>
											<span className="text-xs text-muted-foreground flex items-start gap-2">
												<TextInitial className="shrink-0 mx-1 stroke-foreground stroke-2" />
												<div className="flex-1">
													<div className="text-foreground font-bold">
														Additional Provided Information:
													</div>
													<ul className="list-disc ml-4 mt-1 w-full pr-4">
														{section?.additional_information.filter(
															(l) => l.trim() !== "",
														).length === 0 && (
															<i className="text-xs text-muted-foreground italic -ml-4">
																none
															</i>
														)}
														{section?.additional_information
															.filter((l) => l.trim() !== "")
															.map((line) => (
																<li key={line}>{line}</li>
															))}
													</ul>
												</div>
											</span>
											<span className="text-xs text-muted-foreground flex items-start gap-2">
												<UserRoundCheck className="shrink-0 mx-1 stroke-foreground stroke-2" />
												<div className="flex-1">
													<div className="text-foreground font-bold">
														Special Considerations:
													</div>
													<span>
														{section?.special_considerations || (
															<i className="text-xs text-muted-foreground italic">
																none
															</i>
														)}
													</span>
												</div>
											</span>
										</>
									);
								})()}
							</div>
						</ScrollArea>
						<div className="w-[calc(100%+0.5rem)] p-2 pl-4 border-t -mt-2 flex items-center justify-end">
							<Button
								variant="secondary"
								className="rounded-lg ml-auto"
								onClick={() => {
									select(sections?.[selection]?.section_id ?? "");
								}}
							>
								{isSelected ? "Remove" : "Select"}
								<Kbd className="text-primary! bg-primary/10!">
									<CornerDownLeft />
								</Kbd>
							</Button>
						</div>
					</div>
				</div>
			</DialogContent>
		</Dialog>
	);
}

function SelectionPanel() {
	// Project Data
	const courses = useSelector(store, (s) => s.projectData.courses);
	const creditHours = useSelector(store, (s) =>
		s.projectData.courses.reduce((p, c) => p + c.credit_hours, 0),
	);
	const creditHourMismatch = useSelector(
		store,
		(s) => s.appState.creditHourMismatch.length !== 0,
	);
	const selectedSemester = useSelector(store, (s) => s.projectData.semester_id);

	// App State
	const selection = useSelector(store, (s) => s.appState.selectionTabSelection);
	const previewCollapsed = useSelector(
		store,
		(s) => s.appState.preview.collapsed,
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
						className="**:data-label:overflow-clip **:data-label:whitespace-nowrap **:data-label:transition-all **:data-label:-ml-2 **:data-label:max-w-0 @2xs/tablist:**:data-label:ml-0 @2xs/tablist:**:data-label:max-w-[10ch] data-active:**:data-label:ml-0 data-active:**:data-label:max-w-[10ch]"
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
						value="generator"
						className="**:data-label:overflow-clip **:data-label:whitespace-nowrap **:data-label:transition-all **:data-label:-ml-2 **:data-label:max-w-0 @2xs/tablist:**:data-label:ml-0 @2xs/tablist:**:data-label:max-w-[10ch] data-active:**:data-label:ml-0 data-active:**:data-label:max-w-[10ch]"
					>
						<Tooltip>
							<TooltipTrigger
								render={
									<span className="flex items-center gap-1">
										<Sparkles />
										<span data-label>Generator</span>
									</span>
								}
							/>
							<TooltipContent side="bottom" sideOffset={16}>
								Generator <Kbd>g</Kbd>
							</TooltipContent>
						</Tooltip>
					</TabsTab>
					<TabsIndicator />
					<button
						type="button"
						className={cn(
							"mt-[-0.5px] absolute right-0 h-[calc(100%+1px)] text-muted-foreground flex items-center gap-2 px-4 text-sm **:data-label:transition-all **:data-label:overflow-clip **:data-label:whitespace-nowrap **:data-label:-mr-2 **:data-label:max-w-0 @sm/tablist:**:data-label:mr-0 @sm/tablist:**:data-label:max-w-[10ch]",
							!previewCollapsed &&
								"text-foreground border-b-[3.5px] border-b-primary",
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
								Toggle Preview <Kbd>p</Kbd>
							</TooltipContent>
						</Tooltip>
					</button>
					<TabsIndicator />
				</TabsList>
				<TabsPanel
					animated
					value="courses"
					className="p-0 h-[calc(100vh-8.25rem+1px)]"
				>
					<ScrollArea className="h-[calc(100vh-8.25rem+1px)]">
						<div className="p-2">
							<h2 className="text-xl flex items-center gap-1 text-foreground font-bold mt-2">
								<BookHeart /> Courses
							</h2>
							<p className="text-xs text-muted-foreground">
								Pick your desired courses from the course list to create a
								schedule.
							</p>
							<CourseList />
						</div>
					</ScrollArea>
				</TabsPanel>
				<TabsPanel animated value="generator" className="p-0">
					<ScrollArea className="h-[calc(100vh-8.25rem+1px)]">
						<div className="p-2">
							<h2 className="text-xl flex items-center gap-1 text-foreground font-bold mt-2">
								<Sparkles /> Generator
							</h2>
							<p className="text-xs text-muted-foreground">
								Select desired course in order of importance. Then click
								"generate" to find possible schedules.
							</p>
							<GeneratorOptions />
						</div>
					</ScrollArea>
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
						<span
							className={cn(
								"text-xs text-muted-foreground flex gap-1 items-center",
								creditHourMismatch && "text-amber-500",
							)}
						>
							<Sigma /> {creditHours} credit hour{creditHours !== 1 && "s"}
						</span>
					);
				})()}
				<div className="flex gap-1 items-center">
					{selection === "courses" && <CourseSearch />}
					{selection === "generator" && (
						<Button
							size="sm"
							variant="secondary"
							onClick={() =>
								updateStore({
									appState: {
										generator: {
											open: true,
										},
									},
								})
							}
							disabled={courses.length === 0}
						>
							Generate <Sparkles />
						</Button>
					)}
					<SectionPreview />
				</div>
			</div>
		</>
	);
}

function PreviewPanel() {
	// App State
	const previewPanelOpen = useSelector(
		store,
		(s) => !s.appState.preview.collapsed,
	);
	const selection = useSelector(store, (s) => s.appState.preview.selection);

	// Project State
	const semesterId = useSelector(store, (s) => s.projectData.semester_id);
	const selectedCourses = useSelector(store, (s) => s.projectData.courses);

	// Other State
	const { result: coursesDetails } = useAsync(async () => {
		return await Promise.all(
			selectedCourses.map(
				async (course) =>
					await invoke<Course | null>("course_details", {
						semesterId: semesterId,
						courseId: course.course_id,
					}),
			),
		);
	}, [semesterId, selectedCourses]);

	const items = useMemo(
		() =>
			selectedCourses?.flatMap((course) => {
				type Item = Parameters<typeof ListPreview>[number]["items"][number];
				const courseDetails = coursesDetails?.find(
					(c) => c?.course_id === course.course_id,
				);
				return course.sections.flatMap((section) => {
					const sectionDetails = courseDetails?.sections.find(
						(s) => s.section_id === section,
					);

					const repeatedTimeInformation = new Set<string>();

					return (
						sectionDetails?.meeting_details.flatMap((m) =>
							[...m.days, ...(m.days.length === 0 ? ["Online"] : [])]
								.flatMap((d) => {
									const key = `${d}${JSON.stringify(m.time)}`;

									if (repeatedTimeInformation.has(key)) return undefined;
									repeatedTimeInformation.add(key);

									return {
										dateRanges:
											sectionDetails?.meeting_details.reduce(
												(p, mm) => [
													// biome-ignore lint/performance/noAccumulatingSpread: probably a bad way to implement, but for small datasets, should be negligable?
													...p,
													...mm.days
														.filter(
															(dd) =>
																dd === d &&
																JSON.stringify(mm.time) ===
																	JSON.stringify(m.time),
														)
														.map(() => ({
															start: Temporal.PlainDate.from(
																mm.date?.start ?? "",
															),
															end: Temporal.PlainDate.from(mm.date?.end ?? ""),
														})),
												],
												[] as {
													start: Temporal.PlainDate;
													end: Temporal.PlainDate;
												}[],
											) ?? [],
										dayOfWeek: d,
										eventName: `${course?.course_id}: ${courseDetails?.course_name}`,
										description: `Section: ${section} — ${sectionDetails.section_type}`,
										time: {
											start: m.time?.start
												? Temporal.PlainTime.from(m.time.start)
												: undefined,
											end: m.time?.end
												? Temporal.PlainTime.from(m.time.end)
												: undefined,
										},
									} as Item;
								})
								.filter((v) => v !== undefined),
						) ?? []
					);
				});
			}),
		[coursesDetails?.find, selectedCourses?.flatMap],
	);

	return (
		<>
			<TabsRoot
				className={cn(
					"w-auto h-[calc(100%-3rem-1px)] overflow-hidden",
					!previewPanelOpen && "h-0",
				)}
				value={selection}
				onValueChange={(v) =>
					updateStore({ appState: { preview: { selection: v } } })
				}
			>
				<TabsList variant="underline">
					<TabsTab
						value="list"
						className="**:data-label:overflow-clip **:data-label:whitespace-nowrap **:data-label:transition-all **:data-label:-ml-2 **:data-label:max-w-0 @2xs/tablist:**:data-label:ml-0 @2xs/tablist:**:data-label:max-w-[10ch] data-active:**:data-label:ml-0 data-active:**:data-label:max-w-[10ch]"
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
						className="**:data-label:overflow-clip **:data-label:whitespace-nowrap **:data-label:transition-all **:data-label:-ml-2 **:data-label:max-w-0 @2xs/tablist:**:data-label:ml-0 @2xs/tablist:**:data-label:max-w-[10ch] data-active:**:data-label:ml-0 data-active:**:data-label:max-w-[10ch]"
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
				<TabsPanel animated value="list" className="p-0">
					<ScrollArea className="h-[calc(100vh-8.25rem+1px)]">
						<div className="flex flex-col gap-1 p-2">
							<h2 className="text-xl flex items-center gap-1 text-foreground font-bold mt-2">
								<List /> List View
							</h2>
							<p className="text-xs text-muted-foreground">
								Course & section timings in a list form.
							</p>
							<ListPreview items={items} />
						</div>
					</ScrollArea>
				</TabsPanel>
				<TabsPanel animated value="week" className="p-0">
					<ScrollArea className="h-[calc(100vh-8.25rem+1px)]">
						<div className="flex flex-col gap-1 w-full">
							<div className="flex flex-col gap-1 p-2 sticky left-0 w-max">
								<h2 className="text-xl flex items-center gap-1 text-foreground font-bold mt-2">
									<CalendarClock /> Week View
								</h2>
								<p className="text-xs text-muted-foreground">
									Course & section timings in a week view.
								</p>
							</div>
							<WeekPreview items={items} />
						</div>
					</ScrollArea>
				</TabsPanel>
			</TabsRoot>
			<div className="p-2 border-t flex justify-between">
				<PreviewOptions size="sm" />
				<Tooltip>
					<TooltipTrigger
						render={
							<Button variant="secondary" size="sm" disabled>
								Export Calendar <Upload />
							</Button>
						}
					/>
					<TooltipContent side="left">Export to ICS</TooltipContent>
				</Tooltip>
			</div>
		</>
	);
}

function CourseList() {
	// Project Data
	const semesters = useSelector(store, (s) => s.backendData.semesters);
	const selectedSemester = useSelector(store, (s) => s.projectData.semester_id);
	const courses = useSelector(store, (s) => s.projectData.courses);

	return (
		<Reorder.Group
			values={courses}
			onReorder={(v) => {
				updateStore({
					projectData: {
						courses: v,
					},
				});
			}}
			className="mt-4 grid grid-cols-1 @2xl/content:grid-cols-2 @5xl/content:grid-cols-3 @8xl/content:grid-cols-4 gap-2"
		>
			{courses.length === 0 && (
				<Empty className="h-[calc(100vh-14.5rem)] col-span-10">
					<EmptyHeader>
						<EmptyMedia variant="icon">
							<BookBookmark />
						</EmptyMedia>
						<EmptyTitle>Empty Course List</EmptyTitle>
						<EmptyDescription>
							Start by adding a course to populate courses and sections!
						</EmptyDescription>
					</EmptyHeader>
					<EmptyContent>
						<Button
							onClick={() =>
								updateStore({
									appState: {
										courseSearch: {
											open: true,
										},
									},
								})
							}
							disabled={
								semesters.find((s) => s.id === selectedSemester)
									?.download_state !== "Downloaded"
							}
						>
							<Plus /> Add Course
						</Button>
					</EmptyContent>
				</Empty>
			)}
			{courses.map((c) => (
				<CourseItem key={c.course_id} course={c} />
			))}
		</Reorder.Group>
	);
}

function CourseItem({ course }: { course: CourseData }) {
	const semesterId = useSelector(store, (s) => s.projectData.semester_id);
	const [courseDetails, setCourseDetails] = useState<Course | null>(null);
	const [adjustmentFactor, setAdjustmentFactor] = useState(0);
	const [container, setContainer] = useState<HTMLElement>();
	const salinaCourses = useSelector(store, (s) => s.projectData.salina_courses);
	const sections = useMemo(
		() =>
			courseDetails?.sections.filter(
				(s) =>
					salinaCourses === "Include" ||
					s.department.toLowerCase().includes("salina") ===
						(salinaCourses === "Exclusive"),
			) ?? [],
		[courseDetails?.sections.filter, salinaCourses],
	);
	const creditHourMismatch = useMemo(
		() =>
			course.credit_hours > (courseDetails?.credit_hours.max ?? 18) ||
			course.credit_hours < (courseDetails?.credit_hours.min ?? 0),
		[course, courseDetails],
	);
	const override = useRef(false);

	const controls = useDragControls();

	useEffect(() => {
		updateStore((s) => ({
			appState: {
				creditHourMismatch: [
					...s.appState.creditHourMismatch.filter(
						(c) => c !== course.course_id,
					),
					...(creditHourMismatch ? [course.course_id] : []),
				],
			},
		}));
	}, [creditHourMismatch, course.course_id]);

	useEffect(() => {
		(async () => {
			const details = await invoke<Course | null>("course_details", {
				semesterId: semesterId,
				courseId: course.course_id,
			});
			setCourseDetails(details);
		})();

		const listener = (evt: KeyboardEvent) => {
			override.current = evt.ctrlKey;
		};

		document.body.addEventListener("keydown", listener);
		document.body.addEventListener("keyup", listener);

		return () => {
			document.body.removeEventListener("keydown", listener);
			document.body.removeEventListener("keyup", listener);
		};
	}, [semesterId, course.course_id]);

	useEffect(() => {
		updateStore({
			appState: {
				generator: {
					locked: {
						[course.course_id]: courseDetails?.section_types.flatMap((type) => {
							const results = sections.filter((s) => s.section_type === type);
							if (results.length === 1) {
								return results[0].section_id;
							} else {
								return [];
							}
						}),
					},
				},
			},
		});
	}, [course.course_id, sections, courseDetails?.section_types.flatMap]);

	useEffect(() => {
		if (adjustmentFactor === 0) return;

		let multiplier = 1;

		const increment = () => {
			const min = override.current ? 0 : (courseDetails?.credit_hours.min ?? 0);
			const max = override.current
				? 99
				: (courseDetails?.credit_hours.max ?? 99);
			updateStore((s) => ({
				projectData: {
					courses: s.projectData.courses.map((c) => {
						if (c.course_id !== course.course_id) return c;
						return {
							...c,
							credit_hours: Math.min(
								max,
								Math.max(min, c.credit_hours + multiplier * adjustmentFactor),
							),
						};
					}),
				},
			}));
		};

		increment();
		const interval = setInterval(increment, 200);
		const timeout = setTimeout(() => (multiplier *= 2), 600);
		return () => {
			clearTimeout(timeout);
			clearInterval(interval);
		};
	}, [adjustmentFactor, course.course_id, courseDetails?.credit_hours]);

	return (
		<Reorder.Item
			value={course}
			dragListener={false}
			dragControls={controls}
			className="@container/card bg-background p-2 rounded-lg flex flex-col gap-2 relative border shadow"
			whileDrag={{
				scale: 1.02,
			}}
		>
			<div className="flex items-center gap-2">
				<Button
					variant="secondary"
					size="icon-sm"
					className="cursor-grab active:cursor-grabbing"
					onPointerDown={(e) => controls.start(e)}
				>
					<GripVertical />
				</Button>
				<div className="font-black text-foreground">{course.course_id}</div>
				<Button
					variant="destructive"
					size="icon-sm"
					className="ml-auto"
					onClick={() => {
						updateStore((s) => ({
							projectData: {
								courses: s.projectData.courses.filter(
									(c) => c.course_id !== course.course_id,
								),
							},
							appState: {
								generator: {
									stale: true,
								},
							},
						}));
					}}
				>
					<Trash />
				</Button>
			</div>
			<div className="flex items-start gap-4.5 text-xs px-2.5">
				<BookBookmark className="mt-0.5" />{" "}
				<span className="text-pretty line-clamp-2 h-8">
					{courseDetails?.course_name}
				</span>
			</div>
			<div className="flex items-start gap-4.5 text-xs px-2.5">
				<Coins /> Credit Hours: {courseDetails?.credit_hours.min}
				{courseDetails?.credit_hours.min !== courseDetails?.credit_hours.max &&
					`–${courseDetails?.credit_hours.max}`}
			</div>
			<div
				className={cn(
					"flex items-center gap-4.5 text-xs pl-2.5",
					creditHourMismatch && "text-amber-500",
				)}
			>
				<Calculator />
				<span className="flex-1">
					Reported Credit Hours: {course.credit_hours}
					{creditHourMismatch && " (mismatch)"}
				</span>
			</div>
			<div className="flex items-start gap-4.5 text-xs pl-2.5">
				<NotebookText className="mt-0.5" />
				<span className="flex-1">
					Provided Notes:{" "}
					<span
						className={cn(
							"line-clamp-2 h-8",
							!course.notes && "italic opacity-50",
						)}
					>
						{course.notes || "<none>"}
					</span>
				</span>
			</div>
			<div className="flex items-center gap-1.5">
				<div
					className="absolute"
					ref={(el) => setContainer(el as HTMLElement)}
				/>
				<HoverCard>
					<HoverCardTrigger
						render={
							<Button
								size="sm"
								variant="outline"
								className="flex-1 justify-start"
								onClick={() =>
									updateStore({
										appState: {
											sectionSearch: {
												open: true,
												course: courseDetails,
											},
										},
									})
								}
							/>
						}
					>
						<Clock /> Sections
						<span className="px-2 py-1 text-[0.5rem] rounded-full bg-primary/10 ml-auto -mr-1 flex items-center gap-0.5">
							<Check /> {course?.sections.length} <Slash className="mx-1" />{" "}
							<Group /> {courseDetails?.section_types.length}{" "}
							<span className="hidden @sm:flex items-center gap-0.5">
								<Slash className="mx-1" /> <List /> {sections.length}
							</span>
						</span>
					</HoverCardTrigger>
					<HoverCardContent
						container={container}
						side="top"
						align="start"
						className="w-[100cqw]"
						sideOffset={8}
						alignOffset={-2}
					>
						<div className="flex gap-1 items-center">
							<Check /> {course?.sections.length} selected section
							{course?.sections.length !== 1 && "s"}
						</div>
						<div className="flex gap-1 items-center">
							<Group /> {courseDetails?.section_types.length} section type
							{courseDetails?.section_types.length !== 1 && "s"}
						</div>
						<div className="flex gap-1 items-center">
							<List /> {courseDetails?.sections.length} total section
							{courseDetails?.sections.length !== 1 && "s"}
						</div>
					</HoverCardContent>
				</HoverCard>
				<Popover>
					<PopoverTrigger>
						<Button size="icon-sm" variant="outline">
							<NotebookText />
						</Button>
					</PopoverTrigger>
					<PopoverContent
						side="top"
						align="end"
						className="p-0 w-[100cqw]"
						sideOffset={8}
						alignOffset={-115}
						container={container}
					>
						<Textarea
							placeholder="Jot down some notes..."
							className="resize-none h-30"
							value={course.notes}
							onChange={(evt) =>
								updateStore((s) => ({
									projectData: {
										courses: s.projectData.courses.map((c) =>
											c.course_id === course.course_id
												? { ...c, notes: evt.target.value }
												: c,
										),
									},
								}))
							}
						/>
					</PopoverContent>
				</Popover>
				<InputGroup className="w-27 h-8 ml-[-0.5px]">
					<InputGroupButton
						className="-ml-px border-r-border size-8 rounded-none rounded-l-md hover:bg-border"
						onMouseDown={(evt) =>
							setAdjustmentFactor(-(evt.shiftKey ? 10 : evt.altKey ? 5 : 1))
						}
						onMouseUp={() => setAdjustmentFactor(0)}
					>
						<Minus />
					</InputGroupButton>
					<InputGroupInput
						type="number"
						value={course.credit_hours}
						className="input font-mono text-center text-foreground h-8"
						onChange={(evt) =>
							updateStore((s) => ({
								projectData: {
									courses: s.projectData.courses.map((c) => {
										if (c.course_id !== course.course_id) return c;
										return {
											...c,
											credit_hours: Number(evt.target.value),
										};
									}),
								},
							}))
						}
						min={0}
						max={99}
					/>
					<InputGroupButton
						className="-mr-px border-l-border size-8 rounded-none rounded-r-md hover:bg-border"
						onMouseDown={(evt) =>
							setAdjustmentFactor(+(evt.shiftKey ? 10 : evt.altKey ? 5 : 1))
						}
						onMouseUp={() => setAdjustmentFactor(0)}
					>
						<Plus />
					</InputGroupButton>
				</InputGroup>
			</div>
		</Reorder.Item>
	);
}

type Event = {
	eventName: string;
	description?: string;
	time: {
		start?: Temporal.PlainTime;
		end?: Temporal.PlainTime;
	};
	dayOfWeek: DaysOfWeek;
	dateRanges: {
		start: Temporal.PlainDate;
		end: Temporal.PlainDate;
	}[];
};

const START_HOUR = 7; // 7am
const END_HOUR = 21; // 9pm
const blocks = (END_HOUR - START_HOUR) * 4;
// 7am - 9pm ==> 14h (56blks)

function ListPreview({
	items,
	fromGenerator,
}: {
	items: Event[];
	fromGenerator?: boolean;
}) {
	const hoverId = useSelector(store, (s) => s.appState.preview.hoverId);
	const locked = useSelector(store, (s) => s.appState.generator.locked);
	const pinned = useSelector(store, (s) => s.projectData.generator.pinned);

	return (
		<div className="flex flex-col gap-2 max-w-[80ch] mx-auto w-full">
			{["Online", ...daysOfWeek].map((dow) => (
				<div key={dow} className="flex flex-col gap-2 ml-2">
					<h2 className="text-xl font-black text-foreground mt-10">{dow}</h2>
					{items.filter((i) => i.dayOfWeek === dow).length === 0 && (
						<span className="text-xs flex items-center justify-center gap-2 py-8 border border-dashed rounded-md ml-2">
							Nothing planned!
						</span>
					)}
					{items
						.filter((i) => i.dayOfWeek === dow)
						.sort((a, b) =>
							Temporal.PlainTime.compare(
								a.time.start ?? Temporal.PlainTime.from("00:00"),
								b.time.start ?? Temporal.PlainTime.from("00:00"),
							),
						)
						.map((d, i, a) => {
							const courseId = d.eventName.split(": ")[0];
							const sectionId =
								d.description?.replace("Section: ", "").split(" — ")[0] ?? "";
							const isLocked =
								fromGenerator && locked[courseId]?.includes(sectionId);
							const isPinned =
								fromGenerator && pinned?.[courseId]?.includes(sectionId);

							return (
								// biome-ignore lint/suspicious/noArrayIndexKey: best key
								<Fragment key={i}>
									{i !== 0 && (
										<EventSeparator
											a={a[i - 1]}
											b={d}
											toScale="reduced"
											forceMinSize
										/>
									)}
									<EventCard
										event={d}
										className={cn(
											hoverId === `${d.eventName}:${d.description}` &&
												"ring-2 ring-primary bg-[color-mix(in_oklch,var(--background),var(--primary)_2%)]",
										)}
										icon={(() => {
											if (isLocked) return <Lock />;
											if (isPinned) return <Pin />;
										})()}
										onClick={() => {
											if (!fromGenerator) return;
											updateStore((s) => ({
												projectData: {
													generator: {
														pinned: {
															...s.projectData.generator.pinned,
															[courseId]: isPinned
																? s.projectData.generator.pinned?.[
																		courseId
																	].filter((s) => s !== sectionId)
																: [
																		...(s.projectData.generator.pinned?.[
																			courseId
																		] ?? []),
																		sectionId,
																	],
														},
													},
												},
												appState: {
													generator: {
														selection: 1,
													},
												},
											}));
										}}
										onMouseOver={() =>
											updateStore({
												appState: {
													preview: {
														hoverId: `${d.eventName}:${d.description}`,
													},
												},
											})
										}
										onMouseOut={() =>
											updateStore({
												appState: {
													preview: {
														hoverId: undefined,
													},
												},
											})
										}
									/>
								</Fragment>
							);
						})}
				</div>
			))}
		</div>
	);
}

function WeekPreview({
	items,
	fromGenerator = false,
}: {
	items: Event[];
	fromGenerator?: boolean;
}) {
	const blockHeight = useSelector(store, (s) => s.appState.preview.blockHeight);
	const width = useSelector(store, (s) => s.appState.preview.weekWidth);
	const hoverId = useSelector(store, (s) => s.appState.preview.hoverId);
	const locked = useSelector(store, (s) => s.appState.generator.locked);
	const pinned = useSelector(store, (s) => s.projectData.generator.pinned);

	return (
		<div
			className="relative flex @container/view"
			style={{
				width: `calc((${width}ch + 0.5rem) * 7)`,
			}}
		>
			<div
				className="sticky left-4 mt-12 w-[12ch] bg-background z-8 rounded-md shadow py-2 mr-4 ml-4 shrink-0"
				style={{
					height: `${((END_HOUR - START_HOUR) * 4 + 1.25) * blockHeight + 1}rem`,
				}}
			>
				<div className="relative w-full">
					{Array.from({ length: blocks + 1 }).map((_, i) => (
						<div
							// biome-ignore lint/suspicious/noArrayIndexKey: index is the only key
							key={i}
							className={cn(
								"absolute text-foreground/10 text-right pb-4 w-[calc(100%-1rem)] text-[0.6rem] font-mono mx-2 px-1 pt-1 flex justify-end",
								i % 4 === 0 && "text-foreground/50 text-xs border-t",
							)}
							style={{
								top: `${i * blockHeight}rem`,
							}}
						>
							{blockHeight >= 1.5 || i % 2 === 0
								? Temporal.PlainTime.from({
										hour: START_HOUR,
										minute: 0,
									})
										.add({
											minutes: 15 * i,
										})
										.toLocaleString("en-US", {
											hour: "2-digit",
											minute: "2-digit",
											hour12: true,
										})
								: null}
						</div>
					))}
				</div>
			</div>
			<div
				className="absolute left-0 mt-14 w-full"
				style={{
					height: `${((END_HOUR - START_HOUR) * 4 + 1.5) * blockHeight + 1}rem`,
				}}
			>
				<div className="relative w-full">
					{Array.from({ length: blocks + 1 }).map((_, i) => (
						<div
							// biome-ignore lint/suspicious/noArrayIndexKey: index is the only key
							key={i}
							className={cn(
								"absolute bg-foreground/5 h-px w-full",
								i % 4 === 0 && "bg-foreground/20",
							)}
							style={{
								top: `${i * blockHeight}rem`,
							}}
						/>
					))}
				</div>
			</div>
			{["Online", ...daysOfWeek].map((dow, di, arr) => (
				<div
					key={dow}
					className="flex flex-col h-full"
					style={{
						width: `calc((${width}ch + 0.5rem) * 7)`,
						height: `${((END_HOUR - START_HOUR) * 4 + 1.5) * blockHeight}rem`,
					}}
				>
					<h2
						className={cn(
							"text-lg font-black h-10 sticky top-2 text-muted-foreground bg-background mb-2 flex justify-start items-center px-2 py-1 z-7 shadow",
							di === 0 && "rounded-l-md pl-[10ch] ml-[-10ch]",
							di === arr.length - 1 && "rounded-r-md mr-2",
						)}
					>
						{dow}
					</h2>
					<div className="relative px-2 w-[calc(100%-0.75rem)] mt-2">
						{items
							.filter((i) => i.dayOfWeek === dow)
							.sort((a, b) =>
								Temporal.PlainTime.compare(
									a.time.start ?? Temporal.PlainTime.from("00:00"),
									b.time.start ?? Temporal.PlainTime.from("00:00"),
								),
							)
							.map((d, i, a) => {
								const courseId = d.eventName.split(": ")[0];
								const sectionId =
									d.description?.replace("Section: ", "").split(" — ")[0] ?? "";
								const isLocked =
									fromGenerator && locked[courseId]?.includes(sectionId);
								const isPinned =
									fromGenerator && pinned?.[courseId]?.includes(sectionId);

								return (
									// biome-ignore lint/suspicious/noArrayIndexKey: best key
									<Fragment key={i}>
										{i !== 0 && (
											<EventSeparator a={a[i - 1]} b={d} positioned toScale />
										)}
										<EventCard
											event={d}
											positioned
											className={cn(
												hoverId === `${d.eventName}:${d.description}` &&
													"ring-2 ring-primary bg-[color-mix(in_oklch,var(--background),var(--primary)_2%)]",
											)}
											icon={(() => {
												if (isLocked) return <Lock />;
												if (isPinned) return <Pin />;
											})()}
											onClick={() => {
												if (!fromGenerator) return;
												console.log("clk");
												updateStore((s) => ({
													projectData: {
														generator: {
															pinned: {
																...s.projectData.generator.pinned,
																[courseId]: isPinned
																	? s.projectData.generator.pinned?.[
																			courseId
																		].filter((s) => s !== sectionId)
																	: [
																			...(s.projectData.generator.pinned?.[
																				courseId
																			] ?? []),
																			sectionId,
																		],
															},
														},
													},
													appState: {
														generator: {
															selection: 1,
														},
													},
												}));
											}}
											onMouseOver={() =>
												updateStore({
													appState: {
														preview: {
															hoverId: `${d.eventName}:${d.description}`,
														},
													},
												})
											}
											onMouseOut={() =>
												updateStore({
													appState: {
														preview: {
															hoverId: undefined,
														},
													},
												})
											}
										/>
									</Fragment>
								);
							})}
					</div>
				</div>
			))}
		</div>
	);
}

function PreviewOptions({ size = "default" }: { size?: "sm" | "default" }) {
	const blockHeight = useSelector(store, (s) => s.appState.preview.blockHeight);
	const weekWidth = useSelector(store, (s) => s.appState.preview.weekWidth);

	return (
		<Popover>
			<PopoverTrigger>
				<Button variant="outline" size={size}>
					<Settings /> View Options
				</Button>
			</PopoverTrigger>
			<PopoverContent align="start" className="w-[40ch]">
				<PopoverTitle className="flex gap-2 items-center font-black">
					<Settings /> View Options
				</PopoverTitle>
				{/** biome-ignore lint/a11y/noLabelWithoutControl: ok, Slider is input */}
				<label className="flex gap-2 items-center">
					<span className="w-[12ch]">Event Height</span>
					<Slider
						className="flex-1"
						value={blockHeight}
						min={1}
						step={0.001}
						max={6}
						onValueChange={(v) =>
							updateStore({
								appState: {
									preview: {
										blockHeight: v as number,
									},
								},
							})
						}
					/>
					<span className="font-mono text-xs w-[4ch] text-right text-muted-foreground">
						{Math.round(blockHeight)}
					</span>
					<Button
						variant="ghost"
						size="icon-xs"
						onClick={() =>
							updateStore({
								appState: {
									preview: {
										blockHeight: 2,
									},
								},
							})
						}
					>
						<Undo />
					</Button>
				</label>
				{/** biome-ignore lint/a11y/noLabelWithoutControl: ok, Slider is input */}
				<label className="flex gap-2 items-center">
					<span className="w-[12ch]">Week Width</span>
					<Slider
						className="flex-1"
						value={weekWidth}
						onValueChange={(v) =>
							updateStore({
								appState: {
									preview: {
										weekWidth: v as number,
									},
								},
							})
						}
						min={22}
						step={0.001}
						max={60}
					/>
					<span className="font-mono text-xs w-[4ch] text-right text-muted-foreground">
						{Math.round(weekWidth)}
					</span>
					<Button
						variant="ghost"
						size="icon-xs"
						onClick={() =>
							updateStore({
								appState: {
									preview: {
										weekWidth: 32,
									},
								},
							})
						}
					>
						<Undo />
					</Button>
				</label>
			</PopoverContent>
		</Popover>
	);
}

function EventSeparator({
	a,
	b,
	positioned = false,
	toScale = false,
	forceMinSize = false,
	className,
	style,
}: {
	a: Event;
	b: Event;
	positioned?: boolean;
	toScale?: boolean | "reduced";
	forceMinSize?: boolean;
	className?: string;
	style?: CSSProperties;
}) {
	const blockHeight = useSelector(
		store,
		(s) => s.appState.preview.blockHeight * (toScale === true ? 1 : 0.3),
	);

	if (!a.time.start || !b.time.start || !a.time.end || !b.time.end) return;

	return (
		<div
			className={cn(
				"relative flex justify-around items-center text-center w-full text-[0.6rem] flex-col transition-opacity",
				positioned && "absolute",
				!forceMinSize &&
					toScale &&
					b.time.start.since(a.time.end).total("minutes") * blockHeight <= 20 &&
					"opacity-0",
				forceMinSize && "min-h-[0.6rem]",
				className,
			)}
			style={{
				top: positioned
					? `${((a.time.end.hour * 60 + a.time.end.minute - START_HOUR * 60) / 15) * blockHeight - 0.2}rem`
					: undefined,
				height: !toScale
					? "1rem"
					: `${((b.time.start.hour * 60 + b.time.start.minute - (a.time.end.hour * 60 + a.time.end.minute)) / 15) * blockHeight + 0.4}rem`,
				...style,
			}}
		>
			{Array.from({
				length: Math.floor(
					(blockHeight * b.time.start.since(a.time.end).total("minutes")) / 30,
				),
			}).map((_, i) => (
				// biome-ignore lint/suspicious/noArrayIndexKey: only available key
				<Dot key={i} className="text-foreground/20 text-base" />
			))}
			{b.time.start
				.since(a.time.end)
				.toLocaleString("en-US")
				.replaceAll(", ", " ")}
			{Array.from({
				length: Math.floor(
					(blockHeight * b.time.start.since(a.time.end).total("minutes")) / 30,
				),
			}).map((_, i) => (
				// biome-ignore lint/suspicious/noArrayIndexKey: only available key
				<Dot key={i} className="text-foreground/20 text-base" />
			))}
		</div>
	);
}

function EventCard({
	event,
	positioned = false,
	toScale = true,
	forceMinSize = false,
	icon,
	className,
	style,
	...props
}: {
	event: Event;
	positioned?: boolean;
	toScale?: boolean;
	forceMinSize?: boolean;
	icon?: React.ReactNode;
} & HTMLAttributes<HTMLDivElement>) {
	const blockHeight = useSelector(store, (s) => s.appState.preview.blockHeight);

	// https://stackoverflow.com/questions/3426404/create-a-hexadecimal-colour-based-on-a-string-with-javascript
	const stringToColor = useCallback((str: string) => {
		let hash = 0;
		str.split("").forEach((char) => {
			hash = char.charCodeAt(0) + ((hash << 5) - hash);
		});
		let colour = "#";
		for (let i = 0; i < 3; i++) {
			const value = (hash >> (i * 8)) & 0xff;
			colour += value.toString(16).padStart(2, "0");
		}
		return colour;
	}, []);

	const duration = useMemo(
		() =>
			!event.time.start || !event.time.end
				? 60
				: event.time.end.hour * 60 +
					event.time.end.minute -
					(event.time.start.hour * 60 + event.time.start.minute),
		[event],
	);

	if (!event.time.start || !event.time.end) {
		positioned = false;
	}

	return (
		<div
			key={event.eventName}
			className={cn(
				"relative bg-background rounded-md shadow px-4 py-2 pl-6 w-full flex flex-col",
				positioned ? "absolute" : "mb-2",
				forceMinSize && "min-h-40",
				className,
			)}
			style={{
				top: positioned
					? `${
							(
								// biome-ignore lint/style/noNonNullAssertion: guarneteed by check above
								(event.time.start!.hour * 60 +
									// biome-ignore lint/style/noNonNullAssertion: guarneteed by check above
									event.time.start!.minute -
									START_HOUR * 60) /
									15
							) *
								blockHeight -
							0.2
						}rem`
					: undefined,
				height: !toScale
					? "4rem"
					: `${(duration / 15) * (blockHeight) + 0.4}rem`,
				...style,
			}}
			{...props}
		>
			<div
				className="w-1 absolute inset-2 rounded-md"
				style={{
					background: stringToColor(event.eventName),
				}}
			/>
			<h3
				className="font-black text-foreground text-pretty pr-4"
				/** biome-ignore lint/security/noDangerouslySetInnerHtml: OK, Safe Source */
				dangerouslySetInnerHTML={{ __html: event.eventName }}
				style={
					{
						overflow: "hidden",
						display: "-webkit-box",
						WebkitBoxOrient: "vertical",
						WebkitLineClamp: (duration / 15) * blockHeight < 7 ? 1 : 2,
					} as CSSProperties
				}
			/>
			<div className="absolute top-2 right-2">{icon}</div>
			<p
				className="text-xs text-muted-foreground transition-all"
				/** biome-ignore lint/security/noDangerouslySetInnerHtml: OK, Safe Source */
				dangerouslySetInnerHTML={{
					__html: event.description ?? "",
				}}
				style={{
					...(forceMinSize || !toScale || (duration / 15) * blockHeight <= 5
						? { opacity: 0, marginBottom: "-1rem" }
						: {}),
				}}
			/>
			<div className="flex flex-col items-start justify-between mt-auto gap-1">
				<span
					className="text-xs text-muted-foreground flex items-start gap-0.5 transition-all"
					style={{
						...(forceMinSize || !toScale || (duration / 15) * blockHeight <= 6
							? { opacity: 0, marginTop: "-1rem" }
							: {}),
					}}
				>
					{event.dateRanges.map((r, i) => {
						const startDate = new Date(
							r.start.year ?? 0,
							(r.start.month ?? 0) - 1,
							r.start.day,
						).toLocaleDateString("en-US", {
							day: "numeric",
							month: "short",
						});
						const endDate = new Date(
							r.end.year ?? 0,
							(r.end.month ?? 0) - 1,
							r.end.day,
						).toLocaleDateString("en-US", {
							day: "numeric",
							month: "short",
						});

						return (
							<Fragment key={JSON.stringify(r.start)}>
								{i !== 0 && <Dot />}
								<span>
									{startDate !== endDate
										? `${startDate} – ${endDate}`
										: startDate}
								</span>
							</Fragment>
						);
					})}
				</span>
				<span className="text-xs font-black text-foreground truncate w-full min-w-0">
					{event.time.start && event.time.end && (
						<>
							{event.time.start.toLocaleString("en-US", {
								hour: "2-digit",
								minute: "2-digit",
								hour12: true,
							})}
							{" – "}
							{event.time.end.toLocaleString("en-US", {
								hour: "2-digit",
								minute: "2-digit",
								hour12: true,
							})}{" "}
							(
							{event.time.end
								.since(event.time.start)
								.toLocaleString("en-US")
								.replaceAll(", ", " ")}
							)
						</>
					)}
				</span>
			</div>
		</div>
	);
}

function GeneratorOptions() {
	const options = useSelector(
		store,
		(s) =>
			Object.fromEntries(
				Object.entries(s.projectData.generator).filter(([k]) => k !== "pinned"),
			) as Omit<GeneratorData, "pinned">,
		{
			compare: (a, b) => JSON.stringify(a) === JSON.stringify(b),
		},
	);

	return (
		<div className="flex flex-col gap-2">
			<h2 className="text-xl font-black text-foreground mt-6 -mb-2">
				Scheduling Options
			</h2>
			{/** biome-ignore lint/a11y/noLabelWithoutControl: OK */}
			<label className="flex items-center gap-2 ml-2">
				Pin Saved Sections
				<div className="ml-auto" />
				<Checkbox
					checked={options.pinned_saved}
					onCheckedChange={(v) =>
						updateStore({
							projectData: {
								generator: {
									pinned_saved: v,
								},
							},
							appState: {
								generator: {
									stale: true,
								},
							},
						})
					}
					className="mr-1"
				/>
			</label>
			{/** biome-ignore lint/a11y/noLabelWithoutControl: OK */}
			<label className="flex items-center gap-2 ml-2">
				Minimum Separation
				<div className="ml-auto" />
				<InputGroup className="w-[14ch]">
					<InputGroupInput
						className="input text-right"
						type="number"
						value={options.min_space}
						onChange={(e) =>
							updateStore({
								projectData: {
									generator: {
										min_space: Number(e.target.value),
									},
								},
								appState: {
									generator: {
										stale: true,
									},
								},
							})
						}
					/>
					<InputGroupAddon align="inline-end">mins</InputGroupAddon>
				</InputGroup>
			</label>
			{/** biome-ignore lint/a11y/noLabelWithoutControl: OK */}
			<label className="flex items-center gap-2 ml-2">
				Week Balance
				<div className="ml-auto" />
				<Select
					value={options.week_balance}
					onValueChange={(v) =>
						updateStore({
							projectData: {
								generator: {
									week_balance: v as "Balanced",
								},
							},
							appState: {
								generator: {
									stale: true,
								},
							},
						})
					}
				>
					<SelectTrigger className="w-[14ch]">
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						<SelectGroup>
							<SelectItem value="Balanced">Balanced</SelectItem>
							<SelectItem value="Heavy">Heavy</SelectItem>
						</SelectGroup>
					</SelectContent>
				</Select>
			</label>
			<h2 className="text-xl font-black text-foreground mt-6 -mb-2">
				Day Preferences
			</h2>
			{/** biome-ignore lint/a11y/noLabelWithoutControl: OK */}
			<label className="flex items-center gap-2 ml-2">
				Online
				<div className="ml-auto" />
				<Select
					value={options.online}
					onValueChange={(v) =>
						updateStore({
							projectData: {
								generator: {
									online: v as "Exclude",
								},
							},
							appState: {
								generator: {
									stale: true,
								},
							},
						})
					}
				>
					<SelectTrigger className="w-[12ch]">
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						<SelectGroup>
							<SelectItem value="Exclude">Exclude</SelectItem>
							<SelectItem value="Avoid">Avoid</SelectItem>
							<SelectItem value="Allow">Allow</SelectItem>
						</SelectGroup>
					</SelectContent>
				</Select>
			</label>
			{/** biome-ignore lint/a11y/noLabelWithoutControl: OK */}
			<label className="flex items-center gap-2 ml-2 border-b pb-2">
				All
				<div className="ml-auto" />
				<Select
					value={Object.values(options.days_of_week).reduce(
						(l, [_, r]) => (l === "[none]" || l === r ? r : "Select..."),
						"[none]",
					)}
					onValueChange={(v) =>
						updateStore((s) => ({
							projectData: {
								generator: {
									days_of_week: Object.fromEntries(
										daysOfWeek.map((d) => [
											d,
											[
												s.projectData.generator.days_of_week[d as "Monday"][0],
												v as "Balanced",
											],
										]),
									),
								},
							},
							appState: {
								generator: {
									stale: true,
								},
							},
						}))
					}
				>
					<SelectTrigger className="w-[14ch]">
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						<SelectGroup>
							<SelectItem value="Balanced">Balanced</SelectItem>
							<SelectItem value="Heavy">Heavy</SelectItem>
						</SelectGroup>
					</SelectContent>
				</Select>
				<Select
					value={Object.values(options.days_of_week).reduce(
						(l, [r, _]) => (l === "[none]" || l === r ? r : "Select..."),
						"[none]",
					)}
					onValueChange={(v) =>
						updateStore((s) => ({
							projectData: {
								generator: {
									days_of_week: Object.fromEntries(
										daysOfWeek.map((d) => [
											d,
											[
												v as "Exclude",
												s.projectData.generator.days_of_week[d as "Monday"][1],
											],
										]),
									),
								},
							},
							appState: {
								generator: {
									stale: true,
								},
							},
						}))
					}
				>
					<SelectTrigger className="w-[12ch]">
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						<SelectGroup>
							<SelectItem value="Exclude">Exclude</SelectItem>
							<SelectItem value="Avoid">Avoid</SelectItem>
							<SelectItem value="Allow">Allow</SelectItem>
						</SelectGroup>
					</SelectContent>
				</Select>
			</label>
			{daysOfWeek.map((w) => (
				<>
					{/** biome-ignore lint/a11y/noLabelWithoutControl: OK */}
					<label className="flex items-center gap-2 ml-2">
						{w}
						<div className="ml-auto" />
						<Select
							value={options.days_of_week[w as "Monday"][1]}
							onValueChange={(v) =>
								updateStore((s) => ({
									projectData: {
										generator: {
											days_of_week: {
												[w as "Monday"]: [
													s.projectData.generator.days_of_week[
														w as "Monday"
													][0],
													v as "Balanced",
												],
											},
										},
									},
									appState: {
										generator: {
											stale: true,
										},
									},
								}))
							}
						>
							<SelectTrigger className="w-[14ch]">
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								<SelectGroup>
									<SelectItem value="Balanced">Balanced</SelectItem>
									<SelectItem value="Heavy">Heavy</SelectItem>
								</SelectGroup>
							</SelectContent>
						</Select>
						<Select
							value={options.days_of_week[w as "Monday"][0]}
							onValueChange={(v) =>
								updateStore((s) => ({
									projectData: {
										generator: {
											days_of_week: {
												[w as "Monday"]: [
													v as "Exclude",
													s.projectData.generator.days_of_week[
														w as "Monday"
													][1],
												],
											},
										},
									},
									appState: {
										generator: {
											stale: true,
										},
									},
								}))
							}
						>
							<SelectTrigger className="w-[12ch]">
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								<SelectGroup>
									<SelectItem value="Exclude">Exclude</SelectItem>
									<SelectItem value="Avoid">Avoid</SelectItem>
									<SelectItem value="Allow">Allow</SelectItem>
								</SelectGroup>
							</SelectContent>
						</Select>
					</label>
				</>
			))}
			<h2 className="text-xl font-black text-foreground mt-6 -mb-2">Breaks</h2>
			<div className="flex flex-col gap-4">
				{options.breaks
					.filter(
						(b, i) =>
							i ===
							options.breaks.findLastIndex(
								(bb) => JSON.stringify(b[1]) === JSON.stringify(bb[1]),
							),
					)
					.map((b) => {
						const items = options.breaks
							.map((v, i) => [i, v] as const)
							.filter(
								([_i, bb]) => JSON.stringify(b[1]) === JSON.stringify(bb[1]),
							);
						const days = items.map(([_i, bb]) => bb[0]);
						const indexes = items.map(([i]) => Number(i));

						return (
							<div
								key={JSON.stringify(b)}
								className="flex items-center gap-2 flex-wrap"
							>
								<div className="flex flex-col gap-1">
									<InputOTP
										maxLength={4}
										defaultValue={`${b[1].start.hour.toString().padStart(2, "0")}${b[1].start.minute.toString().padStart(2, "0")}`}
										onBlur={(e) => {
											updateStore((s) => ({
												projectData: {
													generator: {
														breaks: s.projectData.generator.breaks.map(
															(bb, i) =>
																indexes.includes(i)
																	? [
																			bb[0],
																			{
																				start: {
																					hour: Number(
																						e.target.value.substring(0, 2),
																					),
																					minute: Number(
																						e.target.value.substring(3, 4),
																					),
																				},
																				end: bb[1].end,
																			},
																			b[2],
																			b[3],
																		]
																	: bb,
														),
													},
												},
											}));
										}}
									>
										<InputOTPGroup>
											<InputOTPSlot index={0} />
											<InputOTPSlot index={1} />
										</InputOTPGroup>
										<span className="w-4 text-center">:</span>
										<InputOTPGroup>
											<InputOTPSlot index={2} />
											<InputOTPSlot index={3} />
										</InputOTPGroup>
									</InputOTP>
									<span className="text-xs text-muted-foreground">Start</span>
								</div>
								<div className="flex flex-col gap-1">
									<span>—</span>
									<span className="text-xs h-[1em]"></span>
								</div>
								<div className="flex flex-col gap-1">
									<InputOTP
										maxLength={4}
										defaultValue={`${b[1].end.hour.toString().padStart(2, "0")}${b[1].end.minute.toString().padStart(2, "0")}`}
										onBlur={(e) => {
											updateStore((s) => ({
												projectData: {
													generator: {
														breaks: s.projectData.generator.breaks.map(
															(bb, i) =>
																indexes.includes(i)
																	? [
																			bb[0],
																			{
																				end: bb[1].start,
																				start: {
																					hour: Number(
																						e.target.value.substring(0, 2),
																					),
																					minute: Number(
																						e.target.value.substring(3, 4),
																					),
																				},
																			},
																			b[2],
																			b[3],
																		]
																	: bb,
														),
													},
													appState: {
														generator: {
															stale: true,
														},
													},
												},
											}));
										}}
									>
										<InputOTPGroup>
											<InputOTPSlot index={0} />
											<InputOTPSlot index={1} />
										</InputOTPGroup>
										<span className="w-4 text-center">:</span>
										<InputOTPGroup>
											<InputOTPSlot index={2} />
											<InputOTPSlot index={3} />
										</InputOTPGroup>
									</InputOTP>
									<span className="text-xs text-muted-foreground">End</span>
								</div>
								<div className="flex flex-col gap-1 ml-4">
									<InputOTP
										maxLength={3}
										defaultValue={`${b[2].hour.toString().padStart(1, "0")}${b[2].minute.toString().padStart(2, "0")}`}
										onBlur={(e) => {
											updateStore((s) => ({
												projectData: {
													generator: {
														breaks: s.projectData.generator.breaks.map(
															(bb, i) =>
																indexes.includes(i)
																	? [
																			bb[0],
																			bb[1],
																			{
																				hour: Number(
																					e.target.value.substring(0, 1),
																				),
																				minute: Number(
																					e.target.value.substring(1, 2),
																				),
																			},
																			b[3],
																		]
																	: bb,
														),
													},
													appState: {
														generator: {
															stale: true,
														},
													},
												},
											}));
										}}
									>
										<InputOTPGroup>
											<InputOTPSlot index={0} />
										</InputOTPGroup>
										<span className="w-4 text-center">:</span>
										<InputOTPGroup>
											<InputOTPSlot index={1} />
											<InputOTPSlot index={2} />
										</InputOTPGroup>
									</InputOTP>
									<span className="text-xs text-muted-foreground">
										Duration
									</span>
								</div>
								<div className="flex flex-col gap-1 ml-4">
									<ButtonGroup>
										{daysOfWeek.map((w) => (
											<Button
												key={w}
												variant={days.includes(w) ? "secondary" : "outline"}
												size="icon"
												onClick={() => {
													if (days.includes(w)) {
														updateStore((s) => ({
															projectData: {
																generator: {
																	breaks: s.projectData.generator.breaks.filter(
																		(_, i) => i !== indexes[days.indexOf(w)],
																	),
																},
															},
															appState: {
																generator: {
																	stale: true,
																},
															},
														}));
													} else {
														updateStore((s) => ({
															projectData: {
																generator: {
																	breaks: [
																		...s.projectData.generator.breaks,
																		[
																			w,
																			s.projectData.generator.breaks[
																				indexes[0]
																			][1],
																			s.projectData.generator.breaks[
																				indexes[0]
																			][2],
																			s.projectData.generator.breaks[
																				indexes[0]
																			][3],
																		],
																	],
																},
															},
															appState: {
																generator: {
																	stale: true,
																},
															},
														}));
													}
												}}
											>
												{w.substring(0, 1)}
											</Button>
										))}
									</ButtonGroup>
									<span className="text-xs text-muted-foreground">Days</span>
								</div>
								<div className="ml-auto">
									<Select
										value={b[3]}
										onValueChange={(v) =>
											updateStore((s) => ({
												projectData: {
													generator: {
														breaks: s.projectData.generator.breaks.map(
															(bb, i) =>
																indexes.includes(i)
																	? [
																			bb[0],
																			bb[1],
																			b[2],
																			v as AllowablePreference,
																		]
																	: bb,
														),
													},
												},
												appState: {
													generator: {
														stale: true,
													},
												},
											}))
										}
									>
										<SelectTrigger className="w-[12ch]">
											<SelectValue />
										</SelectTrigger>
										<SelectContent>
											<SelectGroup>
												<SelectItem value="Exclude">Exclude</SelectItem>
												<SelectItem value="Avoid">Avoid</SelectItem>
											</SelectGroup>
										</SelectContent>
									</Select>
									<span className="text-xs text-muted-foreground">
										Preference
									</span>
								</div>
							</div>
						);
					})}
			</div>
			<Button
				variant="outline"
				className="mt-4"
				onClick={() =>
					updateStore((s) => ({
						projectData: {
							generator: {
								breaks: [
									...s.projectData.generator.breaks,
									...daysOfWeek.map(
										(w) =>
											[
												w as DaysOfWeek,
												{
													start: { hour: 0, minute: 0 },
													end: { hour: 0, minute: 0 },
												},
												{ hour: 0, minute: 0 },
												"Avoid",
											] as (typeof s.projectData.generator.breaks)[number],
									),
								],
							},
						},
					}))
				}
			>
				<Plus /> Add
			</Button>
		</div>
	);
}

function Generator() {
	const salinaCourses = useSelector(store, (s) => s.projectData.salina_courses);
	const generatorOptions = useSelector(
		store,
		(s) =>
			Object.fromEntries(
				Object.entries(s.projectData.generator).filter(([k]) => k !== "pinned"),
			),
		{
			compare: (a, b) => JSON.stringify(a) === JSON.stringify(b),
		},
	);
	const dialogOpen = useSelector(store, (s) => s.appState.generator.open);
	const semesterId = useSelector(store, (s) => s.projectData.semester_id);
	const courses = useSelector(store, (s) => s.projectData.courses, {
		compare: (a, b) => a.length === b.length && a.every((id, i) => id === b[i]),
	});
	const isStale = useSelector(store, (s) => s.appState.generator.stale);

	const isGenerating = useSelector(
		store,
		(s) => s.appState.generator.generating,
	);

	useEffect(() => {
		if (!dialogOpen) return;

		if (!isStale) {
			updateStore({
				appState: {
					generator: {
						generating: false,
					},
				},
			});
			return;
		}

		updateStore({
			appState: {
				generator: {
					generating: true,
				},
			},
		});
		(async () => {
			await new Promise((res) => setTimeout(res, 100));
			const results = await invoke<Generations>("generate_options", {
				salinaCourses,
				options: {
					...generatorOptions,
					pinned: {},
				} as ProjectData["generator"],
				semesterId,
				courseIds: courses.map((c) => c.course_id),
			});
			updateStore({
				projectData: {
					generator: {
						pinned: generatorOptions.pinned_saved
							? Object.fromEntries(
									courses.map((c) => [c.course_id, c.sections]),
								)
							: undefined,
					},
				},
				appState: {
					generator: {
						generating: false,
						selection: 1,
						stale: false,
						generations: results.map((v) =>
							v.reduce(
								(l, [k, v]) => {
									l[k] ??= [] as string[];
									l[k].push(v);
									return l;
								},
								{} as Record<string, string[]>,
							),
						),
					},
				},
			});
		})();
	}, [
		dialogOpen,
		semesterId,
		courses,
		salinaCourses,
		isStale,
		generatorOptions,
	]);

	return (
		<Dialog open={dialogOpen}>
			<DialogContent
				className={cn(
					!isGenerating &&
						"inset-8 translate-0 max-w-screen! top-20 p-0 flex flex-col @container",
					isGenerating && "w-[80ch] h-48 flex justify-end items-start flex-col",
				)}
			>
				{isGenerating ? (
					<>
						<div className="shimmer text-muted-foreground/50 shimmer-color-foreground font-black">
							Generating Plausible schedules...
						</div>
						<Button
							variant="secondary"
							className="absolute top-4 right-4"
							onClick={() =>
								updateStore({
									appState: { generator: { open: false } },
								})
							}
						>
							Close <X />
						</Button>
					</>
				) : (
					<GeneratorResults />
				)}
			</DialogContent>
		</Dialog>
	);
}

function GeneratorResults() {
	const previewTab = useSelector(store, (s) => s.appState.preview.selection);

	// Project State
	const semesterId = useSelector(store, (s) => s.projectData.semester_id);
	const selection = useSelector(store, (s) => s.appState.generator.selection);
	const selectedCourses = useSelector(store, (s) => s.projectData.courses);
	const pinnedSections = useSelector(
		store,
		(s) => s.projectData.generator.pinned,
	);
	const generatorResults = useSelector(
		store,
		(s) => s.appState.generator.generations,
	);
	const results = useMemo(
		() =>
			generatorResults.filter((g) =>
				Object.entries(pinnedSections ?? {}).every(([k, v]) =>
					v.every((v) => g[k].includes(v)),
				),
			),
		[generatorResults, pinnedSections],
	);

	// Other State
	const { result: coursesDetails } = useAsync(async () => {
		return await Promise.all(
			selectedCourses.map(
				async (course) =>
					await invoke<Course | null>("course_details", {
						semesterId: semesterId,
						courseId: course.course_id,
					}),
			),
		);
	}, [semesterId, selectedCourses]);

	const items = useMemo(
		() =>
			selectedCourses?.flatMap((course) => {
				type Item = Parameters<typeof ListPreview>[number]["items"][number];
				const courseDetails = coursesDetails?.find(
					(c) => c?.course_id === course.course_id,
				);
				return (
					results?.[selection - 1]?.[course.course_id]?.flatMap?.((section) => {
						const sectionDetails = courseDetails?.sections.find(
							(s) => s.section_id === section,
						);

						const repeatedTimeInformation = new Set<string>();

						return (
							sectionDetails?.meeting_details.flatMap((m) =>
								[...m.days, ...(m.days.length === 0 ? ["Online"] : [])]
									.flatMap((d) => {
										const key = `${d}${JSON.stringify(m.time)}`;

										if (repeatedTimeInformation.has(key)) return undefined;
										repeatedTimeInformation.add(key);

										return {
											dateRanges:
												sectionDetails?.meeting_details.reduce(
													(p, mm) => [
														// biome-ignore lint/performance/noAccumulatingSpread: probably a bad way to implement, but for small datasets, should be negligable?
														...p,
														...mm.days
															.filter(
																(dd) =>
																	dd === d &&
																	JSON.stringify(mm.time) ===
																		JSON.stringify(m.time),
															)
															.map(() => ({
																start: Temporal.PlainDate.from(
																	mm.date?.start ?? "",
																),
																end: Temporal.PlainDate.from(
																	mm.date?.end ?? "",
																),
															})),
													],
													[] as {
														start: Temporal.PlainDate;
														end: Temporal.PlainDate;
													}[],
												) ?? [],
											dayOfWeek: d,
											eventName: `${course?.course_id}: ${courseDetails?.course_name}`,
											description: `Section: ${section} — ${sectionDetails.section_type}`,
											time: {
												start: m.time?.start
													? Temporal.PlainTime.from(m.time.start)
													: undefined,
												end: m.time?.end
													? Temporal.PlainTime.from(m.time.end)
													: undefined,
											},
										} as Item;
									})
									.filter((v) => v !== undefined),
							) ?? []
						);
					}) ?? []
				);
			}),
		[coursesDetails?.find, selectedCourses?.flatMap, selection, results],
	);

	const apply = useCallback(() => {
		console.log(results[selection - 1]);
		updateStore((s) => ({
			projectData: {
				courses: s.projectData.courses.map((c) => {
					c.sections = results[selection - 1][c.course_id];
					return c;
				}),
			},
			appState: {
				generator: {
					open: false,
				},
			},
		}));
	}, [results, selection]);

	useHotkey("ArrowLeft", () => {
		updateStore((s) => ({
			appState: {
				generator: {
					selection: Math.max(1, s.appState.generator.selection - 1),
				},
			},
		}));
	});

	useHotkey("ArrowRight", () => {
		console.log("right");
		updateStore((s) => ({
			appState: {
				generator: {
					selection: Math.min(
						s.appState.generator.selection + 1,
						results.length,
					),
				},
			},
		}));
	});

	useHotkey("Enter", apply);

	return (
		<div className="flex-1 w-full h-full max-h-full flex flex-col">
			<div className="flex items-center justify-start border-b p-6 gap-4">
				<h1 className="font-black text-lg flex items-center gap-2">
					<Sparkles /> Schedule Generator
				</h1>
				<div className="ml-auto" />
				<TabsRoot
					className="shrink-0 w-[20ch] overflow-hidden"
					value={previewTab}
					onValueChange={(v) =>
						updateStore({ appState: { preview: { selection: v } } })
					}
				>
					<TabsList variant="pill">
						<TabsTab
							value="list"
							className="**:data-label:overflow-clip **:data-label:whitespace-nowrap **:data-label:transition-all **:data-label:-ml-2 **:data-label:max-w-0 @2xs/tablist:**:data-label:ml-0 @2xs/tablist:**:data-label:max-w-[10ch] data-active:**:data-label:ml-0 data-active:**:data-label:max-w-[10ch]"
						>
							<Tooltip>
								<TooltipTrigger
									render={
										<span className="flex items-center gap-1 h-8">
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
							className="**:data-label:overflow-clip **:data-label:whitespace-nowrap **:data-label:transition-all **:data-label:-ml-2 **:data-label:max-w-0 @2xs/tablist:**:data-label:ml-0 @2xs/tablist:**:data-label:max-w-[10ch] data-active:**:data-label:ml-0 data-active:**:data-label:max-w-[10ch]"
						>
							<Tooltip>
								<TooltipTrigger
									render={
										<span className="flex items-center gap-1 h-8">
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
				</TabsRoot>
				<Button
					variant="secondary"
					onClick={() =>
						updateStore({
							appState: { generator: { open: false } },
						})
					}
				>
					Close <X />
				</Button>
			</div>
			{results.length === 0 ? (
				<Empty className="flex-1">
					<EmptyHeader>
						<EmptyMedia variant="icon">
							<FaceSlightlyFrowning />
						</EmptyMedia>
						<EmptyTitle>Schedule was unable to be generated</EmptyTitle>
						<EmptyDescription>
							Given your criteria, a schedule was not able to be generated
						</EmptyDescription>
					</EmptyHeader>
					<EmptyContent className="flex-row justify-center gap-2">
						<Button
							variant="secondary"
							onClick={() =>
								updateStore({
									appState: {
										selectionTabSelection: "courses",
										generator: {
											open: false,
										},
									},
								})
							}
						>
							<BookBookmark /> Change Courses
						</Button>
						<Button
							onClick={() =>
								updateStore({
									appState: {
										generator: {
											open: false,
										},
									},
								})
							}
						>
							<Settings2 /> Change Criteria
						</Button>
					</EmptyContent>
				</Empty>
			) : (
				<ScrollArea className="flex-1 h-[calc(100cqh-20rem)]">
					<div className={cn("py-2", previewTab === "list" && "px-2")}>
						{previewTab === "list" ? (
							<ListPreview items={items} fromGenerator />
						) : (
							<WeekPreview items={items} fromGenerator />
						)}
					</div>
				</ScrollArea>
			)}
			<div className="flex border-t justify-start items-center p-6 gap-4">
				<PreviewOptions />
				{results.length === 0 ? (
					<div />
				) : (
					<>
						<InputGroup className="w-34 h-9 ml-[-0.5px]">
							<InputGroupButton
								className="-ml-px border-r-border size-9 rounded-none rounded-l-md hover:bg-border"
								onClick={() =>
									updateStore((s) => ({
										appState: {
											generator: {
												selection: Math.max(
													Math.min(
														s.appState.generator.selection - 1,
														results.length,
													),
													1,
												),
											},
										},
									}))
								}
							>
								<ChevronLeft />
							</InputGroupButton>
							<InputGroupInput
								type="number"
								value={selection}
								className="input font-mono text-foreground h-9 text-right"
								onChange={(evt) =>
									updateStore({
										appState: {
											generator: {
												selection: Math.max(
													Math.min(
														Number(evt.target.value) || 1,
														results.length,
													),
													1,
												),
											},
										},
									})
								}
								min={1}
								max={results.length}
							/>
							<InputGroupButton
								className="-mr-px border-l-border size-9 rounded-none rounded-r-md hover:bg-border"
								onClick={() =>
									updateStore((s) => ({
										appState: {
											generator: {
												selection: Math.max(
													Math.min(
														s.appState.generator.selection + 1,
														results.length,
													),
													1,
												),
											},
										},
									}))
								}
							>
								<ChevronRight />
							</InputGroupButton>
						</InputGroup>
						<span className="text-muted-foreground text-xs gap-1 flex items-center -ml-2">
							<Slash />
							<span className="font-mono ml-1 w-[3ch] text-right">
								{results.length}
							</span>
						</span>
					</>
				)}
				<div className="ml-auto" />
				<Button
					variant="secondary"
					className="rounded-lg"
					onClick={apply}
					disabled={results.length === 0}
				>
					Apply
					<Kbd className="text-primary! bg-primary/10!">
						<CornerDownLeft />
					</Kbd>
				</Button>
			</div>
		</div>
	);
}
