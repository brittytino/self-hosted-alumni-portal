import { Component, Suspense, lazy, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useReducedMotion } from "framer-motion";
import { isDark } from "@/lib/theme";
import { usePortal } from "@/lib/hooks";
import { cn } from "@/lib/utils";

const Rings = lazy(() => import("./Rings"));
const COLOURS = ["#f2b035", "#e4674a", "#2c9c8a", "#5566cc", "#d98aa6", "#8fae4b"];

function hasWebGL() {
  try { return !!document.createElement("canvas").getContext("webgl2"); } catch { return false; }
}
/** The same picture without 3D: shown while the scene loads, and kept when a device can't draw it. */
const Flat = ({ years, selected }: { years: number[]; selected: number | null }) => (
  <svg viewBox="-100 -100 200 200" aria-hidden className="absolute left-1/2 top-1/2 h-[95%] w-[95%] -translate-x-1/2 -translate-y-1/2 opacity-70 lg:left-[68%]">
    {years.map((y, i) => <circle key={y} r={14 + i * (80 / years.length)} fill="none" stroke={COLOURS[i % COLOURS.length]} strokeWidth={selected === y ? 5 : 3} strokeDasharray="0.1 7" strokeLinecap="round" opacity={selected === null || selected === y ? 1 : 0.3} />)}
  </svg>
);
class Guard extends Component<{ fallback: ReactNode; children: ReactNode }> {
  state = { broken: false };
  static getDerivedStateFromError() { return { broken: true }; }
  render() { return this.state.broken ? this.props.fallback : this.props.children; }
}

export function Scene({ progress, selected = null, className }: { progress?: { current: number }; selected?: number | null; className?: string }) {
  const { cohorts } = usePortal();
  const fixed = useRef(0.55);
  const box = useRef<HTMLDivElement>(null);
  const still = !!useReducedMotion();
  const [on, setOn] = useState(true);
  const [dark, setDark] = useState(isDark);
  const gl = useMemo(hasWebGL, []);
  // A new portal has no batches yet, so show the ones about to fill up.
  const years = useMemo(() => {
    const real = cohorts.map((c) => c.year);
    if (real.length >= 6) return real.slice(-15);
    const last = real.at(-1) ?? new Date().getFullYear();
    return [...new Set([...Array.from({ length: 10 }, (_, i) => last - 9 + i), ...real])].sort((a, b) => a - b);
  }, [cohorts]);

  useEffect(() => {
    const seen = new IntersectionObserver(([e]) => setOn(e.isIntersecting));
    seen.observe(box.current!);
    const theme = () => setDark(isDark());
    addEventListener("themechange", theme);
    return () => { seen.disconnect(); removeEventListener("themechange", theme); };
  }, []);
  const flat = <Flat years={years} selected={selected} />;
  return (
    <div ref={box} className={cn("relative overflow-hidden", className)}>
      {gl ? <Guard fallback={flat}><Suspense fallback={flat}><Rings years={years} progress={progress ?? fixed} selected={selected} dark={dark} active={on} still={still} /></Suspense></Guard> : flat}
    </div>
  );
}
