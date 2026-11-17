use std::collections::{BTreeMap, VecDeque};
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::fs::File;
use std::time::Duration;
use std::vec::IntoIter;
use chromiumoxide::error::CdpError;
use itertools::Itertools;
use fancy_regex::Regex;
use tauri::{AppHandle, Emitter};
use tokio::sync::RwLock;
use std::io::{BufWriter, Read, Write};

use chromiumoxide::layout::Point;
use chromiumoxide::{Browser, Element, Page};
use chromiumoxide::browser::BrowserConfig;
use futures::StreamExt;
use tokio::time::sleep;

use crate::state::{BROWSER, COURSE_CATALOG, FPS, KSU_URL, PAGE_WAIT_MS, RETRIES, SEMESTERS};
use crate::structs::courses::CourseCatalog;
use crate::structs::state::{DownloadState, SemesterState};
use crate::utils::browser_events::key_press;
use crate::utils::files::get_created_file_path;
use crate::utils::log::log;

pub async fn init(_app: &AppHandle, path: &PathBuf) -> Result<(), Box<dyn std::error::Error>> {
    // Open page
    let page = open_page().await?.unwrap();

    let semester_path = Path::join(&path, "./downloads/semesters.csv");
    let semester_path = semester_path.to_str().unwrap();
    let mut semesters = cached_semesters(semester_path).await.unwrap_or(IntoIter::default());

    if get_selected_semester(&page).await? != semesters.clone().next().unwrap_or(String::from("")) {
        semesters = fetch_semesters(&page, Some(semester_path), true).await?;
    }

    let mut semesters_with_state = Vec::new();
    for v in semesters {
        let semester_path =
            path.join(format!("downloads/{}.csv", v.to_lowercase().replace(" ", "_")));

        let rows = match tokio::fs::read_to_string(&semester_path).await {
            Ok(contents) => contents.lines().count(),
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => 0,
            Err(error) => return Err(error.into()),
        };

        semesters_with_state.push(SemesterState {
            id: v.to_string().to_lowercase().replace(" ","_"),
            path: semester_path.into_string().unwrap(),
            name: v,
            rows,
            download_state: if rows == 0 {DownloadState::None} else {DownloadState::Downloaded},
        });
    }
    
    let mutex = Mutex::new(semesters_with_state);
    SEMESTERS.set(mutex).unwrap();

    page.close().await?;
    
    // app.emit("semesters", SEMESTERS.get()).unwrap();

    // select_semester(&page, &semesters, semester).await?;

    // let semester_file_name_parts = semester.to_lowercase();
    // let mut semester_file_name_parts = semester_file_name_parts.split(" ");
    // let semester_file_name = semester_file_name_parts.next().unwrap();
    // let semester_file_name = format!("./data/.cache/{}_{}.csv", semester_file_name_parts.next().unwrap(), semester_file_name);
    
    // let mut _data = match if last_updated == self_updated {Ok(cached_data(semester_file_name.as_str()).await?)} else {Err(OutOfRange)} {
    //     Ok(data) => data,
    //     _ => pull_data(&page, Some(semester_file_name.as_str()), true).await?
    // };

    // if last_updated != self_updated && let Ok(mut file) = File::create(get_created_file_path("./data/.cache/last_saved.txt")) {
    //     writeln!(file, "{}", last_updated)?;
    // }

    Ok(())
}

pub async fn open_page() -> Result<Result<Page, CdpError>, Box<dyn std::error::Error>> {
    log("Launching Browser...");
    // Launch browser
    if BROWSER.get().is_none() {
        let (browser, mut handler) = Browser::launch(
            BrowserConfig::builder()
                .no_sandbox()
                .user_data_dir(std::env::temp_dir().join(format!("cdp-{}", std::process::id())))
                .build()?,
        )
        .await?;
        BROWSER.set(RwLock::new(browser)).unwrap();

        // Spawn handler in background
        tokio::spawn(async move {
            loop {
                match handler.next().await {
                    None => break,
                    Some(Ok(_)) => {}
                    Some(Err(error)) => {
                        log(format!("Browser handler error: {error}").as_str());
                    }
                }
            }
            log("Browser handler exited");
        });
    }
    let browser = BROWSER.get().unwrap().write().await;

    log("Opening PowerBI Page...");
    let page = browser.new_page(KSU_URL).await;

    sleep(Duration::from_millis(PAGE_WAIT_MS)).await;

    log("Opened!");
    Ok(page)
}

pub async fn cached_semesters(file_path: &str) -> Result<IntoIter<String>, Box<dyn std::error::Error>> {
    let mut file = File::open(get_created_file_path(file_path))?;
    let mut csv_contents: String = Default::default();
    file.read_to_string(&mut csv_contents)?;
    let lines = csv_contents.lines();
    Ok(lines.skip(1).map(|v| String::from(&v[..v.len() - 1])).collect_vec().into_iter())
}

