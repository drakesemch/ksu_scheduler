#[derive(serde::Serialize, Debug)]
pub struct SemesterState {
    pub name: String,
    pub download_state: DownloadState,
    pub rows: usize
}

#[derive(serde::Serialize, Debug)]
pub enum DownloadState {
    Downloaded,
    Downloading,
    Queued,
    None
}