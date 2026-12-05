use std::{
  collections::{BTreeMap, BTreeSet},
  fmt::Display,
  ops::{Add, Sub},
  str::FromStr,
  sync::{Arc, LazyLock, Mutex, RwLock},
};

use fancy_regex::Regex;
use itertools::Itertools;
use rust_fuzzy_search::fuzzy_compare;
use serde::{Deserialize, Serialize};
use serde_json::json;

use crate::structs::{
  projects::{AllowablePreference, GeneratorOptions, SalinaCourseState, TimingPreference},
  queued_dict::QueuedDictionary,
};

#[derive(Clone, Debug, Serialize, Deserialize, Copy)]
pub struct Range<T: PartialOrd> {
  pub start: T,
  pub end: T,
}

impl<T: PartialOrd> Range<T> {
  pub fn overlaps_with(&self, other: &Self) -> bool {
    if self.start < other.end && other.start < self.end {
      return true;
    }
    return false;
  }
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
pub struct Date {
  pub month: u8,
  pub day: u8,
  pub year: u16,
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

impl PartialOrd for Date {
  fn partial_cmp(&self, other: &Self) -> Option<std::cmp::Ordering> {
    if self.year != other.year {
      return self.year.partial_cmp(&other.year);
    }
    if self.month != other.month {
      return self.month.partial_cmp(&other.month);
    }
    if self.day != other.day {
      return self.day.partial_cmp(&other.day);
    }
    return Some(std::cmp::Ordering::Equal);
  }

  fn lt(&self, other: &Self) -> bool {
    self
      .partial_cmp(other)
      .is_some_and(std::cmp::Ordering::is_lt)
  }

  fn le(&self, other: &Self) -> bool {
    self
      .partial_cmp(other)
      .is_some_and(std::cmp::Ordering::is_le)
  }

  fn gt(&self, other: &Self) -> bool {
    self
      .partial_cmp(other)
      .is_some_and(std::cmp::Ordering::is_gt)
  }

  fn ge(&self, other: &Self) -> bool {
    self
      .partial_cmp(other)
      .is_some_and(std::cmp::Ordering::is_ge)
  }
}

static HOUR_REGEX: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"\d{1,2}(?=:)").unwrap());
static MINUTE_REGEX: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"(?<=:)\d{1,2}(?= )").unwrap());

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Copy, Eq)]
pub struct Time {
  pub hour: u8,
  pub minute: u8,
}

impl Time {
  pub fn from_minutes(minutes: u16) -> Self {
    Self {
      hour: ((minutes / 60) % 24) as u8,
      minute: (minutes % 60) as u8,
    }
  }
}

impl Ord for Time {
  fn cmp(&self, other: &Self) -> std::cmp::Ordering {
    self.partial_cmp(other).unwrap()
  }

  fn max(self, other: Self) -> Self
  where
    Self: Sized,
  {
    if other < self { self } else { other }
  }

  fn min(self, other: Self) -> Self
  where
    Self: Sized,
  {
    if other < self { other } else { self }
  }

  fn clamp(self, min: Self, max: Self) -> Self
  where
    Self: Sized,
  {
    assert!(min <= max);
    if self < min {
      min
    } else if self > max {
      max
    } else {
      self
    }
  }
}

impl Time {
  pub fn total_minutes(&self) -> u16 {
    (self.hour as u16) * 60 + self.minute as u16
  }
}

impl Add for Time {
  type Output = Self;

  fn add(self, rhs: Self) -> Self::Output {
    let total_minutes = Self::total_minutes(&self) + Self::total_minutes(&rhs);
    Self {
      hour: ((total_minutes / 60) % 24) as u8,
      minute: (total_minutes % 60) as u8,
    }
  }
}

impl Sub for Time {
  type Output = Self;

  fn sub(self, rhs: Self) -> Self::Output {
    let self_mins = Self::total_minutes(&self);
    let rhs_mins = Self::total_minutes(&rhs);
    let total_minutes;
    if self_mins >= rhs_mins {
      total_minutes = self_mins - rhs_mins;
    } else {
      total_minutes = rhs_mins - self_mins;
    }
    Self {
      hour: ((total_minutes / 60) % 24) as u8,
      minute: (total_minutes % 60) as u8,
    }
  }
}

