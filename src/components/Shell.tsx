import { Suspense, useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  BarChart3, Bell, Briefcase, CalendarDays, Contact, Handshake, HeartHandshake, Home, IdCard, LogOut, Menu, MessageCircle, MessagesSquare, Newspaper, Search, Settings, Store, Users, UsersRound, Vote, type LucideIcon,
} from "lucide-react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import type { ConversationView, Me, Module, Notice } from "@shared/types";
import { api } from "@/lib/api";
import { ago, cap } from "@/lib/format";
import { useAction, useApi, useDebounced, useMe, usePortal } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import { Brand, SourceLink, ThemeButton } from "./Brand";
import { Avatar, Button, Loading } from "./ui/kit";
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "./ui/command";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "./ui/dropdown-menu";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "./ui/sheet";

interface Entry { to: string; label: string; icon: LucideIcon; module?: Module }
const GROUPS: { title: string; items: Entry[] }[] = [
  { title: "People", items: [
    { to: "/home", label: "Home", icon: Home }, { to: "/members", label: "Directory", icon: Users }, { to: "/network", label: "Connections", icon: Contact },
    { to: "/messages", label: "Messages", icon: MessageCircle, module: "messages" }, { to: "/groups", label: "Groups", icon: UsersRound, module: "groups" },
  ] },
  { title: "Opportunities", items: [
    { to: "/jobs", label: "Jobs", icon: Briefcase, module: "jobs" }, { to: "/mentorship", label: "Mentorship", icon: Handshake, module: "mentorship" }, { to: "/businesses", label: "Businesses", icon: Store, module: "businesses" },
  ] },
  { title: "Community", items: [
    { to: "/events", label: "Events", icon: CalendarDays, module: "events" }, { to: "/news", label: "News", icon: Newspaper, module: "news" }, { to: "/forum", label: "Questions", icon: MessagesSquare, module: "forum" },
    { to: "/polls", label: "Polls", icon: Vote, module: "polls" }, { to: "/giving", label: "Giving", icon: HeartHandshake, module: "giving" },
  ] },
];

function useNav() {
  const { has, staff, admin } = usePortal();
  const groups = GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => !i.module || has(i.module)) })).filter((g) => g.items.length);
  if (staff) groups.push({ title: "Manage", items: [{ to: admin ? "/admin" : "/admin/reports", label: admin ? "Administration" : "Reports", icon: BarChart3 }] });
  return groups;
}

function Nav({ unread, onGo }: { unread: number; onGo?: () => void }) {
  return (
    <nav aria-label="Main" className="space-y-5">
      {useNav().map((g) => (
        <div key={g.title}>
          <h2 className="mb-1 px-3 font-sans text-sm font-medium tracking-normal text-muted-foreground">{g.title}</h2>
          {g.items.map((i) => (
            <NavLink key={i.to} to={i.to} onClick={onGo} className={({ isActive }) => cn("relative flex h-10 items-center gap-3 rounded-md px-3 font-medium transition-colors", isActive ? "text-primary" : "text-foreground/80 hover:bg-muted")}>
              {({ isActive }) => <>
                {isActive && <motion.span layoutId={onGo ? "nav-sheet" : "nav"} className="absolute inset-0 rounded-md bg-primary/10" transition={{ type: "spring", stiffness: 480, damping: 40 }} />}
                <i.icon className="relative size-[1.15rem]" /><span className="relative">{i.label}</span>
                {i.to === "/messages" && unread > 0 && <span className="relative ml-auto rounded-full bg-primary px-2 text-xs font-bold leading-5 text-primary-foreground">{unread}</span>}
              </>}
            </NavLink>
          ))}
        </div>
      ))}
    </nav>
  );
}

