use std::{collections::{BTreeMap, BTreeSet}, fs::File, io::{self, BufRead}, path::Path, str::FromStr, sync::{Mutex, OnceLock}};

use fancy_regex::{Captures, Regex};
use itertools::Itertools;
use serde::Serialize;
use serde_json::json;

#[derive(Debug, Serialize)]
pub struct Range<T> {
    start: T,
    end: T,
}

#[derive(Debug, Serialize)]
pub struct Date {
    month: u8,
    day: u8,
    year: u16
}

impl FromStr for Date {
    type Err = String;

    fn from_str(s: &str) -> Result<Self, Self::Err> {
        let mut parts = s.split("/");
        Ok(Self {
            month: parts.next().unwrap().parse().unwrap(),
            day: parts.next().unwrap().parse().unwrap(),
            year: format!("20{}", parts.next().unwrap()).parse().unwrap(),
        })
    }
}

#[derive(Debug, Serialize)]
pub struct Time {
    hour: u8,
    minute: u8,
}

impl FromStr for Time {
    type Err = String;

    fn from_str(s: &str) -> Result<Self, Self::Err> {
        Ok(Self {
            hour: get_regex_match(r"\d{1,2}(?=:)", s, 0).parse::<u8>().unwrap() + if s.to_lowercase().contains("pm") {12} else {0},
            minute: get_regex_match(r"(?<=:)\d{1,2}(?= )", s, 0).parse().unwrap(),
        })
    }
}

#[derive(Ord, PartialOrd, Eq, PartialEq, Debug, Serialize)]
pub enum DaysOfWeek {
    Monday,
    Tuesday,
    Wednesday,
    Thursday,
    Friday,
    Saturday,
    Sunday,
}

#[derive(Ord, PartialOrd, Eq, PartialEq, Clone, Copy, Debug, Serialize)]
pub enum SectionType {
    Lecture,
    Recitation,
    Laboratory,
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

impl FromStr for SectionType {
    type Err = String;

    fn from_str(s: &str) -> Result<Self, Self::Err> {
        match s.to_lowercase().as_str() {
            "lecture" => Ok(SectionType::Lecture),
            "recitation" => Ok(SectionType::Recitation),
            "laboratory" => Ok(SectionType::Laboratory),
            "studio" => Ok(SectionType::Studio),
            "seminar" => Ok(SectionType::Seminar),
            "field experience" => Ok(SectionType::FieldExperience),
            "activity" => Ok(SectionType::Activity),
            "quiz" => Ok(SectionType::Quiz),
            "internship" => Ok(SectionType::Internship),
            "student teaching" => Ok(SectionType::StudentTeaching),
            "research" => Ok(SectionType::Research),
            "practicum" => Ok(SectionType::Practicum),
            "independent study" => Ok(SectionType::IndependentStudy),
            "induvidual instruction" => Ok(SectionType::InduvidualInstruction),
            "other" => Ok(SectionType::Other),
            "not available" => Ok(SectionType::NotAvailable),
            _ => Ok(SectionType::NotAvailable),
        }
    }
}

#[derive(Ord, PartialOrd, Eq, PartialEq, Clone, Debug, Serialize)]
pub enum MeetingMethod {
    InPerson,
    Online,
    GuidedStudy,
    Hybrid,
    NotAvailable
}

impl FromStr for MeetingMethod {
    type Err = String;

    fn from_str(s: &str) -> Result<Self, Self::Err> {
        match s.to_lowercase().as_str() {
            "in person" => Ok(MeetingMethod::InPerson),
            "distance/online" => Ok(MeetingMethod::Online),
            "guided study" => Ok(MeetingMethod::GuidedStudy),
            "hybrid/blended" => Ok(MeetingMethod::Hybrid),
            _ => Ok(MeetingMethod::NotAvailable),
        }
    }
}

#[derive(Debug, Serialize)]
pub struct CreditHours {
    min: f32,
    max: f32
}

#[derive(Debug, Serialize)]
pub struct Course {
    course_id: String,
    course_name: String,
    credit_hours: CreditHours,
    section_types: BTreeSet<SectionType>,
    sections: Vec<Section>,
    additional_information: Vec<String>,
}

impl Course {
    fn default() -> Course {
        Course {
            course_id: "".to_string(),
            course_name: "".to_string(),
            credit_hours: CreditHours { min: 999.9, max: 0.0 },
            section_types: BTreeSet::new(),
            sections: Vec::new(),
            additional_information: Vec::new(),
        }
    }
}

#[derive(Debug, Serialize)]
pub struct Section {
    department: String,
    section: String,
    class_number: u16,
    section_type: SectionType,
    meeting_details: Vec<MeetingTimes>,
    instructors: Vec<String>,
    enrollment: Enrollment,
    special_considerations: String,
}

#[derive(Debug, Serialize)]
pub struct MeetingTimes {
    method: MeetingMethod,
    date: Option<Range<Date>>,
    time: Option<Range<Time>>,
    by_appointment: bool,
    online: bool,
    days: BTreeSet<DaysOfWeek>,
}

#[derive(Debug, Serialize)]
pub struct Enrollment {
    enrolled: u16,
    capacity: u16,
    waitlisted: u16
}

pub struct CourseCatalog {
    courses: Mutex<BTreeMap<String, Course>>,
}

impl CourseCatalog {
    pub fn new() -> Self {
        Self {
            courses: Mutex::new(BTreeMap::new())
        }
    }

