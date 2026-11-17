pub mod state;
pub mod structs;
pub mod utils;
use crate::state::{BROWSER, COURSE_CATALOG, DOWNLOAD_QUEUE, FPS, SEMESTERS};
use crate::structs::courses::CourseCatalog;
use crate::structs::queue::Queue;
use crate::structs::state::{DownloadState, SemesterState};
use crate::utils::browser_actions::{fetch_semesters, open_page, cached_semesters, select_semester, pull_data};
use crate::{
    state::LOG_FILE_PATH,
    utils::{browser_actions, files::get_created_file_path, log::log, log::send_status_update},
};
use std::collections::BTreeMap;
use std::sync::Arc;
use std::{fs, path::Path, fs::File, os::windows::fs::symlink_file, time::Duration, sync::{Mutex, RwLock}};

use tauri::{
    AppHandle, Manager, WebviewWindow, WindowEvent, utils::config::WindowEffectsConfig,
    WebviewUrl,
    window::Effect,
    Emitter,
    WebviewWindowBuilder
};
use tokio::task::JoinSet;
use tokio::select;
use tokio::time::sleep;
use crate::structs::courses::Course;

#[allow(unused_imports)]
use window_vibrancy::{apply_mica, apply_vibrancy};

#[tauri::command]
fn open_downloads(app: AppHandle) -> Result<(), String> {
    let window = app
        .get_webview_window("downloads")
        .ok_or_else(|| "The downloads window is not configured".to_string())?;

    window.emit("semesters", SEMESTERS.get()).unwrap();
    window.center().map_err(|error| error.to_string())?;
    window.show().map_err(|error| error.to_string())?;
    window.set_focus().map_err(|error| error.to_string())?;
    Ok(())
}

#[tauri::command]
async fn open_project(app: AppHandle, id: String) -> Result<(), String> {
    // let data_dir = app.path().app_data_dir().unwrap();

    let label = format!("project-{id}");

    let window = if let Some(window) = app.get_webview_window(&label) {
        window
    } else {
        let app_handle = app.clone();
        let label_for_build = label.clone();

        let window = tauri::async_runtime::spawn_blocking(move || {
            let window = WebviewWindowBuilder::new(
                &app_handle,
                &label_for_build,
                WebviewUrl::App("/view".into()),
            )
                .title("New Project")
                .min_inner_size(500.0, 400.0)
                .inner_size(800.0, 500.0)
                .decorations(false)
                .transparent(true)
                .visible(false)
                .center()
                .build()
                .unwrap();
            apply_window_effect(&window).unwrap();
            register_window_lifecycle(&window);
            return window;
        })
        .await
        .unwrap();

        window
    };

    sleep(Duration::from_millis(2 * FPS)).await;

    window.center().unwrap();
    window.show().unwrap();
    window.set_focus().unwrap();
    
    Ok(())
}

#[tauri::command]
async fn search_courses(_app: AppHandle, semester_id: String, search: String) -> Result<(String, Arc<Vec<Arc<RwLock<Course>>>>), String> {
    let catalog = COURSE_CATALOG.get().unwrap().lock().unwrap();
    let Some(catalog) = catalog.get(&semester_id) else {
        return Ok((search, Arc::new(Vec::new())));
    };
    Ok((search.clone(), catalog.search(search.as_str())))
}

