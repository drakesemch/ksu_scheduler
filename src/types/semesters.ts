export type SemesterState = {
	id: string;
	path: string;
	name: string;
	download_state: "Downloaded" | "Downloading" | "Queued" | "None";
	rows: number;
}[];

//generated using ai, from rs structs
export interface Range<T> {
	start: T;
	end: T;
}

export interface Date {
	month: number;
	day: number;
	year: number;
}

export interface Time {
	hour: number;
	minute: number;
}

export type DaysOfWeek =
	| "Monday"
	| "Tuesday"
	| "Wednesday"
	| "Thursday"
	| "Friday"
	| "Saturday"
	| "Sunday";

export const daysOfWeek = [
	"Monday",
	"Tuesday",
	"Wednesday",
	"Thursday",
	"Friday",
	"Saturday",
	"Sunday",
] as DaysOfWeek[];

export type SectionType =
	| "Lecture"
	| "Recitation"
	| "Laboratory"
	| "Studio"
	| "Seminar"
	| "FieldExperience"
	| "Activity"
	| "Quiz"
	| "Internship"
	| "StudentTeaching"
	| "Research"
	| "Practicum"
	| "IndependentStudy"
	| "InduvidualInstruction"
	| "Other"
	| "NotAvailable";

export type MeetingMethod =
	| "InPerson"
	| "Online"
	| "GuidedStudy"
	| "Hybrid"
	| "NotAvailable";

export interface CreditHours {
	min: number;
	max: number;
}

export interface Course {
	course_id: string;
	course_name: string;
	credit_hours: CreditHours;
	section_types: SectionType[];
	sections: Section[];
	additional_information: string[];
}

export interface Section {
	department: string;
	section_id: string;
	class_number: number;
	section_type: SectionType;
	meeting_details: MeetingTimes[];
	instructors: string[];
	enrollment: Enrollment;
	additional_information: string[];
	special_considerations: string;
}

export interface MeetingTimes {
	method: MeetingMethod;
	date: Range<Date> | null;
	time: Range<Time> | null;
	by_appointment: boolean;
	online: boolean;
	days: DaysOfWeek[];
}

export interface Enrollment {
	enrolled: number;
	capacity: number;
	waitlisted: number;
}

export type CourseState = [string, Course[]];

export function formatStructToText(label: string) {
	return label.replaceAll(/(?<=.+)(?=[A-Z])/g, " ");
}
