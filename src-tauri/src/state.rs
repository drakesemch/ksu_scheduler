use chromiumoxide::Browser;
use std::{
  cell::RefCell,
  collections::BTreeMap,
  fs::File,
  sync::{Arc, LazyLock, Mutex, OnceLock, RwLock},
};
use tokio::sync::RwLock as AsyncRwLock;

use crate::structs::{
  courses::CourseCatalog, projects::Project, queue::Queue, semesters::SemesterState,
};

pub const STATUS: RefCell<&str> = RefCell::new("Initializing..");

pub const KSU_URL: &'static str = "https://app.powerbi.com/view?r=eyJrIjoiMWQyZDlkMTItNzgzMC00YzdkLWI3OGQtZTg1NGI5NmJmYzU3IiwidCI6ImQ5YTJmYTcxLWQ2N2QtNGNiNi1iNTQxLTA2Y2NhYTgwMTNmYiIsImMiOjN9";
pub static LOG_FILE_PATH: OnceLock<String> = OnceLock::new();
pub static LOG_FILE: OnceLock<File> = OnceLock::new();
pub static SEMESTERS: OnceLock<Mutex<Vec<SemesterState>>> = OnceLock::new();
pub static PROJECT_STATES: LazyLock<Mutex<BTreeMap<Arc<String>, Project>>> =
  LazyLock::new(|| Mutex::new(BTreeMap::new()));
pub static BROWSER: OnceLock<AsyncRwLock<Browser>> = OnceLock::new();
pub static DOWNLOAD_QUEUE: LazyLock<Mutex<Queue<String>>> =
  LazyLock::new(|| Mutex::new(Queue::new()));
pub static COURSE_CATALOG: LazyLock<RwLock<BTreeMap<String, CourseCatalog>>> =
  LazyLock::new(|| RwLock::new(BTreeMap::new()));

pub const PAGE_WAIT_MS: u64 = 5000;
pub const KEY_PRESS: u64 = 10;
pub const FPS: u64 = 1000 / 120;
pub const RETRIES: u8 = 5;