#[tauri::command]
async fn start_download(app: AppHandle, name: String) -> Result<(), String> {
    let data_dir = app.path().app_data_dir().unwrap();

    let semester_path = Path::join(&data_dir, "./downloads/semesters.csv");
    let semester_path = semester_path.to_str().unwrap();

    let semester_file_name = name.to_lowercase().replace(" ","_");
    let semester_file_name = Path::join(&data_dir, format!("./downloads/{}.csv", semester_file_name));
    
    
    for semester in SEMESTERS.get().unwrap().lock().unwrap().iter_mut() {
        if semester.name == name {
            semester.download_state = structs::state::DownloadState::Queued;
        }
    }
    app.emit("semesters", SEMESTERS.get()).unwrap();

    if DOWNLOAD_QUEUE.get().unwrap().lock().unwrap().includes(name.clone()) { return Ok(()); }
    DOWNLOAD_QUEUE.get().unwrap().lock().unwrap().enqueue(name.clone());

    sleep(Duration::from_millis(1000)).await;

    loop {
        if let Ok(peeked) = DOWNLOAD_QUEUE.get().unwrap().lock().unwrap().peek() && name.eq(peeked) {
            break;
        }
        sleep(Duration::from_millis(5000)).await;
    }

    let page = open_page().await.unwrap().unwrap();

    let mut semesters = cached_semesters(semester_path).await.unwrap();

    for semester in SEMESTERS.get().unwrap().lock().unwrap().iter_mut() {
        if semester.name == name {
            semester.download_state = structs::state::DownloadState::Downloading;
        }
    }
    app.emit("semesters", SEMESTERS.get()).unwrap();

    if semesters.len() == 0 {
        semesters = fetch_semesters(&page, Some(semester_path), true).await.unwrap();
    }

    select_semester(&page, &semesters, &name).await.unwrap();

    select! {
        _ = pull_data(&app, &page, name.clone(), Some(semester_file_name.to_str().unwrap()), true) => {}
        _ = (async || {
            loop {
                sleep(Duration::from_millis(5000)).await;
                if let Ok(peeked) = DOWNLOAD_QUEUE.get().unwrap().lock().unwrap().peek() && name.eq(peeked) {
                    continue;
                }
                DOWNLOAD_QUEUE.get().unwrap().clear_poison();
                break;
            }
        })() => {}
    };
    
    for semester in SEMESTERS.get().unwrap().lock().unwrap().iter_mut() {
        if semester.name == name {
            semester.download_state = structs::state::DownloadState::Downloaded;
        }
    }
    DOWNLOAD_QUEUE.get().unwrap().lock().unwrap().dequeue().unwrap();
    app.emit("semesters", SEMESTERS.get()).unwrap();
    page.close().await.unwrap();

    Ok(())
}

#[tauri::command]
async fn remove_download(app: AppHandle, name: String) -> Result<(), String> {
    let data_dir = app.path().app_data_dir().unwrap();

    if DOWNLOAD_QUEUE.get().unwrap().lock().unwrap().includes(name.clone()) {
        DOWNLOAD_QUEUE.get().unwrap().lock().unwrap().remove(name.clone());
        sleep(Duration::from_millis(5000)).await;
    }

    let semesters = SEMESTERS.get().unwrap();
    for semester in semesters.lock().unwrap().iter_mut() {
        if semester.name == name {
            semester.download_state = structs::state::DownloadState::None;
            semester.rows = 0;
        }
    }

    app.emit("semesters", SEMESTERS.get()).unwrap();

    if let Err(err) = fs::remove_file(Path::join(&data_dir, format!("./downloads/{}.csv", name.to_lowercase().replace(" ","_")))) {
        log(format!("Error removing {}: {}", name, err).as_str());
    } else {
        log(format!("Successfully removed {}", name).as_str());
    }

    Ok(())
}

#[tauri::command]
async fn window_refocus(app: AppHandle) -> Result<(), String> {
    app.emit("semesters", SEMESTERS.get().unwrap()).unwrap();
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_os::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![window_refocus, open_downloads, start_download, remove_download, open_project, search_courses])
        .setup(|app| {
            for window in app.webview_windows().values() {
                apply_window_effect(window)?;
                register_window_lifecycle(window);
            }

            let app_handle = app.handle().clone();

            tauri::async_runtime::spawn(async {
                if let Err(error) = background_tasks(app_handle).await {
                    eprintln!("Background tasks failed: {error}");
                }
            });

            let app_handle = app.handle().clone();
            tauri::async_runtime::spawn(async move {
                let _ = tokio::signal::ctrl_c().await;
                app_handle.exit(0);
            });

            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|_app, event| match event {
            tauri::RunEvent::ExitRequested { .. } | tauri::RunEvent::Exit => {
                println!("clean up");
                if let tauri::RunEvent::Exit = event {
                    tauri::async_runtime::block_on(async {
                        if let Some(lock) = BROWSER.get() {
                            let cleanup = async {
                                let mut browser = lock.write().await;
                                let _ = browser.close().await;
                                let _ = browser.wait().await;
                            };
                            let _ = tokio::time::timeout(
                                std::time::Duration::from_secs(5),
                                cleanup,
                            )
                            .await;
                            println!("final");
                        }
                    });
                }
            }
            _ => {}
        });
}