async fn get_selected_semester(page: &Page) -> Result<String, Box<dyn std::error::Error>> {
    Ok(page.find_element(".slicer-dropdown-menu").await?.inner_text().await.unwrap().unwrap())
}

pub async fn fetch_semesters(page: &Page, file_path: Option<&str>, save_to_cache: bool) -> Result<IntoIter<String>, Box<dyn std::error::Error>> {
    log("Fetching Semesters...");

    async fn get_text(el: &Element) -> String {
        el.inner_text().await.unwrap().unwrap()
    }

    log("Creating semester data file...");
    let mut writer = None;
    if save_to_cache {
        let file = File::create(get_created_file_path(file_path.unwrap_or("./data/.cache/semesters.csv")))?;
        writer = Some(BufWriter::new(file));
        writeln!(writer.as_mut().unwrap(), "semester,")?;
    }

    log("Querying semester list...");
    let semester_dropdown = page.find_element(".slicer-dropdown-menu").await?;
    semester_dropdown.click().await?;
    sleep(Duration::from_millis(60 * FPS)).await;
    let semester_dropdown_id = semester_dropdown.attribute("aria-controls").await?.unwrap();
    let semester_container = page.find_element(format!("#{}", semester_dropdown_id)).await?;
    
    let mut semesters = Vec::<String>::new();

    let mut repeat_inserts = 0;
    loop {
        let mut num_added = 0;
        let els = semester_container.find_elements(".slicerText").await?;
        if &get_text(&els.last().unwrap()).await == semesters.last().unwrap_or(&String::from("")) {
            break;
        }
        for el in els {
            let semester = get_text(&el).await;
            if !semesters.contains(&semester) {
                semesters.push(semester.clone());
                if let Some(w) = writer.as_mut() {
                    num_added += 1;

                    log(format!("Added \"{}\"", &semester).as_str());
                    writeln!(w, "{},", semester)?;
                }
                el.scroll_into_view().await?;
                sleep(Duration::from_millis(FPS)).await;
            }
        }

        if num_added == 0 {
            repeat_inserts += 1;
        } else {
            repeat_inserts = 0;
        }

        if repeat_inserts >= RETRIES {
            break;
        }
    }

    log("Exiting semester list");

    page.click(Point::new(0.0,0.0)).await?;

    Ok(semesters.into_iter())
}

pub async fn select_semester(page: &Page, semester_list: &IntoIter<String>, semester: &String) -> Result<(), Box<dyn std::error::Error>> {
    log("Selecting semester...");
    let semester_dropdown = page.find_element(".slicer-dropdown-menu").await?;
    semester_dropdown.click().await?;
    sleep(Duration::from_millis(60 * FPS)).await;
    // let semester_dropdown_id = semester_dropdown.attribute("aria-controls").await?.unwrap();
    // let semester_container = page.find_element(format!("#{}", semester_dropdown_id)).await?;

    key_press(page, "ArrowDown").await;
    sleep(Duration::from_millis(2 * FPS)).await;
    for _ in 1..100 {
        key_press(page, "ArrowUp").await;
    }
    
    let downs = semester_list.clone().into_iter().position(|v| &v == semester).unwrap();
    dbg!("select", downs, semester_list);
    for _ in 0..downs {
        key_press(page, "ArrowDown").await;
    }
    key_press(page, "Enter").await;

    page.click(Point::new(0.0,0.0)).await?;

    sleep(Duration::from_millis(PAGE_WAIT_MS)).await;

    log("Selected semester");

    Ok(())
}


fn update_semester_row_count(app: &AppHandle, file_path: &str, row_count: usize) {
    let file_name = Path::new(file_path)
        .file_stem()
        .and_then(|stem| stem.to_str())
        .unwrap_or(file_path);
    let normalized_file_name = file_name.to_lowercase().replace('_', " ");

    if let Some(semesters) = SEMESTERS.get() {
        let mut semesters = semesters.lock().unwrap();
        if let Some(semester) = semesters.iter_mut().find(|semester| {
            semester.name.to_lowercase().replace(' ', "_") == file_name.to_lowercase()
                || semester.name.to_lowercase() == normalized_file_name
        }) {
            semester.rows = row_count;
        }
    }

    app.emit("semesters", SEMESTERS.get()).unwrap_or_else(|_| {});
}

