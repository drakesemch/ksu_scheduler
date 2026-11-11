use std::{fs::OpenOptions, io::Write};
use tauri::{AppHandle, Emitter};

use crate::state::{LOG_FILE, LOG_FILE_PATH};

pub fn log(info: &str) {
    println!("{}", info);
    LOG_FILE.get_or_init(|| {
        OpenOptions::new()
            .append(true)
            .open(LOG_FILE_PATH.get().unwrap())
            .unwrap()
    });

    let mut file = LOG_FILE.get().unwrap();

    writeln!(file, "{}", info).unwrap();
}

pub fn send_status_update(app: &AppHandle, text: &str) {
    let _ = app.emit("status_update", text);
}