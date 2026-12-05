pub mod state;
pub mod structs;
pub mod utils;
use crate::state::{BROWSER, COURSE_CATALOG, DOWNLOAD_QUEUE, FPS, PROJECT_STATES, SEMESTERS};
use crate::structs::courses::CourseCatalog;
use crate::structs::projects::{GeneratorOptions, Project, ProjectData, SalinaCourseState};
use crate::structs::semesters::{DownloadState, SemesterState};
use crate::utils::browser_actions::{
  cached_semesters, fetch_semesters, open_page, pull_data, select_semester,
};
use crate::{
  state::LOG_FILE_PATH,
  utils::{browser_actions, files::get_created_file_path, log::log, log::send_status_update},
};
use std::fs::create_dir_all;
use std::sync::Arc;
use std::time::UNIX_EPOCH;
use std::{
  fs,
  fs::File,
  os::windows::fs::symlink_file,
  path::Path,
  sync::RwLock,
  time::{Duration, SystemTime},
};

use crate::structs::courses::Course;
use itertools::Itertools;
use tauri::{
  AppHandle, Emitter, Manager, WebviewUrl, WebviewWindow, WebviewWindowBuilder, WindowEvent,
  utils::config::WindowEffectsConfig, window::Effect,
};
use tauri_plugin_dialog::{DialogExt, MessageDialogKind};
use tokio::task::JoinSet;
use tokio::time::sleep;
use tokio::{join, select};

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
  let mut id: Arc<String> = Arc::new(id);
  let project_name;
  if id.as_str() == "NEW" {
    let new_project = Project::new(&app);
    new_project.save_to_file();
    id = new_project.id.clone();
    PROJECT_STATES
      .lock()
      .unwrap()
      .insert(id.clone(), new_project);
    project_name = "".to_string();
    app
      .emit(
        "projects",
        &*PROJECT_STATES.lock().unwrap().values().collect_vec(),
      )
      .unwrap();
  } else {
    project_name = PROJECT_STATES
      .lock()
      .unwrap()
      .iter()
      .find(|p| *p.0 == id)
      .unwrap()
      .1
      .data
      .read()
      .unwrap()
      .name
      .clone();
  }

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
        WebviewUrl::App(format!("/view/{id}").into()),
      )
      .title(format!(
        "{} — KSU Scheduler",
        if project_name != "" {
          project_name
        } else {
          format!(
            "{} Schedule",
            SEMESTERS
              .get()
              .unwrap()
              .lock()
              .unwrap()
              .iter()
              .find(|s| {
                s.id
                  == PROJECT_STATES
                    .lock()
                    .unwrap()
                    .iter()
                    .find(|p| *p.0 == id)
                    .unwrap()
                    .1
                    .data
                    .read()
                    .unwrap()
                    .semester_id
              })
              .unwrap()
              .name
              .clone()
          )
        }
      ))
      .min_inner_size(800.0, 600.0)
      .inner_size(1000.0, 700.0)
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

  window.center().unwrap();
  window.show().unwrap();
  window.set_focus().unwrap();

  for _ in 0..3 {
    sleep(Duration::from_millis(20 * FPS)).await;
    window.emit("semesters", SEMESTERS.get().unwrap()).unwrap();
    window
      .emit(
        "projects",
        &*PROJECT_STATES.lock().unwrap().values().collect_vec(),
      )
      .unwrap();
  }

  Ok(())
}

#[tauri::command]
async fn set_project_data(app: AppHandle, id: String, data: ProjectData) {
  if let Some(window) = app.get_webview_window(&format!("project-{id}")) {
    println!("set win title");
    window
      .set_title(
        &(format!(
          "{} — KSU Scheduler",
          if data.name != "" {
            data.clone().name
          } else {
            format!(
              "{} Schedule",
              SEMESTERS
                .get()
                .unwrap()
                .lock()
                .unwrap()
                .iter()
                .find(|s| s.id == data.clone().semester_id)
                .unwrap()
                .name
                .clone()
            )
          }
        )),
      )
      .unwrap();
  }
  {
    let projects = PROJECT_STATES.lock().unwrap();
    let project = projects.get(&id).unwrap();
    *project.saved.write().unwrap() = false;
    let mut project_data = project.data.write().unwrap();
    *project_data = data;
  }
  let projects = PROJECT_STATES.lock().unwrap();
  let projects = &*projects.values().collect_vec();
  app.emit("projects", projects).unwrap();
}