impl FromStr for Time {
  type Err = String;

  fn from_str(s: &str) -> Result<Self, Self::Err> {
    let mut hour = get_regex_match(&0, &HOUR_REGEX, s, 0)
      .parse::<u8>()
      .unwrap();
    let minute = get_regex_match(&0, &MINUTE_REGEX, s, 0).parse().unwrap();
    let afternoon = s.to_lowercase().contains("pm");
    if hour == 12 {
      if !afternoon {
        hour = 0;
      }
    } else if afternoon {
      hour += 12;
    }
    Ok(Self {
      hour: hour,
      minute: minute,
    })
  }
}

impl PartialOrd for Time {
  fn partial_cmp(&self, other: &Self) -> Option<std::cmp::Ordering> {
    if self.hour != other.hour {
      return self.hour.partial_cmp(&other.hour);
    }
    if self.minute != other.minute {
      return self.minute.partial_cmp(&other.minute);
    }
    return Some(std::cmp::Ordering::Equal);
  }

  fn lt(&self, other: &Self) -> bool {
    self
      .partial_cmp(other)
      .is_some_and(std::cmp::Ordering::is_lt)
  }

  fn le(&self, other: &Self) -> bool {
    self
      .partial_cmp(other)
      .is_some_and(std::cmp::Ordering::is_le)
  }

  fn gt(&self, other: &Self) -> bool {
    self
      .partial_cmp(other)
      .is_some_and(std::cmp::Ordering::is_gt)
  }

  fn ge(&self, other: &Self) -> bool {
    self
      .partial_cmp(other)
      .is_some_and(std::cmp::Ordering::is_ge)
  }
}

#[derive(Clone, Ord, PartialOrd, Eq, PartialEq, Debug, Serialize, Deserialize, Copy)]
pub enum DaysOfWeek {
  Monday,
  Tuesday,
  Wednesday,
  Thursday,
  Friday,
  Saturday,
  Sunday,
}

// https://stackoverflow.com/questions/21371534/in-rust-is-there-a-way-to-iterate-through-the-values-of-an-enum
impl DaysOfWeek {
  pub const VALUES: [Self; 7] = [
    Self::Monday,
    Self::Tuesday,
    Self::Wednesday,
    Self::Thursday,
    Self::Friday,
    Self::Saturday,
    Self::Sunday,
  ];
}

#[derive(Clone, Ord, PartialOrd, Eq, PartialEq, Copy, Debug, Serialize)]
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

impl Display for SectionType {
  fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> Result<(), std::fmt::Error> {
    write!(f, "{:?}", self).unwrap();
    Ok(())
  }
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

#[derive(Clone, Ord, PartialOrd, Eq, PartialEq, Debug, Serialize)]
pub enum MeetingMethod {
  InPerson,
  Online,
  GuidedStudy,
  Hybrid,
  NotAvailable,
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

#[derive(Clone, Debug, Serialize)]
pub struct CreditHours {
  min: f32,
  max: f32,
}

#[derive(Clone, Debug, Serialize)]
pub struct Course {
  course_id: String,
  course_name: String,
  credit_hours: CreditHours,
  section_types: BTreeSet<SectionType>,
  sections: Vec<Section>,
  additional_information: BTreeSet<String>,
}

impl Course {
  fn default() -> Course {
    Course {
      course_id: "".to_string(),
      course_name: "".to_string(),
      credit_hours: CreditHours {
        min: 999.9,
        max: 0.0,
      },
      section_types: BTreeSet::new(),
      sections: Vec::new(),
      additional_information: BTreeSet::new(),
    }
  }
}

#[derive(Clone, Debug, Serialize)]
pub struct Section {
  department: String,
  section_id: String,
  class_number: u16,
  section_type: SectionType,
  meeting_details: Vec<MeetingTimes>,
  instructors: Vec<String>,
  enrollment: Enrollment,
  additional_information: BTreeSet<String>,
  special_considerations: String,
}

#[derive(Clone, Debug, Serialize)]
pub struct MeetingTimes {
  method: MeetingMethod,
  date: Option<Range<Date>>,
  time: Option<Range<Time>>,
  by_appointment: bool,
  online: bool,
  days: BTreeSet<DaysOfWeek>,
}

impl MeetingTimes {
  pub fn overlaps_with(&self, other: &Self) -> bool {
    if self.days.iter().all(|v| !other.days.contains(v)) {
      return false;
    }
    if self.time.is_none()
      || other.time.is_none()
      || !self
        .time
        .as_ref()
        .unwrap()
        .overlaps_with(&other.time.as_ref().unwrap())
    {
      return false;
    }
    if self.date.is_none()
      || other.date.is_none()
      || !self
        .date
        .as_ref()
        .unwrap()
        .overlaps_with(&other.date.as_ref().unwrap())
    {
      return false;
    }
    return true;
  }

