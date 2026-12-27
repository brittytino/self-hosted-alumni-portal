import { useState } from "react";
import { Download, Printer } from "lucide-react";
import type { EngagementReport } from "@shared/types";
import { Await, Button, Card, Field, Input } from "@/components/ui/kit";
import { cap, day, money, save, toCsv } from "@/lib/format";
import { useApi, usePortal, useTitle } from "@/lib/hooks";

/** Academic years start in June; before that, last year's is still running. */
function year() { const d = new Date(); const y = d.getMonth() >= 5 ? d.getFullYear() : d.getFullYear() - 1; return [`${y}-06-01`, `${y + 1}-05-31`]; }
export default function Engagement() {
  const { org } = usePortal();
  const [[from, to], setRange] = useState(year);
  const q = useApi<EngagementReport>(from && to && from <= to ? `/admin/engagement?from=${from}&to=${to}` : null);
  const cash = (n: number) => money(n, org.currency);
  const csv = (r: EngagementReport) => save(`engagement-${r.from}-to-${r.to}.csv`, toCsv([
    [org.name], ["From", r.from, "To", r.to], [], ["Members in total", r.totalMembers], ["New members", r.newMembers], ["Mentorships started", r.mentorshipsStarted], ["Jobs posted", r.jobsPosted], ["Members hired", r.hires], ["Stories published", r.stories], [],
    ["Event", "Date", "Kind", "Format", "Registered", "Attended"], ...r.events.map((e) => [e.title, e.date, e.category, e.mode, e.registered, e.attended]), [],
    ["Campaign", `Pledged (${r.currency})`, `Received (${r.currency})`, "Contributions received"], ...r.contributions.map((c) => [c.campaign, c.pledged, c.received, c.donors]),
  ]), "text/csv");
  const th = "py-2 pr-4 text-left font-semibold", td = "py-2 pr-4 align-top";
  useTitle("Annual figures");
  return (
    <>
      <div className="no-print mb-6 flex flex-wrap items-end gap-3">
        <Field label="From">{(p) => <Input {...p} type="date" value={from} onChange={(e) => setRange([e.target.value, to])} />}</Field><Field label="To">{(p) => <Input {...p} type="date" value={to} onChange={(e) => setRange([from, e.target.value])} />}</Field>
        <div className="ml-auto flex gap-2"><Button look="outline" onClick={() => print()}><Printer />Print</Button><Button disabled={!q.data} onClick={() => q.data && csv(q.data)}><Download />Download CSV</Button></div>
      </div>
      <p className="no-print mb-5 max-w-[70ch] text-muted-foreground">The numbers an annual report or accreditation file usually asks for, such as NAAC criterion 5.4 in India. Attendance counts people checked in at the event.</p>
      <Await q={q}>{(r) => (
        <Card className="space-y-8 sm:p-8">
          <div><h2 className="text-2xl font-bold">{org.name}: engagement</h2><p className="text-muted-foreground">{day(r.from)} to {day(r.to)}</p></div>
          <dl className="grid grid-cols-2 gap-5 sm:grid-cols-3">{([["Members in total", r.totalMembers], ["New members", r.newMembers], ["Mentorships started", r.mentorshipsStarted], ["Jobs posted", r.jobsPosted], ["Members hired", r.hires], ["Stories published", r.stories]] as const).map(([l, n]) => <div key={l} className="flex flex-col-reverse justify-end"><dt className="text-sm text-muted-foreground">{l}</dt><dd className="font-display text-3xl font-bold">{n}</dd></div>)}</dl>
          <section tabIndex={0} aria-label="Events" className="overflow-x-auto"><h3 className="mb-2 text-lg font-semibold">Events</h3>{r.events.length ? <table className="w-full min-w-[32rem]"><thead><tr className="border-b">{["Event", "Date", "Kind", "Registered", "Attended"].map((h) => <th key={h} scope="col" className={th}>{h}</th>)}</tr></thead><tbody className="divide-y">{r.events.map((e, i) => <tr key={i}><td className={td}>{e.title}</td><td className={`${td} whitespace-nowrap`}>{day(e.date)}</td><td className={td}>{cap(e.category)}</td><td className={`${td} tabular-nums`}>{e.registered}</td><td className={`${td} tabular-nums`}>{e.attended}</td></tr>)}</tbody></table> : <p className="text-muted-foreground">No events in these dates.</p>}</section>
          <section tabIndex={0} aria-label="Contributions" className="overflow-x-auto"><h3 className="mb-2 text-lg font-semibold">Contributions</h3>{r.contributions.length ? <table className="w-full min-w-[28rem]"><thead><tr className="border-b">{["Campaign", "Pledged", "Received", "Contributions"].map((h) => <th key={h} scope="col" className={th}>{h}</th>)}</tr></thead><tbody className="divide-y">{r.contributions.map((c, i) => <tr key={i}><td className={td}>{c.campaign}</td><td className={`${td} tabular-nums`}>{cash(c.pledged)}</td><td className={`${td} tabular-nums`}>{cash(c.received)}</td><td className={`${td} tabular-nums`}>{c.donors}</td></tr>)}</tbody></table> : <p className="text-muted-foreground">No contributions in these dates.</p>}</section>
        </Card>
      )}</Await>
    </>
  );
}
