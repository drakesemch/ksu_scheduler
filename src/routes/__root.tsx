import { useHotkey } from "@tanstack/react-hotkeys";
import { createRootRoute, Outlet } from "@tanstack/react-router";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { platform } from "@tauri-apps/plugin-os";
import { cn } from "cn";
import { Minus, Square, X } from "lucide-react";
import { Suspense, useEffect, useRef, useState } from "react";
import { TooltipProvider } from "@/components/ui/tooltip";

export const Route = createRootRoute({
	component: RootComponent,
	ssr: false,
});

function WindowControls() {
	const appWindow = getCurrentWindow();
	const os = platform();
	const isMac = os === "macos";
	const [winTitle, setWinTitle] = useState("");
	const [isMax, setIsMax] = useState(true);
	const [isClose, setIsClose] = useState(false);
	const [update, setUpdate] = useState(0);
	const cooldown = useRef(0);

	useHotkey("Mod+W", () => appWindow.close());

	useEffect(() => {
		setTimeout(() => invoke("window_refocus"), 200);
		listen("projects", () => {
			cooldown.current++;
			if (cooldown.current === 1) {
				setTimeout(() => setUpdate(Math.random()), 100);
			}
			setTimeout(() => cooldown.current--, 100);
		});

		return () => {
			setTimeout(() => {
				cooldown.current = 0;
			}, 105);
		};
	}, []);

	// biome-ignore lint/correctness/useExhaustiveDependencies: intentional side effect, forced update
	useEffect(() => {
		(async () => {
			await Promise.allSettled([
				setWinTitle(await appWindow.title()),
				setIsMax(await appWindow.isMaximizable()),
				setIsClose(await appWindow.isClosable()),
			]);
		})();
	}, [update, appWindow]);

	return (
		<div
			className={cn(
				"flex items-center justify-between border-b z-100 bg-background",
				isMac && "flex-row-reverse justify-end",
			)}
		>
			<div
				className="font-bold py-2 px-3 flex-1 truncate pr-8"
				data-tauri-drag-region
			>
				{winTitle}
			</div>
			<div
				className={cn(
					"flex items-center shrink-0",
					isMac && "flex-row-reverse gap-2 pl-4",
				)}
			>
				<button
					type="button"
					className={cn(
						"size-10 grid place-items-center hover:bg-foreground/10! rounded-none motion-safe:transition-all outline-0!",
						isMac &&
							"size-3 [&_svg]:size-2! [&_svg]:stroke-black [&_svg]:opacity-0 hover:[&_svg]:opacity-100 rounded-full bg-yellow-500! hover:bg-yellow-500! p-0!",
					)}
					onClick={() => appWindow.minimize()}
					tabIndex={-1}
				>
					<Minus className="stroke-1 size-4" />
				</button>
				{isMax && (
					<button
						type="button"
						className={cn(
							"size-10 grid place-items-center hover:bg-foreground/10! rounded-none motion-safe:transition-all outline-0!",
							isMac &&
								"size-3 [&_svg]:size-2! [&_svg]:stroke-black [&_svg]:opacity-0 hover:[&_svg]:opacity-100 rounded-full bg-green-500! hover:bg-green-500! p-0!",
						)}
						onClick={() => appWindow.toggleMaximize()}
						tabIndex={-1}
					>
						<Square className="stroke-1 size-3.5" />
					</button>
				)}
				<button
					type="button"
					className={cn(
						"size-10 grid place-items-center hover:bg-red-500! hover:[&_svg]:stroke-white rounded-none motion-safe:transition-all outline-0!",
						isMac &&
							"size-3 [&_svg]:size-2! [&_svg]:opacity-0 hover:[&_svg]:opacity-100 rounded-full bg-red-500! p-0! [&_svg]:stroke-black!",
					)}
					onClick={() => (isClose ? appWindow.close() : appWindow.hide())}
					tabIndex={-1}
				>
					<X className="stroke-1 size-4" />
				</button>
			</div>
		</div>
	);
}

function RootComponent() {
	return (
		<TooltipProvider>
			<div className="flex flex-col w-screen h-screen max-w-screen max-h-screen overflow-clip">
				<WindowControls />
				<main className="flex flex-1 w-full h-full flex-col">
					<Suspense>
						<Outlet />
					</Suspense>
				</main>
			</div>
		</TooltipProvider>
	);
}
