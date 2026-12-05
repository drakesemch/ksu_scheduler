use std::{
  collections::BTreeMap,
  fmt::Display,
  fs,
  path::Path,
  sync::{Arc, RwLock},
  time::{SystemTime, UNIX_EPOCH},
};

use serde::{Deserialize, Serialize};
use serde_json::json;
use tauri::{AppHandle, Manager};
use tauri_plugin_dialog::{DialogExt, MessageDialogKind};

use crate::{
  state::SEMESTERS,
  structs::courses::{DaysOfWeek, Range, Time},
};

#[derive(Serialize, Deserialize, Debug)]
pub struct Project {
  pub id: Arc<String>,
  pub path: String,
  pub updated: RwLock<u128>,
  pub created: u128,
  pub data: RwLock<ProjectData>,
  pub saved: RwLock<bool>,
}

impl Project {
  pub fn new(app: &AppHandle) -> Self {
    let data_dir = app.path().app_data_dir().unwrap();

    let id = uuid::Uuid::new_v4().to_string();

    let project_path = Path::join(&data_dir, format!("./projects/{}.json", id));

    Project {
      id: Arc::new(id),
      path: project_path.to_str().unwrap().to_owned(),
      created: SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap()
        .as_millis(),
      updated: RwLock::new(
        SystemTime::now()
          .duration_since(UNIX_EPOCH)
          .unwrap()
          .as_millis(),
      ),
      saved: RwLock::new(true),
      data: RwLock::new(ProjectData::default()),
    }
  }

  pub fn open(app: &AppHandle, id: &str) -> Self {
    let data_dir = app.path().app_data_dir().unwrap();

    let project_path = Path::join(&data_dir, format!("./projects/{id}.json"));

    let data = fs::read_to_string(&project_path);
    if let Err(ref error) = data {
      app
        .dialog()
        .message(format!("Unable to open project {id}:\n\n{error}"))
        .title("KSU Scheduler Error")
        .kind(MessageDialogKind::Error)
        .blocking_show();
      app.exit(1);
    }
    let data = data.unwrap();
    let data = serde_json::from_str(data.as_str());
    if let Err(ref error) = data {
      app
        .dialog()
        .message(format!("Project {id} does not match schema:\n\n{error}"))
        .title("KSU Scheduler Error")
        .kind(MessageDialogKind::Error)
        .blocking_show();
      app.exit(1);
    }
    let data = data.unwrap();

    let meta = fs::metadata(&project_path).unwrap();

    Project {
      id: Arc::new(id.to_string()),
      path: project_path.to_str().unwrap().to_owned(),
      created: (meta.created().unwrap())
        .duration_since(UNIX_EPOCH)
        .unwrap()
        .as_millis(),
      updated: RwLock::new(
        (meta.modified().unwrap())
          .duration_since(UNIX_EPOCH)
          .unwrap()
          .as_millis(),
      ),
      saved: RwLock::new(true),
      data: RwLock::new(data),
    }
  }

  pub fn save_to_file(&self) {
    fs::write(&self.path, json!(self.data).to_string()).unwrap();
  }

  pub fn write_order_to_file(&self, app: &AppHandle) {
    let content = {
      let saved_content = Project::open(app, &self.id.clone());
      let mut saved_data = saved_content.data.write().unwrap();
      saved_data.order = self.data.read().unwrap().order;
      json!(*saved_data).to_string()
    };
    fs::write(&self.path, content).unwrap();
  }

  pub fn remove_file(&self) {
    fs::remove_file(&self.path).unwrap();
  }
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct ProjectData {
  pub order: u16,
  pub name: String,
  pub semester_id: String,
  pub state: EnrollmentState,
  pub salina_courses: SalinaCourseState,
  pub courses: Vec<CourseData>,
  pub generator: GeneratorOptions,
}

impl ProjectData {
  pub fn default() -> Self {
    ProjectData {
      order: 0,
      name: "".to_string(),
      semester_id: SEMESTERS
        .get()
        .unwrap()
        .lock()
        .unwrap()
        .get(0)
        .unwrap()
        .id
        .clone(),
      state: EnrollmentState::Future,
      salina_courses: SalinaCourseState::Include,
      courses: Vec::new(),
      generator: GeneratorOptions::default(),
    }
  }
}

#[derive(Serialize, Deserialize, Debug, PartialEq, Clone)]
pub enum EnrollmentState {
  Completed,
  InProgress,
  Enrolled,
  Planned,
  Future,
}

#[derive(Serialize, Deserialize, Debug, PartialEq, Clone)]
pub enum SalinaCourseState {
  Include,
  Exclude,
  Exclusive,
}

impl Display for SalinaCourseState {
  fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
    return match self {
      Self::Include => write!(f, "Include"),
      Self::Exclude => write!(f, "Exclude"),
      Self::Exclusive => write!(f, "Exclusive"),
    };
  }
}

#[derive(Serialize, Deserialize, Debug, PartialEq, Clone)]
pub struct CourseData {
  pub course_id: String,
  pub credit_hours: u8,
  pub sections: Vec<String>,
  pub notes: String,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct GeneratorOptions {
  pub pinned: BTreeMap<String, Vec<String>>,
  pub pinned_saved: bool,
  pub online: AllowablePreference,
  pub days_of_week: BTreeMap<DaysOfWeek, (AllowablePreference, TimingPreference)>,
  pub breaks: Vec<(DaysOfWeek, Range<Time>, Time, AllowablePreference)>,
  pub week_balance: TimingPreference,
  pub min_space: u16,
}

impl GeneratorOptions {
  pub fn default() -> Self {
    let mut days_of_week = BTreeMap::new();
    let mut breaks = Vec::new();
    for day in DaysOfWeek::VALUES.into_iter() {
      days_of_week.insert(
        day,
        (AllowablePreference::Allow, TimingPreference::Balanced),
      );
      breaks.push((
        day,
        Range {
          start: Time { hour: 0, minute: 0 },
          end: Time { hour: 7, minute: 0 },
        },
        Time { hour: 7, minute: 0 },
        AllowablePreference::Avoid,
      ));
      breaks.push((
        day,
        Range {
          start: Time {
            hour: 10,
            minute: 30,
          },
          end: Time {
            hour: 13,
            minute: 30,
          },
        },
        Time {
          hour: 0,
          minute: 30,
        },
        AllowablePreference::Avoid,
      ));
      breaks.push((
        day,
        Range {
          start: Time {
            hour: 16,
            minute: 30,
          },
          end: Time {
            hour: 19,
            minute: 0,
          },
        },
        Time {
          hour: 0,
          minute: 45,
        },
        AllowablePreference::Avoid,
      ));
      breaks.push((
        day,
        Range {
          start: Time {
            hour: 21,
            minute: 0,
          },
          end: Time {
            hour: 23,
            minute: 59,
          },
        },
        Time {
          hour: 2,
          minute: 59,
        },
        AllowablePreference::Avoid,
      ));
    }
    GeneratorOptions {
      pinned: BTreeMap::new(),
      pinned_saved: true,
      online: AllowablePreference::Avoid,
      days_of_week: days_of_week,
      breaks: breaks,
      week_balance: TimingPreference::Balanced,
      min_space: 5,
    }
  }
}

#[derive(Serialize, Deserialize, Debug, PartialEq, Clone)]
pub enum AllowablePreference {
  Exclude,
  Avoid,
  Allow,
}

#[derive(Serialize, Deserialize, Debug, PartialEq, Clone)]
pub enum TimingPreference {
  Balanced,
  Heavy,
}
