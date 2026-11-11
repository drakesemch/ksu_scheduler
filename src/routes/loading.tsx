import { createFileRoute } from "@tanstack/react-router";
import { listen } from "@tauri-apps/api/event";
import { useEffect, useState } from "react";
import { TextSwap } from "@/components/text-swap";

export const Route = createFileRoute("/loading")({
	component: HomeComponent,
});

function HomeComponent() {
	const [status, setGetStatus] = useState("Initializing...");

	useEffect(() => {
		listen<string>("status_update", (ev) => setGetStatus(ev.payload));
	});

	return (
		<main className="p-4 flex items-end justify-between flex-1">
			<TextSwap className="shimmer text-sm text-muted-foreground/50 shimmer-color-foreground">
				{status}
			</TextSwap>
		</main>
	);
}