    pub fn from_file(file: &str) -> Self {
        let mut course_catalog = Self {
            courses: Mutex::new(BTreeMap::new())
        };

        if let Ok(mut lines) = read_lines(file) {
            lines.next();
            for line in lines.map_while(Result::ok) {
                course_catalog.add_line(line.as_str());
            }
        }

        return course_catalog;
    }
    
    pub fn add_line(self: &mut Self, line_item: &str) {
        // dbg!(line_item);
        let mut courses = self.courses.lock().unwrap();

        // Parse the line
        let mut parts = line_item.split(",");

        // Get all columns of data
        let department = parts.next().unwrap();
        let course_code = parts.next().unwrap();
        let section_code = parts.next().unwrap();
        let course_details = parts.next().unwrap();
        let meeting_information = parts.next().unwrap();
        let instructors = parts.next().unwrap();
        let capacity = parts.next().unwrap();
        let special_considerations = parts.next().unwrap();
        let additional_information = parts.next().unwrap();
        let _ = parts.next().is_none_or(|_| {panic!("more columns than anticipated");});

        // Make necassary modifications

        // course details format
        // TITLE
        // Class Nbr: ##### | Credit Hours: # or #-#
        // Meeting Type | Section Type
        let mut course_details = course_details.split("\\n");
        let course_title = course_details.next().unwrap();
        let course_nbr_and_credit_hours = course_details.next().unwrap();
        let course_number: u16;
        let credit_hour_min: f32;
        let credit_hour_max: f32;
        if course_nbr_and_credit_hours.contains("|") {
            course_number = get_regex_match(r"(?<=Class Nbr: )(?:.*)(?= \|)", course_nbr_and_credit_hours, 0).parse().unwrap();
            let credit_hours_str = get_regex_match(r"(?<=\| Credit Hours: )(?:.*)", course_nbr_and_credit_hours, 0);
            if credit_hours_str.contains("-") {
                // dbg!("credit hours", get_regex_match(r"(?:\d{1,2})-(?:\d{1,2})", credit_hours_str, 0));
                credit_hour_min = get_regex_match(r"(?:\d|\.){1,3}(?=-(?:\d|\.){1,3})", credit_hours_str, 0).parse().unwrap();
                credit_hour_max = get_regex_match(r"(?<=(?:\d|\.){1,3}-)(?:\d|\.){1,3}", credit_hours_str, 0).parse().unwrap();
            } else {
                credit_hour_min = credit_hours_str.parse().unwrap();
                credit_hour_max = credit_hours_str.parse().unwrap();
            }
        } else {
            course_number = get_regex_match(r"(?<=Class Nbr: )(?:.*)", course_nbr_and_credit_hours, 0).parse().unwrap();
            credit_hour_min = 0.0;
            credit_hour_max = 0.0;
        }

        let meeting_and_section_type = course_details.next().unwrap();
        let meeting_method: MeetingMethod = get_regex_match(r"(?:.*)(?= \|)", meeting_and_section_type, 0).parse().unwrap();
        let section_type: SectionType = get_regex_match(r"(?<=\| )(?:.*)", meeting_and_section_type, 0).parse().unwrap();

        // meeting information
        let meeting_information = meeting_information.split("\\n");
        let mut meeting_details = Vec::<MeetingTimes>::new();

        // line format 1/19/27-5/7/27 W 8:00 AM-12:05 PM or 1/19/27-3/12/27 ONLN/APPT
        for line in meeting_information {
            let mut days_of_week = BTreeSet::new();

            if line == "" {
                meeting_details.push(MeetingTimes { method: meeting_method.clone(), date: None, time: None, by_appointment: false, online: false, days: days_of_week });
                continue;
            }

            let mut parts = line.split(" ");
            let mut date_range_parts = parts.next().unwrap().split("-");
            let date_range = Range::<Date> {
                start: date_range_parts.next().unwrap().parse().unwrap(),
                end: date_range_parts.next().unwrap().parse().unwrap(),
            };

            if parts.clone().count() == 0 {
                meeting_details.push(MeetingTimes { method: meeting_method.clone(), date: Some(date_range), time: None, by_appointment: false, online: false, days: days_of_week });
                continue;
            }
            
            let days_of_week_str = parts.next().unwrap().to_lowercase();

            if days_of_week_str == "" || days_of_week_str == "appt" || days_of_week_str == "onln" {
                meeting_details.push(MeetingTimes { method: meeting_method.clone(), date: Some(date_range), time: None, by_appointment: days_of_week_str == "appt", online: days_of_week_str == "onln", days: days_of_week });
                continue;
            }

            if days_of_week_str.contains("M") {
                days_of_week.insert(DaysOfWeek::Monday);
            }
            if days_of_week_str.contains("T") {
                days_of_week.insert(DaysOfWeek::Tuesday);
            }
            if days_of_week_str.contains("W") {
                days_of_week.insert(DaysOfWeek::Wednesday);
            }
            if days_of_week_str.contains("U") {
                days_of_week.insert(DaysOfWeek::Thursday);
            }
            if days_of_week_str.contains("F") {
                days_of_week.insert(DaysOfWeek::Friday);
            }
            if days_of_week_str.contains("S") {
                days_of_week.insert(DaysOfWeek::Saturday);
            }

            let time_range_parts = parts.collect_vec().join(" ");
            let time_range = if time_range_parts.len() != 0 && let mut time_range_parts = time_range_parts.split("-") {
                Some(Range::<Time> {
                    start: time_range_parts.next().unwrap().parse().unwrap(),
                    end: time_range_parts.next().unwrap().parse().unwrap(),
                })
            } else {
                None
            };

            meeting_details.push(MeetingTimes {
                method: meeting_method.clone(),
                date: Some(date_range),
                time: time_range,
                by_appointment: false,
                online: false,
                days: days_of_week
            });
        }

        // capacity format
        // Enrolled: 55/70
        // Waitlisted: 0
        let mut capacity = capacity.split("\\n");
        let enrolled_line = capacity.next().unwrap();
        let waitlisted_line = capacity.next().unwrap();

        let enrolled = get_regex_match(r"(?<=Enrolled: )(?:.*)(?=/)", enrolled_line, 0).parse().unwrap();
        let max_enrollment = get_regex_match(r"(?<=Enrolled: .*/)(?:.*)", enrolled_line, 0).parse().unwrap();
        let waitlisted = get_regex_match(r"(?<=Waitlisted: )(?:.*)", waitlisted_line, 0).parse().unwrap();

        // Simple line splits
        let instructors = instructors.split("\\n");
        let additional_information = additional_information.split("\\n");
        
        // ensure creation of course in BTree
        if !courses.contains_key(course_code) { courses.insert(course_code.to_string(), Course::default()); }
        let course = courses.get_mut(course_code).unwrap();

        // create Course Struct
        course.course_id = course_code.to_string();
        course.course_name = course_title.to_string();
        course.credit_hours = CreditHours {
            min: min(course.credit_hours.min, credit_hour_min),
            max: max(course.credit_hours.max, credit_hour_max),
        };

        course.section_types.insert(section_type.clone());
        course.sections.push(Section {
            department: department.to_string(),
            section: section_code.to_string(),
            class_number: course_number,
            section_type: section_type,
            meeting_details: meeting_details,
            instructors: instructors.map(|s| s.to_string()).collect_vec(),
            enrollment: Enrollment { enrolled: enrolled, capacity: max_enrollment, waitlisted: waitlisted },
            special_considerations: special_considerations.to_string(),
        });

        for line in additional_information {
            course.additional_information.push(line.to_string());
        }
    }

    pub fn as_json(self: &Self) -> String {
        json!(*self.courses.lock().unwrap()).to_string()
    }
}

// fn from rust book
fn read_lines<P>(filename: P) -> io::Result<io::Lines<io::BufReader<File>>>
where P: AsRef<Path>, {
    let file = File::open(filename)?;
    Ok(io::BufReader::new(file).lines())
}

fn get_regex_match<'a>(re: &str, str: &'a str, i: usize) -> &'a str {
    Regex::new(re).unwrap().captures(str).unwrap().unwrap_or_else(|| {dbg!(re, str); panic!("something went wrong");}).get(i).unwrap().as_str()
}

fn min(v1: f32, v2: f32) -> f32 {
    if v1 > v2 {v2} else {v1}
}
fn max(v1: f32, v2: f32) -> f32 {
    if v1 < v2 {v2} else {v1}
}