function Finder({ open, setOpen }: { open: boolean; setOpen: (o: boolean) => void }) {
  const [q, setQ] = useState("");
  const term = useDebounced(q.trim(), 180);
  const { data } = useApi<{ type: string; label: string; hint: string; link: string }[]>(open && term.length > 1 ? `/search?q=${encodeURIComponent(term)}` : null);
  const go = useNavigate();
  const pages = useNav().flatMap((g) => g.items).filter((i) => i.label.toLowerCase().includes(q.trim().toLowerCase()));
  const hits = term.length > 1 && q.trim() ? data ?? [] : [];
  const pick = (to: string) => { setOpen(false); setQ(""); go(to); };
  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <CommandInput value={q} onValueChange={setQ} placeholder="Search people, events, jobs, questions…" />
      <CommandList>
        <CommandEmpty>Nothing matches “{q}”.</CommandEmpty>
        {[...new Set(hits.map((h) => h.type))].map((type) => (
          <CommandGroup key={type} heading={type}>{hits.filter((h) => h.type === type).map((h) => <CommandItem key={h.link} value={`${h.link} ${h.label}`} onSelect={() => pick(h.link)}><span className="font-medium">{h.label}</span><span className="ml-auto pl-4 text-sm text-muted-foreground">{h.hint}</span></CommandItem>)}</CommandGroup>
        ))}
        {pages.length > 0 && <CommandGroup heading="Go to">{pages.map((p) => <CommandItem key={p.to} value={p.to} onSelect={() => pick(p.to)}><p.icon className="mr-2 size-4" />{p.label}</CommandItem>)}</CommandGroup>}
      </CommandList>
    </CommandDialog>
  );
}