  pub fn overlaps_with_spacing(&self, other: &Self, min_spacing: Time) -> bool {
    if self.days.iter().all(|v| !other.days.contains(v)) {
      return false;
    }
    if self.time.is_none() || other.time.is_none() {
      return false;
    }
    let self_time_pad_start = Range {
      start: self.time.as_ref().unwrap().start + min_spacing,
      end: self.time.as_ref().unwrap().end,
    };
    let other_time_pad_start = Range {
      start: other.time.as_ref().unwrap().start + min_spacing,
      end: other.time.as_ref().unwrap().end,
    };
    let self_time_pad_end = Range {
      start: self.time.as_ref().unwrap().start,
      end: self.time.as_ref().unwrap().end + min_spacing,
    };
    let other_time_pad_end = Range {
      start: other.time.as_ref().unwrap().start,
      end: other.time.as_ref().unwrap().end + min_spacing,
    };
    // dbg!(
    //   self.time,
    //   other.time,
    //   self_time_pad_start,
    //   other_time_pad_start,
    //   self_time_pad_end,
    //   other_time_pad_end,
    //   min_spacing
    // );
    if !self_time_pad_start.overlaps_with(&other_time_pad_start)
      && !self_time_pad_end.overlaps_with(&other_time_pad_end)
    {
      return false;
    }

    if self.date.is_none()
      || other.date.is_none()
      || !self
        .date
        .as_ref()
        .unwrap()
        .overlaps_with(other.date.as_ref().unwrap())
    {
      return false;
    }
    return true;
  }
}

#[derive(Clone, Debug, Serialize)]
pub struct Enrollment {
  enrolled: u16,
  capacity: u16,
  waitlisted: u16,
}

static COURSE_NUMBER_REGEX: LazyLock<Regex> =
  LazyLock::new(|| Regex::new(r"(?<=Class Nbr: )(?:.*)(?= \|)").unwrap());
static COURSE_NUMBER_NO_PIPE_REGEX: LazyLock<Regex> =
  LazyLock::new(|| Regex::new(r"(?<=Class Nbr: )(?:.*)").unwrap());
static CREDIT_HOURS_STR_REGEX: LazyLock<Regex> =
  LazyLock::new(|| Regex::new(r"(?<=\| Credit Hours: )(?:.*)").unwrap());
static CREDIT_HOURS_MIN_REGEX: LazyLock<Regex> =
  LazyLock::new(|| Regex::new(r"(?:\d|\.){1,3}(?=-(?:\d|\.){1,3})").unwrap());
static CREDIT_HOURS_MAX_REGEX: LazyLock<Regex> =
  LazyLock::new(|| Regex::new(r"(?<=(?:\d|\.){1,3}-)(?:\d|\.){1,3}").unwrap());
static MEETING_TYPE_REGEX: LazyLock<Regex> =
  LazyLock::new(|| Regex::new(r"(?:.*)(?= \|)").unwrap());
static SECTION_TYPE_REGEX: LazyLock<Regex> =
  LazyLock::new(|| Regex::new(r"(?<=\| )(?:.*)").unwrap());
static ENROLLED_REGEX: LazyLock<Regex> =
  LazyLock::new(|| Regex::new(r"(?<=Enrolled: )(?:.*)(?=/)").unwrap());
static CAPACITY_REGEX: LazyLock<Regex> =
  LazyLock::new(|| Regex::new(r"(?<=Enrolled: .*/)(?:.*)").unwrap());
static WAITLISTED_REGEX: LazyLock<Regex> =
  LazyLock::new(|| Regex::new(r"(?<=Waitlisted: )(?:.*)").unwrap());

static MAX_SEARCH_CACHE: usize = 80;
static MAX_RESULTS: usize = 80;

#[derive(Debug)]
pub struct CourseCatalog {
  pub courses: RwLock<BTreeMap<String, Arc<RwLock<Course>>>>,
  searches: RwLock<QueuedDictionary<String, Arc<Vec<Arc<RwLock<Course>>>>>>,
}

impl CourseCatalog {
  pub fn new() -> Self {
    Self {
      courses: RwLock::new(BTreeMap::new()),
      searches: RwLock::new(QueuedDictionary::new()),
    }
  }

