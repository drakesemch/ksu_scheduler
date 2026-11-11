use std::collections::BTreeSet;

use fancy_regex::Regex;
use itertools::Itertools;
use time::{Date, Month, Time};

#[derive(Debug)]
struct SectionOption {
    department: String,
    course_information: CourseInformation,
    section_information: SectionInformation,
    capacity: SectionCapacity,
    special_considerations: String,
    additional_information: String,
}

impl SectionOption {
    pub fn new(department: String, course_code: String, section_code: String, course_details: String, meeting_information: String, instructors: String, capacity: String, special_considerations: String, additional_information: String) -> Self {
        Self {
            department,
            course_information: CourseInformation::new(course_code, course_details.clone()),
            additional_information: additional_information,
            capacity: SectionCapacity::new(capacity),
            section_information: SectionInformation::new(section_code, course_details, meeting_information, instructors),
            special_considerations
        }
    }
}

#[derive(Debug)]
struct CourseInformation {
    raw: String,
    name: String,
    course_code: String,
    course_number: u32,
    credit_hours: CreditHours,
}

impl CourseInformation {
    pub fn new(course_code: String, course_details: String) -> Self {
        let (name, extra) = course_details.lines().collect_tuple().unwrap();
        
        let number_regex = Regex::new(r"(?<=Class Nbr: )\d{5}").unwrap();
        let credit_hours = Regex::new(r"(?<=Credit Hours: )(\d{1,2})(?:\-|)(\d{1,2}|)").unwrap();

        let name = name.to_string();
        let course_number = number_regex.find(extra).unwrap().unwrap().as_str().parse().unwrap();

        let mut credit_hours_iter = credit_hours.captures(extra).unwrap();
        let credit_hours_min;
        let mut credit_hours_max;
        if credit_hours_iter.is_some() && let credit_hours_iter = credit_hours_iter.unwrap() {
            credit_hours_min = credit_hours_iter.get(1).unwrap().as_str().parse().unwrap();
            credit_hours_max = credit_hours_min;
            if credit_hours_iter.get(2).is_some() && credit_hours_iter.get(2).unwrap().as_str().parse::<u8>().is_ok() {
                credit_hours_max = credit_hours_iter.get(2).unwrap().as_str().parse().unwrap();
            }
        } else {
            credit_hours_min = 0;
            credit_hours_max = 0;
        }

        Self {
            raw: course_details,
            name,
            course_code,
            course_number,
            credit_hours: CreditHours { min: credit_hours_min, max: credit_hours_max }
        }
    }
}

#[derive(Debug)]
struct CreditHours {
    min: u8,
    max: u8
}

#[derive(Debug)]
struct SectionInformation {
    raw: String,
    section: String,
    meeting: MeetingDetails,
    instructors: Vec<String>,
}