function Notices() {
  const { data = [] } = useApi<Notice[]>("/notices", { every: 30_000 });
  const read = useAction(() => api.post("/notices/read"), { quiet: true });
  const go = useNavigate();
  const fresh = data.filter((n) => !n.read).length;
  return (
    <DropdownMenu onOpenChange={(o) => { if (!o && fresh) read.mutate(); }}>
      <DropdownMenuTrigger asChild><Button look="ghost" size="icon" className="relative" aria-label={fresh ? `Notifications, ${fresh} new` : "Notifications"}><Bell />{fresh > 0 && <span className="absolute right-1.5 top-1.5 grid h-[1.1rem] min-w-[1.1rem] place-items-center rounded-full bg-destructive px-1 text-[0.7rem] font-bold leading-none text-card">{fresh}</span>}</Button></DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-h-[70dvh] w-[min(24rem,calc(100vw-2rem))] overflow-y-auto p-1.5">
        {!data.length && <p className="px-3 py-8 text-center text-muted-foreground">You're all caught up.</p>}
        {data.map((n) => (
          <DropdownMenuItem key={n.id} className="cursor-pointer items-start gap-3 rounded-md px-3 py-2.5" onSelect={() => go(n.link)}>
            <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.read ? "bg-transparent" : "bg-primary")} />
            <span className="min-w-0"><span className="block font-semibold">{n.title}</span><span className="line-clamp-2 text-sm text-muted-foreground">{n.body}</span><span className="text-xs text-muted-foreground">{ago(n.createdAt)}</span></span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const useLogout = () => { const { setMe } = usePortal(); const go = useNavigate(); return useAction(() => api.post("/auth/logout"), { then: () => { go("/"); setMe(null); } }); };

function Waiting() {
  const { org } = usePortal();
  const logout = useLogout();
  return (
    <main className="mx-auto grid min-h-dvh max-w-lg content-center gap-6 p-6">
      <Brand />
      <div><h1 className="text-4xl font-bold">You're on the list</h1><p className="mt-3 text-lg text-muted-foreground">An administrator checks each new member before they can see the directory. This page lets you in as soon as they approve you.</p></div>
      {org.contactEmail && <p>Questions? Write to <a className="link" href={`mailto:${org.contactEmail}`}>{org.contactEmail}</a>.</p>}
      <div><Button look="outline" onClick={() => logout.mutate()}>Sign out</Button></div>
    </main>
  );
}

export default function Shell() {
  const me = useMe();
  return me.status === "pending" ? <PendingPoll /> : <Frame />;
}
/** Someone waiting for approval is let in without needing to refresh. */
function PendingPoll() {
  const { setMe } = usePortal();
  useEffect(() => {
    const t = setInterval(async () => { const next = await api.get<Me>("/me").catch(() => null); if (next && next.status === "active") setMe(next); }, 15_000);
    return () => clearInterval(t);
  }, [setMe]);
  return <Waiting />;
}

function Frame() {
  const me = useMe();
  const { has, demo } = usePortal();
  const [find, setFind] = useState(false);
  const [menu, setMenu] = useState(false);
  const { pathname } = useLocation();
  const go = useNavigate();
  const logout = useLogout();
  const { data: chats = [] } = useApi<ConversationView[]>(has("messages") ? "/conversations" : null, { every: 20_000 });
  const unread = chats.filter((c) => c.unread).length;
  const section = `/${pathname.split("/")[1]}`;

  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setFind((x) => !x); } };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, []);

  const tabs = [GROUPS[0].items[0], GROUPS[0].items[1], ...[GROUPS[2].items[0], GROUPS[0].items[3], GROUPS[1].items[0]].filter((i) => has(i.module!)).slice(0, 2)];
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15.5rem_1fr]">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-card focus:px-4 focus:py-2">Skip to content</a>
      <aside className="no-print sticky top-0 hidden h-dvh flex-col gap-7 overflow-y-auto border-r bg-card px-3 py-5 lg:flex">
        <Brand to="/home" className="px-3 [&_span]:line-clamp-2 [&_span]:whitespace-normal" /><Nav unread={unread} /><SourceLink className="mt-auto px-3 !text-xs" />
      </aside>
      <div className="min-w-0">
        <header className="no-print sticky top-0 z-30 flex h-16 items-center gap-1 border-b bg-background/85 px-4 backdrop-blur-md sm:px-6">
          <Brand to="/home" className="mr-2 lg:hidden max-sm:[&_span]:sr-only" />
          <button type="button" onClick={() => setFind(true)} className="flex h-10 min-w-0 flex-1 items-center gap-2.5 rounded-md border border-input/60 bg-card px-3 text-left text-muted-foreground transition-colors hover:border-foreground/50 sm:max-w-md">
            <Search className="size-4 shrink-0" /><span className="truncate">Search everything</span><kbd className="ml-auto hidden rounded border bg-muted px-1.5 font-sans text-xs sm:block">Ctrl K</kbd>
          </button>
          <div className="ml-auto flex items-center">
            <ThemeButton /><Notices />
            <DropdownMenu>
              <DropdownMenuTrigger className="ml-1 rounded-full" aria-label="Your account"><Avatar person={me} size={36} /></DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <div className="px-2 py-1.5"><div className="font-semibold">{me.name}</div><div className="truncate text-sm text-muted-foreground">{me.role === "member" ? `${me.unit} · ${me.cohort}` : cap(me.role)}</div></div>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => go(`/members/${me.id}`)}><Contact className="mr-2 size-4" />Your profile</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => go("/card")}><IdCard className="mr-2 size-4" />Member card</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => go("/settings")}><Settings className="mr-2 size-4" />Settings</DropdownMenuItem>
                {demo && <DropdownMenuItem onSelect={() => void import("../demo").then((m) => m.resetDemo())}>Reset the demo</DropdownMenuItem>}
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => logout.mutate()}><LogOut className="mr-2 size-4" />Sign out</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        <main id="main" tabIndex={-1} className="mx-auto max-w-6xl px-4 pb-28 pt-7 outline-none sm:px-6 lg:pb-14">
          <Suspense fallback={<Loading />}>
            <motion.div key={section} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28, ease: [0.2, 0.8, 0.2, 1] }}><Outlet /></motion.div>
          </Suspense>
        </main>
      </div>
      <Finder open={find} setOpen={setFind} />
      <nav aria-label="Quick" className="no-print fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t bg-card pb-[env(safe-area-inset-bottom)] lg:hidden">
        {tabs.map((i) => (
          <NavLink key={i.to} to={i.to} className={({ isActive }) => cn("relative grid h-[3.75rem] place-content-center justify-items-center gap-0.5 text-xs font-medium", isActive ? "text-primary" : "text-muted-foreground")}><i.icon className="size-5" />{i.label}{i.to === "/messages" && unread > 0 && <span className="absolute left-1/2 top-2 ml-2 size-2.5 rounded-full bg-destructive" />}</NavLink>
        ))}
        <Sheet open={menu} onOpenChange={setMenu}>
          <SheetTrigger className="col-start-5 grid h-[3.75rem] place-content-center justify-items-center gap-0.5 text-xs font-medium text-muted-foreground"><Menu className="size-5" />More</SheetTrigger>
          <SheetContent side="right" aria-describedby={undefined} className="w-[17rem] overflow-y-auto px-3"><SheetTitle className="mb-5 px-3">{usePortal().org.name}</SheetTitle><Nav unread={unread} onGo={() => setMenu(false)} /><SourceLink className="mt-8 px-3" /></SheetContent>
        </Sheet>
      </nav>
    </div>
  );
}