#[tauri::command]
async fn reorder_projects(app: AppHandle, id: String, order: u16) {
  {
    let projects = PROJECT_STATES.lock().unwrap();
    let project = projects.get(&id).unwrap();
    project.data.write().unwrap().order = order;
    project.write_order_to_file(&app);
  }
  let projects = PROJECT_STATES.lock().unwrap();
  let projects = &*projects.values().collect_vec();
  app.emit("projects", projects).unwrap();
}
#[tauri::command]
async fn save_project(app: AppHandle, id: String) {
  {
    let projects = PROJECT_STATES.lock().unwrap();
    let project = projects.get(&id).unwrap();
    *project.saved.write().unwrap() = true;
    *project.updated.write().unwrap() = SystemTime::now()
      .duration_since(UNIX_EPOCH)
      .unwrap()
      .as_millis();
    project.save_to_file();
  }
  let projects = PROJECT_STATES.lock().unwrap();
  let projects = &*projects.values().collect_vec();
  app.emit("projects", projects).unwrap();
}

#[tauri::command]
async fn delete_project(app: AppHandle, id: String) {
  if let Some(window) = app.get_webview_window(&format!("project-{id}")) {
    window.close().unwrap();
  }
  {
    let mut projects = PROJECT_STATES.lock().unwrap();
    projects.get(&id).unwrap().remove_file();
    projects.remove(&id);
  }

  app
    .emit(
      "projects",
      &*PROJECT_STATES.lock().unwrap().values().collect_vec(),
    )
    .unwrap();
}

#[tauri::command]
async fn search_courses(
  _app: AppHandle,
  salina_courses: SalinaCourseState,
  semester_id: String,
  search: String,
) -> Result<(String, Arc<Vec<Arc<RwLock<Course>>>>), String> {
  let catalog = COURSE_CATALOG.read().unwrap();
  let Some(catalog) = catalog.get(&semester_id) else {
    return Ok((search, Arc::new(Vec::new())));
  };
  Ok((
    search.clone(),
    catalog.search(salina_courses, search.as_str()),
  ))
}

#[tauri::command]
async fn course_details(
  _app: AppHandle,
  semester_id: String,
  course_id: String,
) -> Result<Option<Course>, String> {
  let catalog = COURSE_CATALOG.read().unwrap();
  let Some(catalog) = catalog.get(&semester_id) else {
    return Ok(None);
  };
  let courses = catalog.courses.read().unwrap();
  let Some(course) = courses.get(&course_id).clone() else {
    return Ok(None);
  };
  return Ok(Some(course.read().unwrap().clone()));
}

#[tauri::command]
async fn generate_options(
  _app: AppHandle,
  salina_courses: SalinaCourseState,
  options: GeneratorOptions,
  semester_id: String,
  course_ids: Vec<String>,
) -> Result<Vec<Vec<(String, String)>>, String> {
  let catalog = COURSE_CATALOG.read().unwrap();
  let Some(catalog) = catalog.get(&semester_id) else {
    return Ok(Vec::with_capacity(0));
  };
  return Ok(catalog.generate_possibilites(salina_courses, options, course_ids));
}

