import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useScroll } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { Link, Navigate } from "react-router-dom";
import type { Module } from "@shared/types";
import { Brand, SourceLink, ThemeButton } from "@/components/Brand";
import { Button } from "@/components/ui/kit";
import { count } from "@/lib/format";
import { usePortal, useTitle } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import { Scene } from "@/three/Scene";

const WAYS: { module: Module; title: string; body: string }[] = [
  { module: "mentorship", title: "Ask someone who has done it", body: "Mentors choose how many people they can take on, so a yes means they have time for you." },
  { module: "jobs", title: "Hire and get hired", body: "Jobs come from members, and applications go straight to the person who posted them." },
  { module: "events", title: "Meet again", body: "Register, join the waiting list and add it to your calendar. If a place opens, it's yours." },
  { module: "forum", title: "Get a straight answer", body: "Ask a question once. The best answer stays at the top for whoever asks next." },
  { module: "groups", title: "Find your corner", body: "City chapters, shared interests and year groups, each with their own conversation." },
  { module: "giving", title: "Give something back", body: "See what a fund is for, what has been promised and what has arrived." },
];

export default function Landing() {
  const { org, me, cohorts, stats, needsSetup, demo, has } = usePortal();
  const [year, setYear] = useState<number | null>(null);
  const story = useRef<HTMLDivElement>(null);
  const progress = useRef(0);
  const [below, setBelow] = useState(false);
  const { scrollYProgress } = useScroll({ target: story, offset: ["start start", "end end"] });
  useTitle("");
  useEffect(() => scrollYProgress.on("change", (v) => { progress.current = v; setBelow(v > 0.98); }), [scrollYProgress]);
  if (needsSetup) return <Navigate to="/setup" replace />;

  const chosen = cohorts.find((c) => c.year === year);
  const enter = me ? { to: "/home", label: "Go to your portal" } : { to: demo ? "/login" : "/register", label: demo ? "Try the demo" : "Join the network" };
  const ways = WAYS.filter((w) => has(w.module));
  return (
    <div className="bg-background">
      <header className={cn("fixed inset-x-0 top-0 z-20 flex h-[4.5rem] items-center gap-2 px-5 transition-colors duration-300 sm:px-10", below && "border-b bg-background/90 backdrop-blur-md")}>
        <Brand className="mr-auto" /><ThemeButton />
        {!me && <Button asChild look="ghost" className="bg-background/60 backdrop-blur"><Link to="/login">Sign in</Link></Button>}
      </header>

      <div ref={story} className="relative">
        <Scene progress={progress} selected={year} className="sticky top-0 h-[100svh]" />
        {/* Keeps the words readable where the crowd passes behind them. */}
        <div aria-hidden className="pointer-events-none sticky top-0 z-[5] -mt-[100svh] hidden h-[100svh] bg-gradient-to-r from-background via-background/80 via-25% to-transparent to-50% lg:block" />
        <div className="relative z-10 -mt-[100svh]">
          <section className="pointer-events-none flex min-h-[100svh] flex-col justify-end px-5 pb-10 pt-24 sm:px-10 lg:justify-center lg:pb-24">
            <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: [0.2, 0.8, 0.2, 1] }} className="pointer-events-auto max-w-[36rem] max-lg:rounded-lg max-lg:bg-background/85 max-lg:p-5 max-lg:backdrop-blur-sm">
              <h1 className="text-[clamp(2.4rem,5.6vw,4.9rem)] font-extrabold leading-[0.98] tracking-[-0.035em]">{org.tagline || `The ${org.name} network`}</h1>
              <p className="mt-5 max-w-[42ch] text-lg text-muted-foreground">Find {org.terms.members}, ask for advice, share work and turn up to things. Private to {org.name}.</p>
              <div className="mt-7 flex flex-wrap gap-3"><Button asChild size="lg"><Link to={enter.to}>{enter.label}<ArrowRight /></Link></Button></div>
            </motion.div>
          </section>

          {cohorts.length > 1 && (
            <section className="pointer-events-none flex min-h-[100svh] items-end px-5 py-10 sm:px-10 lg:items-center">
              <div className="pointer-events-auto w-full max-w-[27rem] rounded-lg bg-background/90 p-5 backdrop-blur-sm sm:p-7">
                <h2 className="text-3xl font-bold sm:text-4xl">Every year adds a ring</h2>
                <p className="mt-3 text-muted-foreground">The oldest stand at the centre and the newest at the edge. Pick a year to see who stands together.</p>
                <div className="mt-5 flex flex-wrap gap-1.5" role="group" aria-label={org.terms.cohort}>
                  {cohorts.slice(-15).map((c) => <button key={c.year} type="button" aria-pressed={year === c.year} onClick={() => setYear(year === c.year ? null : c.year)} className={cn("h-9 rounded-md px-2.5 font-semibold tabular-nums transition-colors", year === c.year ? "bg-primary text-primary-foreground" : "bg-muted hover:bg-foreground/15")}>{c.year}</button>)}
                </div>
                <p aria-live="polite" className="mt-5 min-h-7 font-medium">
                  <AnimatePresence mode="wait"><motion.span key={year ?? 0} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
                    {chosen ? `${org.terms.cohort} ${chosen.year}: ${count(chosen.count, org.terms.member, org.terms.members)} here so far` : `${count(stats.members, org.terms.member, org.terms.members)} in ${count(stats.countries, "country", "countries")}`}
                  </motion.span></AnimatePresence>
                </p>
              </div>
            </section>
          )}
          <div className="h-[45svh]" />
        </div>
      </div>

      {ways.length > 0 && (
        <section className="relative z-10 border-t bg-card px-5 py-20 sm:px-10 sm:py-28">
          <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-[1fr_1.7fr]">
            <h2 className="text-4xl font-bold leading-[1.05] sm:text-5xl lg:sticky lg:top-28 lg:self-start">What you can do once you're in</h2>
            <ul className="divide-y">
              {ways.map((w) => (
                <motion.li key={w.module} initial={{ opacity: 0, y: 26 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-60px" }} transition={{ duration: 0.5, ease: [0.2, 0.8, 0.2, 1] }} className="grid gap-x-8 gap-y-1 py-6 first:pt-0 sm:grid-cols-2">
                  <h3 className="text-xl font-semibold">{w.title}</h3><p className="text-muted-foreground">{w.body}</p>
                </motion.li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <section className="relative z-10 bg-foreground px-5 py-20 text-background sm:px-10 sm:py-28">
        <div className="mx-auto flex max-w-6xl flex-wrap items-end justify-between gap-8">
          <div><h2 className="max-w-[16ch] text-4xl font-bold leading-[1.02] sm:text-6xl">There's a place in the ring for you</h2>{org.about && <p className="mt-5 max-w-[52ch] opacity-80">{org.about}</p>}</div>
          <Button asChild size="lg"><Link to={enter.to}>{enter.label}<ArrowRight /></Link></Button>
        </div>
      </section>
      <footer className="relative z-10 flex flex-wrap items-center justify-between gap-4 px-5 py-8 sm:px-10">
        <SourceLink />
        <div className="flex gap-5 text-sm">{org.website && <a className="link" href={org.website}>Website</a>}{org.contactEmail && <a className="link" href={`mailto:${org.contactEmail}`}>Contact</a>}</div>
      </footer>
    </div>
  );
}
