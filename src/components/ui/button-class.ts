import { cn } from "@/lib/utils";

const LOOK = {
  primary: "bg-primary text-primary-foreground hover:bg-primary/90",
  outline: "border border-input/70 bg-card hover:border-foreground/50 hover:bg-muted",
  ghost: "hover:bg-muted",
  danger: "border border-destructive/50 text-destructive hover:bg-destructive/10",
};
const SIZE = { sm: "h-9 px-3 text-sm", md: "h-10 px-4 text-[0.95rem]", lg: "h-12 px-6 text-base", icon: "size-10 text-lg" };
export type Look = keyof typeof LOOK;
export type Size = keyof typeof SIZE;

export const buttonClass = (look: Look = "primary", size: Size = "md") => cn(
  "inline-flex shrink-0 select-none items-center justify-center gap-2 whitespace-nowrap rounded-md font-semibold transition-[background-color,border-color,transform] duration-150 active:scale-[0.97] disabled:opacity-55 disabled:active:scale-100 [&_svg]:size-[1.1em] [&_svg]:shrink-0",
  LOOK[look], SIZE[size],
);
