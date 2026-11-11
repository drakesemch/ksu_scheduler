import { cn } from "cn";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef } from "react";

export function TextSwap({
	children,
    direction = 1,
	className,
}: {
	children: React.ReactNode;
    direction?: 1 | -1 | 0;
	className?: string;
}) {
	const previousDirection = useRef(direction);
	const exitDirection =
		previousDirection.current === direction
			? -direction
			: previousDirection.current;

	useEffect(() => {
		previousDirection.current = direction;
	}, [direction]);

    // biome-ignore lint/correctness/useExhaustiveDependencies: intentional side-effect
    const uid = useMemo(() => Math.random().toString(), [children]);
    
	return (
		<AnimatePresence mode="popLayout" custom={exitDirection}>
			<motion.p
				layout
				key={uid}
				initial={{ translateY: direction * -15, opacity: 0, filter: direction === 0 ? "" : "blur(1px)", }}
				animate={{ translateY: 0, opacity: 1, filter: "blur(0)", }}
				variants={{
					exit: (exitDirection: 1 | -1 | 0) => ({
						translateY: exitDirection * -15,
						opacity: 0,
						filter: exitDirection === 0 ? "" : "blur(1px)",
					}),
				}}
				exit="exit"
				transition={{ duration: 0.2 }}
				className={cn("-z-10", className)}
			>
				{children}
			</motion.p>
		</AnimatePresence>
	);
}
