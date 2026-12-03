import { createStore } from "@tanstack/react-store";
import { invoke } from "@tauri-apps/api/core";
import deepmerge from "deepmerge";
import type { usePanelCallbackRef } from "react-resizable-panels";
import type { Generations, ProjectData } from "@/types/projects";
import type { Course, CourseState, SemesterState } from "@/types/semesters";

export const store = createStore({
	projectData: {
		name: "",
		state: "Future",
		semester_id: "",
		salina_courses: "Include",
		order: 0,
		courses: [],
	} as ProjectData,
	refs: {
		sidebarPanel: null as ReturnType<typeof usePanelCallbackRef> | null,
		previewPanel: null as ReturnType<typeof usePanelCallbackRef> | null,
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
		selectionTabSelection: "courses" as "courses" | "generator",
		preview: {
			collapsed: false,
			hoverId: undefined as string | undefined,
			selection: "list" as "list" | "week",
			blockHeight: 2,
			weekWidth: 32,
		},
		courseSearch: {
			open: false,
			search: "",
			quieriedEmpty: true,
			selection: 0,
			animate: true,
		},
		sectionSearch: {
			open: false,
			course: null as Course | null,
			selection: 0,
			animate: true,
		},
		generator: {
			open: false,
			stale: true,
			generating: true,
			selection: 1,
			applied: -1,
			locked: {} as Record<string, string[]>,
			pinned: {} as Record<string, string[]>,
			generations: {} as Record<string, string[]>[],
		},
		creditHourMismatch: [] as string[],
	},
});

type DeepPartial<T> = T extends object
	? {
			[P in keyof T]?: DeepPartial<T[P]>;
		}
	: T;

type StoreUpdateParam = DeepPartial<typeof store.state>;

export function updateStore(
	newS: StoreUpdateParam | ((s: typeof store.state) => StoreUpdateParam),
) {
	return store.setState((s) =>
		deepmerge(
			s,
			typeof newS === "function"
				? (newS(s) as typeof store.state)
				: (newS as typeof store.state),
			{ arrayMerge: (_, n) => n },
		),
	);
}

export function save() {
	invoke("save_project", { id: store.state.appState.projectId });
	updateStore({
		appState: {
			saved: true,
		},
	});
}