  pub fn from_file(file: &str) -> Self {
    let course_catalog = Self {
      courses: RwLock::new(BTreeMap::new()),
      searches: RwLock::new(QueuedDictionary::new()),
    };

    if let Ok(contents) = std::fs::read_to_string(file) {
      for line in contents.lines().skip(1) {
        course_catalog.add_line(line)
      }
    }

    course_catalog
  }

  pub fn add_line(&self, line_item: &str) {
    let line_num = self.courses.read().unwrap().len().clone();
    // Parse the line
    let mut parts = line_item.split(",");

    // Get all columns of data
    let department = parts.next().unwrap();
    let course_code: Arc<str> = Arc::from(parts.next().unwrap());
    let section_code = parts.next().unwrap();
    let course_details = parts.next().unwrap();
    let meeting_information = parts.next().unwrap();
    let instructors = parts.next().unwrap();
    let capacity = parts.next().unwrap();
    let special_considerations = parts.next().unwrap();
    let additional_information = parts.next().unwrap();
    let _ = parts.next().is_none_or(|_| {
      panic!("more columns than anticipated");
    });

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
      course_number = get_regex_match(
        &line_num,
        &COURSE_NUMBER_REGEX,
        course_nbr_and_credit_hours,
        0,
      )
      .parse()
      .unwrap();
      let credit_hours_str = get_regex_match(
        &line_num,
        &CREDIT_HOURS_STR_REGEX,
        course_nbr_and_credit_hours,
        0,
      );
      if credit_hours_str.contains("-") {
        credit_hour_min = get_regex_match(&line_num, &CREDIT_HOURS_MIN_REGEX, credit_hours_str, 0)
          .parse()
          .unwrap();
        credit_hour_max = get_regex_match(&line_num, &CREDIT_HOURS_MAX_REGEX, credit_hours_str, 0)
          .parse()
          .unwrap();
      } else {
        credit_hour_min = credit_hours_str.parse().unwrap();
        credit_hour_max = credit_hours_str.parse().unwrap();
      }
    } else {
      course_number = get_regex_match(
        &line_num,
        &COURSE_NUMBER_NO_PIPE_REGEX,
        course_nbr_and_credit_hours,
        0,
      )
      .parse()
      .unwrap();
      credit_hour_min = 0.0;
      credit_hour_max = 0.0;
    }

    let meeting_and_section_type = course_details.next().unwrap();
    let meeting_method: MeetingMethod =
      get_regex_match(&line_num, &MEETING_TYPE_REGEX, meeting_and_section_type, 0)
        .parse()
        .unwrap();
    let section_type: SectionType =
      get_regex_match(&line_num, &SECTION_TYPE_REGEX, meeting_and_section_type, 0)
        .parse()
        .unwrap();

    // meeting information
    let meeting_information = meeting_information.split("\\n");
    let mut meeting_details = Vec::<MeetingTimes>::new();

