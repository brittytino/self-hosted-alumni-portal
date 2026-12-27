import { useState } from "react";
import { Search } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import type { MemberCard } from "@shared/types";
import { MemberTile } from "@/components/MemberTile";
import { Await, Button, Empty, Input, Item, List, PageHeader, Select } from "@/components/ui/kit";
import { count } from "@/lib/format";
import { useApi, useDebounced, usePortal, useTitle } from "@/lib/hooks";

interface Result { total: number; page: number; pages: number; members: MemberCard[]; facets: { cities: string[]; industries: string[]; cohorts: number[] } }
export default function Members() {
  const { org } = usePortal();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const term = useDebounced(q);
  const set = (k: string, v: string) => setParams((p) => { if (v) p.set(k, v); else p.delete(k); if (k !== "page") p.delete("page"); return p; }, { replace: true });
  const query = new URLSearchParams(params);
  if (term) query.set("q", term); else query.delete("q");
  const res = useApi<Result>(`/members?${query}`);
  const f = res.data?.facets;
  const filters: [string, string, readonly (string | number)[]][] = [["cohort", org.terms.cohort, f?.cohorts ?? []], ["unit", org.terms.unit, org.units], ["city", "City", f?.cities ?? []], ["industry", "Industry", f?.industries ?? []]];
  const active = [...params.keys()].some((k) => k !== "page") || !!q;
  useTitle("Directory");
  return (
    <>
      <PageHeader title="Directory" sub={res.data && `${count(res.data.total, org.terms.member, org.terms.members)}${active ? " match" + (res.data.total === 1 ? "es" : "") : ""}`} />
      <div className="mb-6 grid grid-cols-2 gap-2 md:grid-cols-[2fr_repeat(5,1fr)]">
        <div className="relative col-span-2 md:col-span-1"><Search className="absolute left-3 top-3 size-4 text-muted-foreground" /><Input type="search" aria-label="Search members" placeholder="Name, company, skill" className="pl-9" value={q} onChange={(e) => { setQ(e.target.value); if (params.has("page")) set("page", ""); }} /></div>
        {filters.map(([k, label, opts]) => <Select key={k} aria-label={label} value={params.get(k) ?? ""} onChange={(e) => set(k, e.target.value)}><option value="">{label}</option>{opts.map((o) => <option key={o} value={o}>{o}</option>)}</Select>)}
        <Select aria-label="Open to" value={params.get("open") ?? ""} onChange={(e) => set("open", e.target.value)}><option value="">Open to</option><option value="mentoring">Mentoring</option><option value="hiring">Hiring</option><option value="work">New work</option><option value="volunteering">Volunteering</option></Select>
      </div>
      <Await q={res}>{(d) => d.members.length ? <>
        <List key={`${query}`} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{d.members.map((m) => <Item key={m.id}><MemberTile m={m} /></Item>)}</List>
        {d.pages > 1 && <nav aria-label="Pages" className="mt-8 flex items-center justify-center gap-4"><Button look="outline" disabled={d.page <= 1} onClick={() => { set("page", String(d.page - 1)); scrollTo(0, 0); }}>Previous</Button><span>Page {d.page} of {d.pages}</span><Button look="outline" disabled={d.page >= d.pages} onClick={() => { set("page", String(d.page + 1)); scrollTo(0, 0); }}>Next</Button></nav>}
      </> : <Empty title="No one matches" body="Try fewer filters or a shorter search."><Button look="outline" onClick={() => { setQ(""); setParams({}); }}>Clear filters</Button></Empty>}</Await>
    </>
  );
}
