export interface Project {
	id: string;
	path: string;
	updated: number;
	created: number;
	data: ProjectData;
	saved: boolean;
}

export interface ProjectData {
	order: number;
	name: string;
	state: EnrollmentState;
	semester_id: string;
	salina_courses: "Include" | "Exclude" | "Exclusive";
	courses: CourseData[];
	generator: GeneratorData;
}

export type EnrollmentState =
	| "Completed"
	| "InProgress"
	| "Enrolled"
	| "Planned"
	| "Future";

export interface CourseData {
	course_id: string;
	credit_hours: number;
	sections: string[];
	notes: string;
}

export interface GeneratorData {
	pinned?: Record<string, string[]>;
	pinned_saved: boolean;
	online: AllowablePreference;
	days_of_week: Record<DaysOfWeek, [AllowablePreference, TimingPreference]>;
	week_balance: TimingPreference;
	breaks: [DaysOfWeek, Range<Time>, Time, AllowablePreference][];
	min_space: number;
}

export type AllowablePreference = "Exclude" | "Avoid" | "Allow";
export type TimingPreference = "Balanced" | "Heavy";

export type Generations = [string, string][][];

export type ProjectState = Project[];

import {
	CheckCheck,
	CheckCircle,
	CircleDashedCheck,
	Clock,
	ClockFading,
	GraduationCap,
	ReceiptText,
	TowerControl,
} from "lucide-react";
import type { DaysOfWeek, Range, Time } from "./semesters";

export const salinaStates = [
	{
		id: "Include",
		icon: CheckCheck,
		label: "All Regions (incl. salina)",
	},
	{
		id: "Exclude",
		icon: GraduationCap,
		label: "K-State Manhattan (excl. salina)",
	},
	{
		id: "Exclusive",
		icon: TowerControl,
		label: "K-State Salina (only salina)",
	},
];

export const enrollmentStates = [
	{
		id: "Completed",
		icon: CheckCircle,
		label: "Completed",
	},
	{
		id: "InProgress",
		icon: CircleDashedCheck,
		label: "In Progress",
	},
	{
		id: "Enrolled",
		icon: ReceiptText,
		label: "Enrolled",
	},
	{
		id: "Planned",
		icon: Clock,
		label: "Planned",
	},
	{
		id: "Future",
		icon: ClockFading,
		label: "Future",
	},
];