pub async fn pull_data(app: &AppHandle, page: &Page, name: String, file_path: Option<&str>, save_to_cache: bool) -> Result<IntoIter<Vec<String>>, Box<dyn std::error::Error>> {
    log("Starting data extraction...");
    let course_catalog = CourseCatalog::new();
    let mut rows: BTreeMap<String, Vec<String>> = BTreeMap::<String,Vec<String>>::new();
    let r1 = Regex::new(r"<.*?>").unwrap();
    let r2 = Regex::new(r" +").unwrap();

    let mut lines_to_write = VecDeque::<String>::new();

    let mut writer = None;
    if save_to_cache {
        if file_path.is_none() {
            panic!("file_path must be passed when save_to_cache is enabled for the function")
        }
        let file = File::create(get_created_file_path(file_path.unwrap()))?;
        writer = Some(BufWriter::new(file));
        writeln!(writer.as_mut().unwrap(), "deptartment,course_code,section_code,course_details,meeting_information,instructors,capacity,special_considerations,additional_information")?;
    }

    let mut repeat_inserts = 0;
    let mut last_added = 0;
    let mut last_row_index_seen = None;

    let mut total_rows: usize = 0;
    let mut updates: u8 = 0;
    
    loop {
        let mut num_added = 0;

        let row_els = match page.find_elements(".mid-viewport .row").await {
            Ok(els) => els,
            Err(error) => {
                log(format!("Finding rows failed: {error}").as_str());
                sleep(Duration::from_millis(FPS)).await;
                continue;
            }
        };

        let Some(last_row) = row_els.last() else {
            log("No data rows are rendered yet; waiting...");
            sleep(Duration::from_millis(FPS)).await;
            continue;
        };
        let Some(last_row_index) = last_row.attribute("aria-rowindex").await? else {
            log("A data row has no aria-rowindex; waiting...");
            sleep(Duration::from_millis(FPS)).await;
            continue;
        };
        let row_index_changed = last_row_index_seen.as_ref() != Some(&last_row_index);
        last_row_index_seen = Some(last_row_index.clone());
        log(format!("Rendered rows: {}, last index: {last_row_index}", row_els.len()).as_str());
        for row_el in &row_els {
            let mut cols = Vec::<String>::new();
            let col_els = row_el.find_elements("div").await;
            if col_els.is_err() {continue;}

            for col_el in col_els.unwrap().iter() {
                let html = match col_el.inner_html().await {
                    Ok(html) => html,
                    Err(_) => { continue; }
                };
                if &html.is_none() == &true {
                    continue;
                }
                // dbg!(&html.as_ref().unwrap());
                let new_html = html.unwrap().replace("<br>","\n").replace("&nbsp;"," ").replace("\"","&quot;").replace(" \n  ","\n").replace("&amp;","&").replace(",","&comma;").replace('\u{007F}', "");
                cols.push(r1.replace_all(&r2.replace_all(new_html.trim(), " "), "").to_string());
            }

            if cols.len() < 2 {
                log("Skipping a data row with fewer than two columns");
                continue;
            }
            let col_len = cols.len();
            cols = cols.into_iter().take(col_len - 1).collect_vec();

            let ins_key = cols.iter().take(cols.len() - 1).join("::");

            // queued writes
            if let Some(row) = rows.get_mut(
                &ins_key
            ) {
                let last_col = row.last_mut().unwrap();
                let add_info = cols.last_mut().unwrap();
                if !last_col.contains(add_info.as_str()) {
                    last_col.push_str("\n");
                    last_col.push_str(add_info);
                }
            } else {
                num_added += 1;
                rows.insert(ins_key.clone(), cols.clone());
                if writer.is_some() {
                    lines_to_write.push_back(ins_key);
                }
            }
        }

        if let Err(error) = last_row.scroll_into_view().await {
            log(format!("Scrolling last rendered row failed: {error}").as_str());
        }
        sleep(Duration::from_millis(2 * FPS)).await;

        if num_added == 0 && !row_index_changed {
            repeat_inserts += 1;
        } else {
            repeat_inserts = 0;
        }

        if last_added > 0 && let Some(w) = writer.as_mut() {
            for _ in 0..last_added {
                let key = lines_to_write.pop_front().unwrap();
                let cols = &rows[&key];
                let line = cols.join(",").replace("\n", "\\n");
                course_catalog.add_line(line.as_str());
                writeln!(w, "{}", line)?;
            }
        }

        last_added = num_added;
        total_rows += num_added;

        if repeat_inserts >= RETRIES {
            break;
        }

        updates += 1;

        if updates >= 10 && let Some(file_path) = file_path {
            updates = 0;
            update_semester_row_count(&app, file_path, total_rows);
        }
    }

    println!("DONE");

    let rows = rows.into_values().collect_vec();
    if let Some(file_path) = file_path {
        update_semester_row_count(&app, file_path, rows.len());
    }

    COURSE_CATALOG.get().unwrap().lock().unwrap().insert(name.to_lowercase().replace(" ","_"), course_catalog);

    Ok(rows.into_iter())
}