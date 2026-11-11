use std::{fs::create_dir_all, path::Path};

pub fn get_created_file_path(path: &str) -> &Path {
    let file_path = Path::new(path);

    if let Some(parent) = file_path.parent() {
        create_dir_all(parent).unwrap();
    }

    file_path
}