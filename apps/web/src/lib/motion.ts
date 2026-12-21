import type { Transition, Variants } from "framer-motion";

// Motion language ported from FinFlow: movement explains where a screen or
// panel came from and confirms a tap. It is never decoration on static
// content. Durations follow one scale so every component speaks the same
// vocabulary.
export const DURATION = {
  micro: 0.15, // press feedback, toggles
  ui: 0.25, // panels, menus, toasts
  page: 0.4, // full screen changes (exit stays at ui speed or faster)
  exit: 0.18, // leaving is always faster than arriving
} as const;

// Ease-out for entrances: fast start, gentle settle, no overshoot.
export const EASE_OUT = [0.22, 1, 0.36, 1] as const;
export const EASE_IN = [0.55, 0, 0.85, 0.36] as const;

// Spring for things the finger just touched (panels, drawers, menus).
export const SPRING: Transition = { type: "spring", stiffness: 380, damping: 32, mass: 0.9 };
export const SPRING_SOFT: Transition = { type: "spring", stiffness: 300, damping: 30, mass: 0.9 };

// Route change: new screen rises 12px into place, old screen leaves
// quickly. Direction is vertical only, matching the scroll axis.
export const pageVariants: Variants = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0, transition: { duration: DURATION.ui, ease: EASE_OUT } },
  exit: { opacity: 0, y: -8, transition: { duration: DURATION.exit, ease: EASE_IN } },
};

// Lists and card groups: children arrive in reading order, 50ms apart,
// capped by the caller so long lists never queue up a long cascade.
export const staggerContainer: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.05 } },
  exit: { transition: { staggerChildren: 0.03, staggerDirection: -1 } },
};

export const staggerItem: Variants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.32, ease: EASE_OUT } },
};

// Panels anchored to a trigger (menu, modal, drawer): grow from the corner
// they belong to. Set transform-origin via className per use.
export const popVariants: Variants = {
  hidden: { opacity: 0, scale: 0.96, y: 10 },
  show: { opacity: 1, scale: 1, y: 0, transition: SPRING },
  exit: { opacity: 0, scale: 0.97, y: 6, transition: { duration: DURATION.micro, ease: EASE_IN } },
};

// Press feedback for primary touch targets. Small enough to feel like a
// physical key, never a bounce.
export const pressable = {
  whileTap: { scale: 0.96 },
  transition: { duration: DURATION.micro, ease: EASE_OUT },
} as const;