    // line format 1/19/27-5/7/27 W 8:00 AM-12:05 PM or 1/19/27-3/12/27 ONLN/APPT
    for line in meeting_information {
      let mut days_of_week = BTreeSet::new();

      if line == "" {
        meeting_details.push(MeetingTimes {
          method: meeting_method.clone(),
          date: None,
          time: None,
          by_appointment: false,
          online: false,
          days: days_of_week,
        });
        continue;
      }

      let mut parts = line.split(" ");
      let mut date_range_parts = parts.next().unwrap().split("-");
      let date_range = Range::<Date> {
        start: date_range_parts.next().unwrap().parse().unwrap(),
        end: date_range_parts.next().unwrap().parse().unwrap(),
      };

      if parts.clone().count() == 0 {
        meeting_details.push(MeetingTimes {
          method: meeting_method.clone(),
          date: Some(date_range),
          time: None,
          by_appointment: false,
          online: false,
          days: days_of_week,
        });
        continue;
      }

      let days_of_week_str = parts.next().unwrap().to_lowercase();

      if days_of_week_str == "" || days_of_week_str == "appt" || days_of_week_str == "onln" {
        meeting_details.push(MeetingTimes {
          method: meeting_method.clone(),
          date: Some(date_range),
          time: None,
          by_appointment: days_of_week_str == "appt",
          online: days_of_week_str == "onln",
          days: days_of_week,
        });
        continue;
      }

      if days_of_week_str.contains("m") {
        days_of_week.insert(DaysOfWeek::Monday);
      }
      if days_of_week_str.contains("t") {
        days_of_week.insert(DaysOfWeek::Tuesday);
      }
      if days_of_week_str.contains("w") {
        days_of_week.insert(DaysOfWeek::Wednesday);
      }
      if days_of_week_str.contains("u") {
        days_of_week.insert(DaysOfWeek::Thursday);
      }
      if days_of_week_str.contains("f") {
        days_of_week.insert(DaysOfWeek::Friday);
      }
      if days_of_week_str.contains("s") {
        days_of_week.insert(DaysOfWeek::Saturday);
      }

      if days_of_week.len() == 0 {
        continue;
      }

      let time_range_parts = parts.collect_vec().join(" ");
      let time_range = if time_range_parts.len() != 0
        && let mut time_range_parts = time_range_parts.split("-")
      {
        Some(Range::<Time> {
          start: time_range_parts
            .next()
            .unwrap()
            .parse()
            .unwrap_or_else(|_| panic!("Wrong format str {} on line {}", &line_item, &line_num)),
          end: time_range_parts
            .next()
            .unwrap()
            .parse()
            .unwrap_or_else(|_| panic!("Wrong format str {} on line {}", &line_item, &line_num)),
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
        days: days_of_week,
      });
    }

    // capacity format
    // Enrolled: 55/70
    // Waitlisted: 0
    let mut capacity = capacity.split("\\n");
    let enrolled_line = capacity.next().unwrap();
    let waitlisted_line = capacity.next().unwrap();

    let enrolled = get_regex_match(&line_num, &ENROLLED_REGEX, enrolled_line, 0)
      .parse()
      .unwrap();
    let max_enrollment = get_regex_match(&line_num, &CAPACITY_REGEX, enrolled_line, 0)
      .parse()
      .unwrap();
    let waitlisted = get_regex_match(&line_num, &WAITLISTED_REGEX, waitlisted_line, 0)
      .parse()
      .unwrap();

    // Simple line splits
    let instructors = instructors.split("\\n");
    let additional_information = additional_information.split("\\n");

    // ensure creation of course in BTree
    let course_item = {
      let mut courses = self.courses.write().unwrap();
      courses
        .entry(course_code.to_string())
        .or_insert_with(|| Arc::new(RwLock::new(Course::default())))
        .clone()
    };
    let mut course = course_item.write().unwrap();

    // create Course Struct
    course.course_id = course_code.to_string();
    course.course_name = course_title.to_string();

    course.credit_hours = CreditHours {
      min: f32::min(course.credit_hours.min, credit_hour_min),
      max: f32::max(course.credit_hours.max, credit_hour_max),
    };

    course.section_types.insert(section_type.clone());
    let mut section = Section {
      department: department.to_string(),
      section_id: section_code.to_string(),
      class_number: course_number,
      section_type: section_type,
      meeting_details: meeting_details,
      instructors: instructors.map(|s| s.to_string()).collect_vec(),
      enrollment: Enrollment {
        enrolled: enrolled,
        capacity: max_enrollment,
        waitlisted: waitlisted,
      },
      special_considerations: special_considerations.to_string(),
      additional_information: BTreeSet::new(),
    };

    for line in additional_information {
      let line_to_add = line.to_string();
      course.additional_information.insert(line_to_add.clone());
      section.additional_information.insert(line_to_add);
    }

    course.sections.push(section);
    self.courses.clear_poison();

    let mut courses = self.courses.write().unwrap();
    courses.insert(course_code.to_string(), course_item.clone());
  }

