import { format } from "date-fns";
import { Link } from "react-router-dom";
import type { Home as HomeData } from "@shared/types";
import { Composer, Feed } from "@/components/Feed";
import { ConnectButton } from "@/components/MemberTile";
import { Await, Button, Card, PageHeader, PersonRow } from "@/components/ui/kit";
import { useApi, useMe, usePortal, useTitle } from "@/lib/hooks";

const Side = ({ title, to, children }: { title: string; to: string; children: React.ReactNode }) => (
  <Card><div className="mb-3 flex items-baseline justify-between"><h2 className="text-lg font-semibold">{title}</h2><Link to={to} className="link text-sm">See all</Link></div>{children}</Card>
);
export default function Home() {
  const me = useMe();
  const { has } = usePortal();
  const q = useApi<HomeData>("/home");
  const hour = new Date().getHours();
  useTitle("Home");
  return (
    <>
      <PageHeader title={`Good ${hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening"}, ${me.name.split(" ")[0]}`} />
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-4">
          {has("feed") ? <><Composer prompt="Share news, ask for help, say hello" /><Feed empty="Write the first post. Tell people what you're up to." /></> : <Card><h2 className="text-xl font-semibold">Find someone you know</h2><p className="mb-4 mt-1 text-muted-foreground">Search the directory by name, company, city or skill.</p><Button asChild><Link to="/members">Open the directory</Link></Button></Card>}
        </div>
        <Await q={q} rows={2}>{(d) => (
          <div className="space-y-4">
            {d.completeness.done < d.completeness.total && (
              <Card>
                <h2 className="text-lg font-semibold">Finish your profile</h2>
                <div className="my-3 flex gap-1" role="img" aria-label={`${d.completeness.done} of ${d.completeness.total} done`}>{Array.from({ length: d.completeness.total }, (_, i) => <span key={i} className={`h-2 flex-1 rounded-full ${i < d.completeness.done ? "bg-primary" : "bg-muted"}`} />)}</div>
                <p className="mb-4 text-muted-foreground">Next: {d.completeness.missing[0].toLowerCase()}. Complete profiles are easier to find in search.</p>
                <Button asChild look="outline" size="sm"><Link to="/settings">Edit profile</Link></Button>
              </Card>
            )}
            {d.requests.length > 0 && <Side title="Wants to connect" to="/network"><div className="space-y-3">{d.requests.slice(0, 3).map((p) => <PersonRow key={p.id} person={p}><ConnectButton id={p.id} name={p.name} state="incoming" /></PersonRow>)}</div></Side>}
            {d.events.length > 0 && <Side title="Coming up" to="/events"><ul className="space-y-3">{d.events.map((e) => (
              <li key={e.id}><Link to={`/events/${e.id}`} className="group flex gap-3"><DateTile iso={e.startsAt} /><span className="min-w-0"><span className="line-clamp-2 font-semibold leading-snug group-hover:underline">{e.title}</span><span className="text-sm text-muted-foreground">{e.mine === "going" ? "You're going" : `${e.going} going`}</span></span></Link></li>
            ))}</ul></Side>}
            {d.jobs.length > 0 && <Side title="New jobs" to="/jobs"><ul className="space-y-3">{d.jobs.map((j) => <li key={j.id}><Link to={`/jobs/${j.id}`} className="font-semibold hover:underline">{j.title}</Link><p className="text-sm text-muted-foreground">{j.company}, posted by {j.author.name}</p></li>)}</ul></Side>}
            {d.suggestions.length > 0 && <Side title="People you may know" to="/members"><div className="space-y-3">{d.suggestions.map((p) => <PersonRow key={p.id} person={p} sub={`${p.unit} · ${p.cohort}`}><ConnectButton id={p.id} name={p.name} state={p.connection} /></PersonRow>)}</div></Side>}
          </div>
        )}</Await>
      </div>
    </>
  );
}
export const DateTile = ({ iso }: { iso: string }) => (
  <time dateTime={iso} className="grid size-12 shrink-0 place-content-center rounded-md bg-marigold/25 text-center leading-none"><span className="font-display text-xl font-bold">{format(new Date(iso), "d")}</span><span className="text-xs font-medium">{format(new Date(iso), "MMM")}</span></time>
);