impl SectionInformation {
    pub fn new(section: String, course_details: String, meeting_information: String, instructors: String) -> Self {
        fn to_date(str: &str) -> Date {
            let mut parts = str.split("/");
            let month: u8 = parts.next().unwrap().parse().unwrap();
            let day: u8 = parts.next().unwrap().parse().unwrap();
            let year: i32 = parts.next().unwrap().parse().unwrap();
            Date::from_calendar_date(year, Month::January.nth_next(month - 1), day).unwrap()
        }

        fn to_time(str: &str) -> Time {
            let mut parts = str.split(":");
            let hour = parts.next().unwrap().parse().unwrap();
            let minute = parts.next().unwrap().split(" ").next().unwrap().parse().unwrap();
            Time::from_hms(hour, minute, 0).unwrap()
        }

        fn to_method(str: &str) -> MeetingType {
            match str {
                "Lecture" => MeetingType::Lecture,
                "Recitation" => MeetingType::Recitation,
                "Labratory" => MeetingType::Labratory,
                "Studio" => MeetingType::Studio,
                "Seminar" => MeetingType::Seminar,
                "Field Experience" => MeetingType::FieldExperience,
                "Activity" => MeetingType::Activity,
                "Quiz" => MeetingType::Quiz,
                "Internship" => MeetingType::Internship,
                "Student Teaching" => MeetingType::StudentTeaching,
                "Research" => MeetingType::Research,
                "Practicum" => MeetingType::Practicum,
                "Independent Study" => MeetingType::IndependentStudy,
                "Induvidual Instruction" => MeetingType::InduvidualInstruction,
                "Other" => MeetingType::Other,
                _ => MeetingType::NotAvailable,
            }
        }

        let raw = meeting_information.clone();
        let meeting_information = meeting_information.lines().next().unwrap(); // assume the first line will the source of truth?
        let (dates, days, times) = meeting_information.split(" ").collect_tuple().unwrap();

        let mut dates = dates.split(" - ");
        let start_date = to_date(dates.next().unwrap());
        let end_date = to_date(dates.next().unwrap());

        let method = to_method(course_details.lines().last().unwrap().split(" | ").next().unwrap());

        let instructors = instructors.split("\n").map(|s| {s.to_string()}).collect_vec();

        match days.trim() {
            "ONLN" => {
                Self {
                    raw,
                    section,
                    instructors,
                    meeting: MeetingDetails {
                        days: BTreeSet::new(),
                        in_person: false,
                        online: true,
                        appointment: false,
                        method,
                        start_date,
                        end_date,
                        start_time: None,
                        end_time: None
                    }
                }
            }
            "APPT" => {
                Self {
                    raw,
                    section,
                    instructors,
                    meeting: MeetingDetails {
                        days: BTreeSet::new(),
                        in_person: false,
                        online: false,
                        appointment: true,
                        method,
                        start_date,
                        end_date,
                        start_time: None,
                        end_time: None
                    }
                }
            }
            _ => {
                let mut meeting_days = BTreeSet::new();
                if days.contains("M") {meeting_days.insert(MeetingDays::Monday);}
                if days.contains("T") {meeting_days.insert(MeetingDays::Tuesday);}
                if days.contains("W") {meeting_days.insert(MeetingDays::Wednesday);}
                if days.contains("U") {meeting_days.insert(MeetingDays::Thursday);}
                if days.contains("F") {meeting_days.insert(MeetingDays::Friday);}
                if days.contains("S") {meeting_days.insert(MeetingDays::Saturday);}

                let start = Regex::new(r"(?<=(?:M|T|W|U|F|S|){1,6} )\d{1,2}:\d{2} (?:A|P)M").unwrap();
                let end = Regex::new(r"(?<= - )\d{1,2}:\d{2} (?:A|P)M").unwrap();

                let start_time;
                let end_time;

                if times.trim().is_empty() {
                    start_time = None;
                    end_time = None;
                } else {
                    start_time = Some(to_time(start.find(times).unwrap().unwrap().as_str()));
                    end_time = Some(to_time(end.find(times).unwrap().unwrap().as_str()));
                }

                Self {
                    raw,
                    section,
                    instructors,
                    meeting: MeetingDetails {
                        days: meeting_days,
                        in_person: true,
                        online: false,
                        appointment: false,
                        method,
                        start_date,
                        end_date,
                        start_time,
                        end_time
                    }
                }
            }
        }
    }
}

#[derive(Debug)]
struct MeetingDetails {
    days: BTreeSet<MeetingDays>,
    in_person: bool,
    online: bool,
    appointment: bool,
    method: MeetingType,
    start_date: Date,
    end_date: Date,
    start_time: Option<Time>,
    end_time: Option<Time>,
}

#[derive(Ord, PartialOrd, Eq, PartialEq, Debug)]
enum MeetingDays {
    Monday,
    Tuesday,
    Wednesday,
    Thursday,
    Friday,
    Saturday,
}

#[derive(Debug)]
enum MeetingType {
    Lecture,
    Recitation,
    Labratory,
    Studio,
    Seminar,
    FieldExperience,
    Activity,
    Quiz,
    Internship,
    StudentTeaching,
    Research,
    Practicum,
    IndependentStudy,
    InduvidualInstruction,
    Other,
    NotAvailable,
}

#[derive(Debug)]
struct SectionCapacity {
    enrolled: u16,
    capacity: u16,
    waitlisted: u16,
}

impl SectionCapacity {
    pub fn new(section_capacity: String) -> Self {
        dbg!(&section_capacity);
        let mut lines = section_capacity.lines();
        let mut line_one_parts = lines.next().unwrap().split(": ").last().unwrap().split("/");
        let enrolled: u16 = line_one_parts.next().unwrap().parse().unwrap();
        let capacity: u16 = line_one_parts.next().unwrap().parse().unwrap();
        let waitlisted: u16 = lines.next().unwrap().split(": ").last().unwrap().parse().unwrap();

        Self {
            enrolled,
            capacity,
            waitlisted
        }
    }
}