#[tauri::command]
async fn start_download(app: AppHandle, name: String) -> Result<(), String> {
  let data_dir = app.path().app_data_dir().unwrap();

  let semester_path = Path::join(&data_dir, "./downloads/semesters.csv");
  let semester_path = semester_path.to_str().unwrap();

  let semester_file_name = name.to_lowercase().replace(" ", "_");
  let semester_file_name = Path::join(&data_dir, format!("./downloads/{}.csv", semester_file_name));

  for semester in SEMESTERS.get().unwrap().lock().unwrap().iter_mut() {
    if semester.name == name {
      semester.download_state = structs::semesters::DownloadState::Queued;
    }
  }
  app.emit("semesters", SEMESTERS.get()).unwrap();

  if DOWNLOAD_QUEUE.lock().unwrap().includes(name.clone()) {
    return Ok(());
  }
  DOWNLOAD_QUEUE.lock().unwrap().enqueue(name.clone());

  sleep(Duration::from_millis(1000)).await;

  loop {
    if let Ok(peeked) = DOWNLOAD_QUEUE.lock().unwrap().peek()
      && name.eq(peeked)
    {
      break;
    }
    sleep(Duration::from_millis(5000)).await;
  }

  let page = open_page().await.unwrap().unwrap();

  let mut semesters = cached_semesters(semester_path).await.unwrap();

  for semester in SEMESTERS.get().unwrap().lock().unwrap().iter_mut() {
    if semester.name == name {
      semester.download_state = structs::semesters::DownloadState::Downloading;
    }
  }
  app.emit("semesters", SEMESTERS.get()).unwrap();

  if semesters.len() == 0 {
    semesters = fetch_semesters(&page, Some(semester_path), true)
      .await
      .unwrap();
  }

  select_semester(&page, &semesters, &name).await.unwrap();

  select! {
    _ = pull_data(&app, &page, name.clone(), Some(semester_file_name.to_str().unwrap()), true) => {}
    _ = (async || {
      loop {
        sleep(Duration::from_millis(5000)).await;
        let queue = DOWNLOAD_QUEUE.lock().unwrap();
        if queue.count() != 0 && let Ok(peeked) = queue.peek() && name.eq(peeked) {
          continue;
        }
        DOWNLOAD_QUEUE.clear_poison();
        break;
      }
    })() => {}
  };

  for semester in SEMESTERS.get().unwrap().lock().unwrap().iter_mut() {
    if semester.name == name {
      semester.download_state = structs::semesters::DownloadState::Downloaded;
    }
  }
  DOWNLOAD_QUEUE.lock().unwrap().dequeue().unwrap();
  app.emit("semesters", SEMESTERS.get()).unwrap();
  page.close().await.unwrap();

  Ok(())
}

#[tauri::command]
async fn remove_download(app: AppHandle, name: String) -> Result<(), String> {
  let data_dir = app.path().app_data_dir().unwrap();

  if DOWNLOAD_QUEUE.lock().unwrap().includes(name.clone()) {
    DOWNLOAD_QUEUE.lock().unwrap().remove(name.clone());
    sleep(Duration::from_millis(10_000)).await;
  }

  let semesters = SEMESTERS.get().unwrap();
  for semester in semesters.lock().unwrap().iter_mut() {
    if semester.name == name {
      semester.download_state = structs::semesters::DownloadState::None;
      semester.rows = 0;
    }
  }

  app.emit("semesters", SEMESTERS.get()).unwrap();

  if let Err(err) = fs::remove_file(Path::join(
    &data_dir,
    format!("./downloads/{}.csv", name.to_lowercase().replace(" ", "_")),
  )) {
    log(format!("Error removing {}: {}", name, err).as_str());
  } else {
    log(format!("Successfully removed {}", name).as_str());
  }

  Ok(())
}

#[tauri::command]
async fn window_refocus(app: AppHandle) -> Result<(), String> {
  if let Some(semesters) = SEMESTERS.get() {
    app.emit("semesters", semesters).unwrap();
  }
  app
    .emit(
      "projects",
      &*PROJECT_STATES.lock().unwrap().values().collect_vec(),
    )
    .unwrap();
  Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .plugin(tauri_plugin_dialog::init())
    .plugin(tauri_plugin_os::init())
    .plugin(tauri_plugin_opener::init())
    .invoke_handler(tauri::generate_handler![
      window_refocus,
      open_downloads,
      start_download,
      remove_download,
      reorder_projects,
      open_project,
      course_details,
      generate_options,
      set_project_data,
      save_project,
      delete_project,
      search_courses
    ])
    .setup(|app| {
      for window in app.webview_windows().values() {
        apply_window_effect(window)?;
        register_window_lifecycle(window);
      }

      let app_handle = app.handle().clone();

      tauri::async_runtime::spawn(async { background_tasks(app_handle).await });

      let app_handle = app.handle().clone();
      tauri::async_runtime::spawn(async move {
        let _ = tokio::signal::ctrl_c().await;
        app_handle.exit(0);
      });

      Ok(())
    })
    .build(tauri::generate_context!())
    .expect("error while building tauri application")
    .run(|app, event| {
      if let tauri::RunEvent::ExitRequested { .. } = event {
        app.exit(0);
      }
    });
}

fn shutdown_browser() {
  tauri::async_runtime::block_on(async {
    if let Some(lock) = BROWSER.get() {
      let mut browser = lock.write().await;

      if let Err(error) = browser.close().await {
        eprintln!("Failed to close Chromium: {error}");
        return;
      }

      if let Err(error) = browser.wait().await {
        eprintln!("Failed to wait for Chromium: {error}");
      }
    }
  });
}