  pub fn search(
    &self,
    salina_courses: SalinaCourseState,
    s: &str,
  ) -> Arc<Vec<Arc<RwLock<Course>>>> {
    let s = &s.trim().to_lowercase();
    let key = format!("{}:{}", salina_courses.to_string(), s.to_string());
    if let Ok(searches) = self.searches.read()
      && let Some(results) = searches.get(&key)
    {
      return results.clone();
    }
    if s == "" {
      let courses = self.courses.read().unwrap();
      let mut results = Vec::with_capacity(MAX_RESULTS);
      'outer: for (_, course) in courses.iter() {
        if !(salina_courses == SalinaCourseState::Include
          || course.read().unwrap().sections.iter().any(|s| {
            s.department.to_lowercase().contains("salina")
              == (salina_courses == SalinaCourseState::Exclusive)
          }))
        {
          continue 'outer;
        }
        results.push(course.clone());
        if results.len() > MAX_RESULTS {
          break;
        }
      }
      let results = Arc::new(results);
      if let Ok(mut search_cache) = self.searches.write() {
        search_cache.enqueue(key, results.clone()).unwrap();
        while search_cache.count() > MAX_SEARCH_CACHE {
          search_cache.dequeue().unwrap();
        }
      }
      return results;
    }
    let mut results: Vec<(f32, Arc<RwLock<Course>>)> = Vec::with_capacity(MAX_RESULTS);
    let courses = self.courses.read().unwrap();
    let courses = courses.values().cloned();

    'outer: for course in courses {
      results.truncate(MAX_RESULTS - 1);
      if !(salina_courses == SalinaCourseState::Include
        || course.read().unwrap().sections.iter().any(|s| {
          s.department.to_lowercase().contains("salina")
            == (salina_courses == SalinaCourseState::Exclusive)
        }))
      {
        continue 'outer;
      }
      let course_read = course.read().unwrap();
      let score = self.search_score(&course_read, s);
      for idx in 0..results.len() {
        let score_cmp = results.get(idx).unwrap().0;
        if score_cmp <= score {
          results.insert(idx, (score, course.clone()));
          continue 'outer;
        }
      }
      if results.len() < results.capacity() {
        results.push((score, course.clone()));
      }
    }
    let results = Arc::new(results.iter().map(|v| v.1.clone()).collect_vec());
    if let Ok(mut search_cache) = self.searches.write() {
      search_cache.enqueue(key, results.clone()).unwrap();
      while search_cache.count() > MAX_SEARCH_CACHE {
        search_cache.dequeue().unwrap();
      }
    }
    return results.clone();
  }

  fn search_score(&self, c: &Course, s: &str) -> f32 {
    let s = s.replace("ksc", "k-state core ");
    let s = s.as_str();
    let mut additional_information_score: f32 = 0.0;

    for line in &c.additional_information {
      additional_information_score += fuzzy_compare(&line, &s.to_lowercase());
    }

    for section in &c.sections {
      additional_information_score +=
        fuzzy_compare(&section.class_number.to_string(), &s.to_lowercase()) * 0.4;
      additional_information_score += fuzzy_compare(&section.department, &s.to_lowercase());
      additional_information_score +=
        fuzzy_compare(&section.instructors.join(","), &s.to_lowercase());
    }

    let result = fuzzy_compare(&c.course_id.to_lowercase(), &s.to_lowercase()) * 0.7
      + fuzzy_compare(&c.course_name.to_lowercase(), &s.to_lowercase()) * 0.2
      + additional_information_score * 0.1;

    return result;
  }

