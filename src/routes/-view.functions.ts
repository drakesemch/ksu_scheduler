import { createStore } from "@tanstack/react-store";
import { invoke } from "@tauri-apps/api/core";
import deepmerge from "deepmerge";
import type { usePanelCallbackRef } from "react-resizable-panels";
import type {
	AllowablePreference,
	ProjectData,
	TimingPreference,
} from "@/types/projects";
import {
	type Course,
	type CourseState,
	type DaysOfWeek,
	daysOfWeek,
	type SemesterState,
} from "@/types/semesters";

export const store = createStore({
	projectData: {
		order: 0,
		name: "",
		semester_id: "",
		state: "Future",
		salina_courses: "Include",
		courses: [],
		generator: {
			pinned: {},
			pinned_saved: true,
			online: "Avoid" as AllowablePreference,
			days_of_week: Object.fromEntries(
				daysOfWeek.map((d) => [
					d,
					["Allow" as AllowablePreference, "Balanced" as TimingPreference],
				]),
			) as Record<DaysOfWeek, [AllowablePreference, TimingPreference]>,
			week_balance: "Balanced",
			breaks: [],
			min_space: 5,
		},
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