fn register_window_lifecycle(window: &WebviewWindow) {
  let window_handle = window.clone();

  window.on_window_event(move |event| {
    if let WindowEvent::CloseRequested { api, .. } = event {
      let app = window_handle.app_handle();
      let has_visible_sibling = app
        .webview_windows()
        .values()
        .any(|other| other.label() != window_handle.label() && other.is_visible().unwrap_or(false));

      if has_visible_sibling {
        if window_handle.label() == "downloads" || window_handle.label() == "dashboard" {
          api.prevent_close();
          let _ = window_handle.hide();
        } else {
          let window = app.get_webview_window("dashboard").unwrap();
          window.show().unwrap();
          window.center().unwrap();
          window.set_focus().unwrap();
        }
      } else {
        if window_handle.label() == "loading"
          || window_handle.label() == "downloads"
          || window_handle.label() == "dashboard"
        {
          shutdown_browser();
          println!("close");
          app.exit(0);
          std::process::exit(0);
        } else {
          let window = app.get_webview_window("dashboard").unwrap();
          window.show().unwrap();
          window.center().unwrap();
          window.set_focus().unwrap();
        }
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

async fn background_tasks(app: AppHandle) {
  app
    .webview_windows()
    .get("loading")
    .unwrap()
    .show()
    .unwrap();
  send_status_update(&app, "Configuring dependencies...");

  let data_dir = match app.path().app_data_dir() {
    Ok(path) => path,
    Err(error) => {
      app
        .dialog()
        .message(format!(
          "Unable to locate application data directory:\n\n{error}"
        ))
        .title("KSU Scheduler Error")
        .kind(MessageDialogKind::Error)
        .blocking_show();
      app.exit(1);
      return;
    }
  };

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

  join!(
    async {
      let projects_path = Path::join(&data_dir, format!("./projects"));
      create_dir_all(projects_path.clone()).unwrap();
      for entry in fs::read_dir(projects_path).unwrap() {
        let path = entry.unwrap().path();
        if path.is_file() {
          let file_name = path.file_name().unwrap();
          let id = file_name
            .to_str()
            .unwrap()
            .split(".")
            .next()
            .unwrap()
            .to_string();
          let project = Project::open(&app, id.as_str());
          PROJECT_STATES.lock().unwrap().insert(Arc::new(id), project);
        }
      }
    },
    async {
      if let Err(error) = browser_actions::init(&app_handle, &data_dir).await {
        app
          .dialog()
          .message(format!(
            "Unable to index k-state course catalog (browser err):\n\n{error}"
          ))
          .title("KSU Scheduler Error")
          .kind(MessageDialogKind::Error)
          .blocking_show();
        app.exit(1);
        return;
      }

      let semesters: Vec<SemesterState> = SEMESTERS.get().unwrap().lock().unwrap().to_vec();

      send_status_update(&app, "Prepping Catalogs...");

      let mut set = JoinSet::new();

      for sem in semesters {
        set.spawn_blocking(move || {
          if sem.download_state == DownloadState::Downloaded {
            let catalog = CourseCatalog::from_file(sem.path.as_str());
            let mut course_catalog = COURSE_CATALOG.write().unwrap();
            course_catalog.insert(sem.id, catalog);
          }
        });
      }

      while let Some(result) = set.join_next().await {
        if let Err(error) = result {
          log(format!("Course catalog indexing task failed: {error}").as_str());
        }
      }
      return;
    },
  );

  send_status_update(&app, "Opening Dashboard...");

  sleep(Duration::from_millis(1 * 60 * FPS)).await;

  let windows = app.webview_windows();
  let dashboard_window = windows.get("dashboard").unwrap();
  dashboard_window.show().unwrap();
  dashboard_window.set_focus().unwrap();
  sleep(Duration::from_millis(10 * FPS)).await;
  app
    .emit(
      "projects",
      &*PROJECT_STATES.lock().unwrap().values().collect_vec(),
    )
    .unwrap();
  app
    .emit(
      "projects",
      &*PROJECT_STATES.lock().unwrap().values().collect_vec(),
    )
    .unwrap();
  sleep(Duration::from_millis(10 * FPS)).await;
  dashboard_window.set_focus().unwrap();
  windows.get("loading").unwrap().close().unwrap();

  return;
}
