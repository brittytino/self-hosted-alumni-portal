import { Suspense, lazy, useCallback, useEffect, useMemo, type ReactNode } from "react";
import { QueryCache, QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { MotionConfig } from "framer-motion";
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { Toaster } from "sonner";
import type { Me, Module, OrgInfo } from "@shared/types";
import { ApiError, api } from "@/lib/api";
import { PortalContext, usePortal, type Portal } from "@/lib/hooks";
import { applyAccent } from "@/lib/theme";
import { Button, Empty, Loading } from "@/components/ui/kit";
import Shell from "@/components/Shell";
import Landing from "@/pages/Landing";

const Auth = lazy(() => import("@/pages/Auth"));
const Setup = lazy(() => import("@/pages/Setup"));
const Home = lazy(() => import("@/pages/Home"));
const Members = lazy(() => import("@/pages/Members"));
const Member = lazy(() => import("@/pages/Member"));
const Network = lazy(() => import("@/pages/Network"));
const Events = lazy(() => import("@/pages/Events"));
const Event = lazy(() => import("@/pages/Event"));
const Jobs = lazy(() => import("@/pages/Jobs"));
const Job = lazy(() => import("@/pages/Job"));
const Mentorship = lazy(() => import("@/pages/Mentorship"));
const Groups = lazy(() => import("@/pages/Groups"));
const Group = lazy(() => import("@/pages/Group"));
const Messages = lazy(() => import("@/pages/Messages"));
const Forum = lazy(() => import("@/pages/Forum"));
const Question = lazy(() => import("@/pages/Question"));
const News = lazy(() => import("@/pages/News"));
const Giving = lazy(() => import("@/pages/Giving"));
const Polls = lazy(() => import("@/pages/Polls"));
const Businesses = lazy(() => import("@/pages/Businesses"));
const MemberCard = lazy(() => import("@/pages/MemberCard"));
const Verify = lazy(() => import("@/pages/Verify"));
const Settings = lazy(() => import("@/pages/Settings"));
const Admin = lazy(() => import("@/pages/admin"));

const stale = (e: unknown) => e instanceof ApiError && e.status === 401;
const client = new QueryClient({
  // A session that ended elsewhere sends the person back to sign in, not to a wall of errors.
  queryCache: new QueryCache({ onError: (e, q) => { if (stale(e) && q.queryKey[0] !== "me") client.setQueryData(["me"], null); } }),
  defaultOptions: { queries: { staleTime: 10_000, retry: (n, e) => n < 2 && !(e instanceof ApiError && e.status >= 400 && e.status < 500) } },
});

function Provider({ children }: { children: ReactNode }) {
  const org = useQuery({ queryKey: ["org"], queryFn: () => api.get<OrgInfo>("/org"), staleTime: 60_000 });
  const me = useQuery({ queryKey: ["me"], queryFn: () => api.get<Me>("/me").catch((e) => { if (stale(e)) return null; throw e; }), staleTime: 60_000 });
  const accent = org.data?.org.accent;
  useEffect(() => { if (accent) applyAccent(accent); }, [accent]);
  const setMe = useCallback((next: Me | null) => {
    // Nothing cached for one person may be shown to the next.
    client.removeQueries({ predicate: (q) => q.queryKey[0] !== "org" && q.queryKey[0] !== "me" });
    client.setQueryData(["me"], next);
    void client.invalidateQueries({ queryKey: ["org"] });
  }, []);
  const value = useMemo<Portal | null>(() => org.data && me.data !== undefined ? {
    ...org.data, me: me.data, setMe, has: (m: Module) => org.data.org.modules.includes(m),
    staff: !!me.data && me.data.role !== "member", admin: me.data?.role === "admin",
  } : null, [org.data, me.data, setMe]);
  const error = org.error ?? me.error;
  if (!value) return error
    ? <main className="mx-auto max-w-lg p-8"><Empty title="The portal isn't answering" body={error.message}><Button onClick={() => { void org.refetch(); void me.refetch(); }}>Try again</Button></Empty></main>
    : <div className="min-h-dvh" role="status" aria-label="Loading" />;
  return <PortalContext.Provider value={value}>{children}</PortalContext.Provider>;
}

function Wall() {
  const { me, needsSetup } = usePortal();
  const at = useLocation();
  if (needsSetup) return <Navigate to="/setup" replace />;
  if (!me) return <Navigate to="/login" state={{ from: at.pathname + at.search }} replace />;
  return <Shell />;
}
const On = ({ module }: { module: Module }) => (usePortal().has(module) ? <Outlet /> : <Missing />);
const Missing = () => <main className="mx-auto max-w-xl px-4 py-24"><Empty title="There's nothing at this address" body="The page may have been moved, or this section may be turned off."><Button asChild><a href="/">Go to the start</a></Button></Empty></main>;

export default function App() {
  return (
    <QueryClientProvider client={client}>
      <MotionConfig reducedMotion="user">
        <Provider>
          <BrowserRouter>
            <Suspense fallback={<Loading className="mx-auto max-w-3xl p-8" />}>
              <Routes>
                <Route path="/" element={<Landing />} />
                {(["login", "register", "forgot", "reset"] as const).map((v) => <Route key={v} path={`/${v}`} element={<Auth key={v} view={v} />} />)}
                <Route path="/setup" element={<Setup />} />
                <Route path="/verify/:id" element={<Verify />} />
                <Route element={<Wall />}>
                  <Route path="/home" element={<Home />} />
                  <Route path="/members" element={<Members />} />
                  <Route path="/members/:id" element={<Member />} />
                  <Route path="/network" element={<Network />} />
                  <Route path="/card" element={<MemberCard />} />
                  <Route path="/settings" element={<Settings />} />
                  <Route path="/admin/*" element={<Admin />} />
                  <Route element={<On module="events" />}><Route path="/events" element={<Events />} /><Route path="/events/:id" element={<Event />} /></Route>
                  <Route element={<On module="jobs" />}><Route path="/jobs" element={<Jobs />} /><Route path="/jobs/:id" element={<Job />} /></Route>
                  <Route element={<On module="mentorship" />}><Route path="/mentorship" element={<Mentorship />} /></Route>
                  <Route element={<On module="groups" />}><Route path="/groups" element={<Groups />} /><Route path="/groups/:id" element={<Group />} /></Route>
                  <Route element={<On module="messages" />}><Route path="/messages/:id?" element={<Messages />} /></Route>
                  <Route element={<On module="forum" />}><Route path="/forum" element={<Forum />} /><Route path="/forum/:id" element={<Question />} /></Route>
                  <Route element={<On module="news" />}><Route path="/news/:id?" element={<News />} /></Route>
                  <Route element={<On module="giving" />}><Route path="/giving" element={<Giving />} /></Route>
                  <Route element={<On module="polls" />}><Route path="/polls" element={<Polls />} /></Route>
                  <Route element={<On module="businesses" />}><Route path="/businesses" element={<Businesses />} /></Route>
                </Route>
                <Route path="*" element={<Missing />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </Provider>
      </MotionConfig>
      <Toaster position="top-center" toastOptions={{ style: { background: "hsl(var(--card))", color: "hsl(var(--foreground))", border: "1px solid hsl(var(--border))", fontFamily: "inherit", fontSize: "0.95rem" } }} />
    </QueryClientProvider>
  );
}