  pub fn generate_possibilites(
    &self,
    salina_courses: SalinaCourseState,
    options: GeneratorOptions,
    courses: Vec<String>,
  ) -> Vec<Vec<(String, String)>> {
    let mut course_and_section_types: BTreeMap<String, Vec<(String, Vec<MeetingTimes>)>> =
      BTreeMap::new();

    let course_catalog = self.courses.read().unwrap();
    for course_id in courses {
      for section in &course_catalog
        .get(&course_id)
        .unwrap()
        .read()
        .unwrap()
        .sections
      {
        if !(salina_courses == SalinaCourseState::Include
          || section.department.to_lowercase().contains("salina")
            == (salina_courses == SalinaCourseState::Exclusive))
        {
          continue;
        }
        let key = format!("{}:{}", course_id.clone(), section.section_type);
        if !course_and_section_types.contains_key(&key) {
          course_and_section_types.insert(key.clone(), Vec::new());
        }
        course_and_section_types
          .get_mut(&key)
          .unwrap()
          .push((section.section_id.clone(), section.meeting_details.clone()));
      }
    }

    let course_and_section_types: Vec<(String, Vec<(String, Vec<MeetingTimes>)>)> =
      course_and_section_types
        .into_iter()
        .sorted_by(|a, b| b.1.len().cmp(&a.1.len()))
        .map(|v| (v.0.split(":").next().unwrap().to_string(), v.1))
        .collect_vec();

    let course_and_section_types = Arc::new(course_and_section_types);

    let possibilites: Arc<Mutex<Vec<(f64, Vec<(String, String)>)>>> =
      Arc::new(Mutex::new(Vec::new()));

    let processed_tree: Arc<Mutex<Vec<(String, Vec<MeetingTimes>)>>> =
      Arc::new(Mutex::new(Vec::new()));

    fn possibilites_from_course(
      course_and_section_types: &Arc<Vec<(String, Vec<(String, Vec<MeetingTimes>)>)>>,
      processed_tree: &Arc<Mutex<Vec<(String, Vec<MeetingTimes>)>>>,
      possibilites: &Arc<Mutex<Vec<(f64, Vec<(String, String)>)>>>,
      options: &GeneratorOptions,
      path: &mut Vec<(String, String)>,
      index: usize,
    ) {
      let current_course = course_and_section_types.get(index).unwrap();
      let sections = current_course.clone().1;
      // dbg!("a");
      for (section_id, meeting_times) in sections {
        if processed_tree.lock().unwrap().iter().any(|v| {
          v.1.iter().any(|v| {
            meeting_times
              .iter()
              .any(|sv| sv.overlaps_with_spacing(v, Time::from_minutes(options.min_space)))
          })
        }) {
          // dbg!("cont");
          continue;
        }
        // dbg!("succ");
        let mut path = path.clone();
        processed_tree.lock().unwrap().push((
          format!("{}:{}", current_course.0, section_id.clone()),
          meeting_times,
        ));
        path.push((current_course.clone().0, section_id.clone()));
        if index + 1 == course_and_section_types.len() {
          // dbg!("end && score");
          if let Ok(score) = calculate_score(&processed_tree, &options) {
            possibilites.lock().unwrap().push((score, path));
          }
        } else {
          possibilites_from_course(
            course_and_section_types,
            processed_tree,
            possibilites,
            &options,
            &mut path,
            index + 1,
          );
        }
        processed_tree.lock().unwrap().pop();
      }
    }

    fn calculate_score(
      processed_tree: &Arc<Mutex<Vec<(String, Vec<MeetingTimes>)>>>,
      options: &GeneratorOptions,
    ) -> Result<f64, String> {
      let mut score = 0.0;
      let processed_tree = processed_tree.lock().unwrap();

      for day in DaysOfWeek::VALUES {
        let day_preference = options.days_of_week.get(&day).unwrap();
        let mut breaks = options
          .breaks
          .clone()
          .into_iter()
          .filter(|v| v.0 == day)
          .collect_vec();

        let mut sections_on_day = 0;

        let mut starts = Vec::new();
        let mut ends = Vec::new();
        let mut break_durations: u16 = 0;

        for section in processed_tree.iter() {
          for meeting in &section.1 {
            if meeting.days.len() == 0 {
              match options.online {
                AllowablePreference::Exclude => {
                  return Err("Includes online course.".to_string());
                }
                AllowablePreference::Avoid => score -= 1_000_000_000_000.0,
                _ => (),
              }
              continue;
            }
            if !meeting.days.contains(&day) {
              continue;
            }

            sections_on_day += 1;

            match day_preference.0 {
              AllowablePreference::Exclude => {
                return Err("Includes excluded day of week.".to_string());
              }
              AllowablePreference::Avoid => score -= 10.0,
              _ => (),
            }

            if let Some(time) = meeting.time {
              starts.push(time.start);
              ends.push(time.end);
            }
          }
        }

        starts.sort();
        ends.sort();

        if starts.len() >= 1 {
          breaks.retain(|v| !(v.1.start + v.2 < starts[0]));
          breaks.retain(|v| !(ends[ends.len() - 1] + v.2 <= v.1.end));

          for i in 0..(starts.len() - 1) {
            let end = ends[i];
            let start = starts[i + 1];

            break_durations += (start - end).total_minutes();
            breaks.retain(|v| !(end - start >= v.2 && start >= v.1.start && end <= v.1.end));
          }
        }

        for a_break in breaks {
          match a_break.3 {
            AllowablePreference::Exclude => return Err("Doesn't incorperate a break".to_string()),
            AllowablePreference::Avoid => score -= 0.1,
            _ => (),
          }
        }

        {
          let mut day_balance_score;
          const MAX_VALUE: f64 = (14 * 60) as f64;
          if day_preference.1 == TimingPreference::Heavy {
            // i really have no idea why this is backwards
            day_balance_score = MAX_VALUE - break_durations as f64;
            if day_preference.0 == AllowablePreference::Avoid {
              day_balance_score *= 100.0;
            }
          } else {
            day_balance_score = break_durations as f64;
          }
          score += (day_balance_score / MAX_VALUE as f64) * 10.0;
        }

        {
          const MAX_VALUE: f64 = (60 * 7) as f64;
          let spread: f64 = sections_on_day as f64 / processed_tree.len() as f64;
          let week_balance_score;
          if day_preference.1 == TimingPreference::Heavy {
            week_balance_score = MAX_VALUE - spread as f64;
          } else {
            week_balance_score = spread as f64;
          }
          score += (week_balance_score / MAX_VALUE) * 2.0;
        }
      }

      return Ok(score);
    }

    if course_and_section_types.len() == 0 {
      return Vec::with_capacity(0);
    }

    possibilites_from_course(
      &course_and_section_types,
      &processed_tree,
      &possibilites,
      &options,
      &mut Vec::new(),
      0,
    );

    let mut possibilites = possibilites.lock().unwrap().to_owned();

    possibilites.sort_by(|a, b| b.0.total_cmp(&a.0));

    let possibilites = possibilites.iter().map(|v| v.1.clone()).collect_vec();

    return possibilites;
  }

  pub fn as_json(self: &Self) -> String {
    json!(*self.courses.read().unwrap()).to_string()
  }
}

fn get_regex_match<'a>(line_num: &usize, re: &Regex, str: &'a str, i: usize) -> &'a str {
  re.captures(str)
    .unwrap()
    .unwrap_or_else(|| {
      dbg!(line_num, re, str);
      panic!("something went wrong");
    })
    .get(i)
    .unwrap()
    .as_str()
}
