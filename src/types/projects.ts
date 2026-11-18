export interface Project {
	id: string;
	path: string;
	order: number;
	updated: number;
	created: number;
	data: ProjectData;
	saved: boolean;
}

export interface ProjectData {
	name: string;
	semester_id: string;
	state: EnrollmentState;
	classes: string[];
}

export type EnrollmentState = "Completed" | "Enrolled" | "Planned" | "Future";

export type ProjectState = Project[];

import { CheckCircle, Clock, ClockFading, ReceiptText } from "lucide-react";

export const enrollmentStates = [
	{
		id: "Completed",
		icon: CheckCircle,
		label: "Completed",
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
