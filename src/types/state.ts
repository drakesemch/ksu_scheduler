export type SemesterState = {
    name: string;
    download_state: "Downloaded" | "Downloading" | "Queued" | "None";
    rows: number;
}[];