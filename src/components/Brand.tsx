import { Link } from "react-router-dom";
import { Moon, Sun } from "lucide-react";
import { useState } from "react";
import { SOURCE_URL } from "@/lib/api";
import { usePortal } from "@/lib/hooks";
import { isDark, toggleTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { Button } from "./ui/kit";

export function Brand({ to = "/", className }: { to?: string; className?: string }) {
  const { org } = usePortal();
  return (
    <Link to={to} className={cn("flex min-w-0 items-center gap-2.5 font-display text-lg font-bold leading-tight tracking-tight", className)}>
      <img src={org.logo ?? "/icon.svg"} alt="" className="size-9 shrink-0 rounded-md object-contain" /><span className="truncate">{org.name}</span>
    </Link>
  );
}
export function ThemeButton() {
  const { org } = usePortal();
  const [dark, setDark] = useState(isDark);
  return <Button look="ghost" size="icon" aria-label={dark ? "Use light theme" : "Use dark theme"} onClick={() => { toggleTheme(org.accent); setDark(isDark()); }}>{dark ? <Sun /> : <Moon />}</Button>;
}
/** The licence asks that people using a running copy can get its source, so this link stays on every page. */
export const SourceLink = ({ className }: { className?: string }) => (
  <p className={cn("text-sm text-muted-foreground", className)}>Built on <a className="underline underline-offset-2 hover:text-foreground" href={SOURCE_URL} target="_blank" rel="noreferrer">Alumni Portal</a> by <a className="underline underline-offset-2 hover:text-foreground" href="https://tinobritty.in">Tino Britty</a>. Open source under AGPL-3.0.</p>
);
