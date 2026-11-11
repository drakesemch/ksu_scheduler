import { createFileRoute } from "@tanstack/react-router";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { WebviewWindow } from "@tauri-apps/api/webviewWindow";
import { Effect } from "@tauri-apps/api/window";
import { Download, Plus, Settings } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import type { SemesterState } from "@/types/state";

export const Route = createFileRoute("/dashboard")({
	component: HomeComponent,
});

function HomeComponent() {
	const [semesters, setSemesters] = useState<SemesterState>([]);

	useEffect(() => {
		listen<SemesterState>("semesters", (ev) => setSemesters(ev.payload));
	}, []);

	return (
		<main className="p-4 flex flex-1">
			<div className="flex flex-col flex-1">
				<div className="flex-1"></div>
				<div className="-m-4">
					<div className="border-y! border-y-border! px-1 flex items-center justify-between">
						<Button
							variant="link"
							className="text-xs text-foreground border-r border-r-border rounded-none flex-1"
							onClick={() => invoke("open_downloads")}
						>
							{semesters.some(
								(sem) => sem.download_state.toLowerCase() === "downloading" || sem.download_state.toLowerCase() === "queued",
							) ? (
								<Spinner />
							) : (
								<Download />
							)}
							Downloads
						</Button>
						<Button variant="link" className="text-xs text-foreground flex-1">
							<Settings /> Settings
						</Button>
					</div>
					<Button
						variant="ghost"
						className="rounded-none w-full h-12 border-t!"
						onClick={() => invoke("open_project", {id: "test"})}
					>
						<Plus /> Create
					</Button>
				</div>
			</div>
		</main>
	);
}
