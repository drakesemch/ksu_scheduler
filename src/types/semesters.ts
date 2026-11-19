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
	month: number; // u8
	day: number; // u8
	year: number; // u16
}

export interface Time {
	hour: number; // u8
	minute: number; // u8
}

export type DaysOfWeek =
	| "Monday"
	| "Tuesday"
	| "Wednesday"
	| "Thursday"
	| "Friday"
	| "Saturday"
	| "Sunday";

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
	min: number; // f32
	max: number; // f32
}

export interface Course {
	course_id: string;
	course_name: string;
	credit_hours: CreditHours;
	section_types: SectionType[]; // Rust BTreeSet serializes as an array
	sections: Section[];
	additional_information: string[];
}

export interface Section {
	department: string;
	section: string;
	class_number: number; // u16
	section_type: SectionType;
	meeting_details: MeetingTimes[];
	instructors: string[];
	enrollment: Enrollment;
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
	enrolled: number; // u16
	capacity: number; // u16
	waitlisted: number; // u16
}

export type CourseState = [string, Course[]];

export function formatSectionType(sectionType: SectionType) {
	return sectionType.replaceAll(/(?<=.+)(?=[A-Z])/g, " ");
}
