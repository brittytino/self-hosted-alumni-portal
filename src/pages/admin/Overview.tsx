import { useState } from "react";
import { format } from "date-fns";
import { Link } from "react-router-dom";
import type { Overview as Data } from "@shared/types";
import { Await, Card } from "@/components/ui/kit";
import { count, money } from "@/lib/format";
import { useApi, usePortal, useTitle } from "@/lib/hooks";

/** One measure, one hue. Hovering or focusing a column shows its value; screen readers get a table. */
function Columns({ title, data, unit }: { title: string; data: { label: string; full: string; n: number }[]; unit: [string, string] }) {
  const [at, setAt] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.n));
  const peak = data.findIndex((d) => d.n === max);
  const every = Math.ceil(data.length / 12);
  const shown = at ?? (data.length ? peak : null);
  return (
    <Card>
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="mb-4 min-h-6 text-muted-foreground" aria-hidden>{shown !== null && `${data[shown].full}: ${count(data[shown].n, ...unit)}`}</p>
      <div aria-hidden className="flex h-40 gap-0.5 border-b border-foreground/25" onPointerLeave={() => setAt(null)}>
        {data.map((d, i) => <div key={d.full} onPointerEnter={() => setAt(i)} className="flex flex-1 items-end justify-center"><div className="w-full max-w-7 origin-bottom rounded-t bg-primary transition-opacity" style={{ height: d.n ? `max(3px, ${(d.n / max) * 100}%)` : 0, opacity: at === null || at === i ? 1 : 0.4 }} /></div>)}
      </div>
      <div aria-hidden className="mt-1.5 flex gap-0.5 text-xs text-muted-foreground">{data.map((d, i) => <span key={d.full} className="flex-1 overflow-visible whitespace-nowrap text-center">{i % every === 0 ? d.label : ""}</span>)}</div>
      <table className="sr-only"><caption>{title}</caption><tbody>{data.map((d) => <tr key={d.full}><th scope="row">{d.full}</th><td>{d.n}</td></tr>)}</tbody></table>
    </Card>
  );
}
function Bars({ title, data }: { title: string; data: { name: string; count: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.count));
  return (
    <Card><h2 className="mb-4 text-lg font-semibold">{title}</h2>
      {data.length ? <ul className="space-y-3">{data.map((d) => <li key={d.name}><div className="mb-1 flex justify-between gap-3 text-[0.95rem]"><span className="truncate">{d.name}</span><span className="font-semibold tabular-nums">{d.count}</span></div><div className="h-2 rounded-r bg-primary" style={{ width: `${(d.count / max) * 100}%` }} /></li>)}</ul> : <p className="text-muted-foreground">Fills in as members complete their profiles.</p>}
    </Card>
  );
}
export default function Overview() {
  const { org } = usePortal();
  const q = useApi<Data>("/admin/overview");
  useTitle("Administration");
  return (
    <Await q={q}>{(d) => {
      const { totals: t } = d;
      const stats: [string, string, string?][] = [["Members", t.members.toLocaleString()], ["Active in the last 30 days", t.active30.toLocaleString()], ["Upcoming events", String(t.events), "/events"], ["Open jobs", String(t.openJobs), "/jobs"], ["Active mentorships", String(t.mentorships)], ["Contributions received", money(t.received, org.currency), "/admin/pledges"]];
      return (
        <div className="space-y-5">
          {(t.pending > 0 || t.openReports > 0) && <Card className="flex flex-wrap gap-x-8 gap-y-2 border-transparent bg-marigold/25 font-semibold">{t.pending > 0 && <Link className="underline underline-offset-4" to="/admin/members?status=pending">{count(t.pending, "person", "people")} waiting for approval</Link>}{t.openReports > 0 && <Link className="underline underline-offset-4" to="/admin/reports">{count(t.openReports, "report")} to review</Link>}</Card>}
          <Card className="p-0"><dl className="grid grid-cols-2 lg:grid-cols-3">{stats.map(([label, n, to]) => <div key={label} className="flex flex-col-reverse justify-end p-5"><dt className="text-sm text-muted-foreground">{label}</dt><dd className="font-display text-2xl font-bold sm:text-3xl">{to ? <Link to={to} className="hover:underline">{n}</Link> : n}</dd></div>)}</dl></Card>
          <div className="grid gap-5 lg:grid-cols-2">
            <Columns title="New members by month" unit={["member", "members"]} data={d.joins.map((j) => ({ label: format(new Date(`${j.month}-01T00:00`), "MMM"), full: format(new Date(`${j.month}-01T00:00`), "MMMM yyyy"), n: j.count }))} />
            <Columns title={`Members by ${org.terms.cohort.toLowerCase()}`} unit={["member", "members"]} data={d.cohorts.map((c) => ({ label: `’${String(c.year).slice(2)}`, full: String(c.year), n: c.count }))} />
            <Bars title={`By ${org.terms.unit.toLowerCase()}`} data={d.units} /><Bars title="Where members work" data={d.employers} />
          </div>
        </div>
      );
    }}</Await>
  );
}