fn register_window_lifecycle(window: &WebviewWindow) {
    let window_handle = window.clone();

    window.on_window_event(move |event| {
        if let WindowEvent::CloseRequested { api, .. } = event {
            let app = window_handle.app_handle();
            let has_visible_sibling = app.webview_windows().values().any(|other| {
                other.label() != window_handle.label()
                    && other.is_visible().unwrap_or(false)
            });

            if has_visible_sibling {
                if window_handle.label() == "downloads" {
                    api.prevent_close();
                    let _ = window_handle.hide();
                }
            } else {
                tauri::async_runtime::block_on(async {
                    if let Some(lock) = BROWSER.get() {
                        let cleanup = async {
                            let mut browser = lock.write().await;
                            let _ = browser.close().await;
                            let _ = browser.wait().await;
                        };
                        let _ = tokio::time::timeout(
                            std::time::Duration::from_secs(5),
                            cleanup,
                        )
                        .await;
                        println!("final");
                    }
                });
                api.prevent_close();
                app.exit(0);
            }
        }
    });
}

fn apply_window_effect(window: &WebviewWindow) -> tauri::Result<()> {
    #[cfg(target_os = "macos")]
    let effects = vec![Effect::HudWindow];

    #[cfg(target_os = "windows")]
    let effects = vec![Effect::Mica];

    #[cfg(target_os = "linux")]
    let effects = vec![Effect::Blur];

    #[cfg(not(any(target_os = "macos", target_os = "windows", target_os = "linux")))]
    let effects = Vec::new();

    if effects.is_empty() {
        return Ok(());
    }

    window.set_effects(WindowEffectsConfig {
        effects,
        interactive: true,
        state: None,
        radius: Some(24.0),
        color: None,
    })
}

async fn background_tasks(app: AppHandle) -> Result<(), Box<dyn std::error::Error>> {
    app.webview_windows()
        .get("loading")
        .unwrap()
        .show()
        .unwrap();
    send_status_update(&app, "Configuring dependencies...");

    let data_dir = app.path().app_data_dir().unwrap();

    sleep(Duration::from_millis(2 * 60 * FPS)).await;
    
    send_status_update(&app, "Starting subprocesses...");

    sleep(Duration::from_millis(2 * 60 * FPS)).await;

    let log_file_path = Path::join(
        &data_dir,
        format!(
            "logs/{}.log",
            chrono::offset::Utc::now()
                .to_string()
                .replace(" ", "--")
                .replace(":", "-")
                .split(".")
                .next()
                .unwrap()
        ),
    );
    let latest_log_file_path = Path::join(&data_dir, "logs/latest.log");

    let log_file_path = log_file_path.to_str().unwrap();
    let latest_log_file_path = latest_log_file_path.to_str().unwrap();

    get_created_file_path(log_file_path);
    get_created_file_path(latest_log_file_path);

    symlink_file(log_file_path, latest_log_file_path).unwrap_or_default();
    File::create(log_file_path).unwrap();
    LOG_FILE_PATH.set(log_file_path.to_string()).unwrap();

    log("Initialized Log File");

    let app_handle = app.clone();

    send_status_update(&app, "Indexing K-State's Course Catalog...");
    if let Err(err) = browser_actions::init(&app_handle, &data_dir).await {
        println!("{:?}", err);
    }

    let semesters: Vec<SemesterState> = SEMESTERS.get().unwrap().lock().unwrap().to_vec();

    send_status_update(&app, "Prepping Catalogs...");

    COURSE_CATALOG.set(Mutex::new(BTreeMap::new())).unwrap();

    let mut set = JoinSet::new();

    for sem in semesters {
        set.spawn(async move {
            if sem.download_state == DownloadState::Downloaded {
                let catalog = CourseCatalog::from_file(sem.path.as_str());
                let course_catalog = COURSE_CATALOG.get().unwrap();
                let mut course_catalog = course_catalog.lock().unwrap();
                course_catalog.insert(sem.id, catalog);
            }
        });
    }

    while let Some(_) = set.join_next().await {};

    send_status_update(&app, "Opening Dashboard...");

    DOWNLOAD_QUEUE.set(Mutex::new(Queue::new())).unwrap();

    sleep(Duration::from_millis(1 * 60 * FPS)).await;


    let windows = app.webview_windows();
    let dashboard_window = windows.get("dashboard").unwrap();
    dashboard_window.show().unwrap();
    dashboard_window.set_focus().unwrap();
    windows.get("loading").unwrap().close().unwrap();

    Ok(())
}
