use serde::Serialize;

#[derive(Serialize, Clone, Debug)]
pub struct SemesterState {
    pub id: String,
    pub name: String,
    pub path: String,
    pub download_state: DownloadState,
    pub rows: usize
}

#[derive(Serialize, Eq, PartialEq, Clone, Debug)]
pub enum DownloadState {
    Downloaded,
    Downloading,
    Queued,
    None
}