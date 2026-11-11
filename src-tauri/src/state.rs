use std::{cell::RefCell, fs::File, sync::{Mutex, OnceLock}};
use chromiumoxide::Browser;
use tokio::sync::RwLock;

use crate::structs::{queue::Queue, state::SemesterState};

pub const STATUS: RefCell<&str> = RefCell::new("Initializing..");

pub static LOG_FILE_PATH: OnceLock::<String> = OnceLock::new();
pub static LOG_FILE: OnceLock::<File> = OnceLock::new();
pub static SEMESTERS: OnceLock::<Mutex::<Vec<SemesterState>>> = OnceLock::new();
pub static BROWSER: OnceLock::<RwLock::<Browser>> = OnceLock::new();
pub static DOWNLOAD_QUEUE: OnceLock<Mutex::<Queue<String>>> = OnceLock::new();

pub const PAGE_WAIT_MS: u64 = 5000;
pub const KEY_PRESS: u64 = 10;
pub const FPS: u64 = 1000 / 60;
pub const RETRIES: u8 = 5;