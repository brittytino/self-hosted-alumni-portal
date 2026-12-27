import { motion } from "framer-motion";
import { Check, Plus, Trash2 } from "lucide-react";
import { pollSchema } from "@shared/schemas";
import type { PollView } from "@shared/types";
import { FormDialog } from "@/components/ui/form-dialog";
import { Await, Button, Card, Confirm, Empty, PageHeader } from "@/components/ui/kit";
import { api } from "@/lib/api";
import { count, day } from "@/lib/format";
import { useAction, useApi, usePortal, useTitle } from "@/lib/hooks";
import { cn } from "@/lib/utils";

export default function Polls() {
  const { staff } = usePortal();
  const q = useApi<PollView[]>("/polls");
  const vote = useAction((v: { id: string; option: number }) => api.post(`/polls/${v.id}/vote`, { option: v.option }));
  const remove = useAction((id: string) => api.del(`/polls/${id}`), { done: "Poll deleted" });
  useTitle("Polls");
  return (
    <>
      <PageHeader title="Polls" sub="Results appear once you've voted. The portal never shows who chose what.">{staff && <FormDialog title="New poll" fields={[{ name: "question", label: "Question" }, { name: "options", label: "Options", type: "lines", hint: "One per line, two to ten" }, { name: "closesAt", label: "Closes (optional)", type: "datetime" }]} schema={pollSchema} submit="Open poll" done="Poll opened" onSubmit={(v) => api.post("/polls", v)}><Button><Plus />New poll</Button></FormDialog>}</PageHeader>
      <Await q={q}>{(d) => d.length ? <div className="grid items-start gap-4 lg:grid-cols-2">{d.map((p) => (
        <Card key={p.id}>
          <div className="mb-4 flex items-start justify-between gap-3"><h2 className="text-xl font-semibold">{p.question}</h2>{staff && <Confirm title="Delete this poll?" body="Its votes are deleted too." action="Delete" onConfirm={() => remove.mutate(p.id)}><Button look="ghost" size="sm" aria-label="Delete poll"><Trash2 /></Button></Confirm>}</div>
          <div className="space-y-2">{p.options.map((o, i) => {
            const n = p.counts?.[i] ?? 0, share = p.total ? Math.round((n / p.total) * 100) : 0, mine = p.myVote === i;
            return (
              <button key={i} type="button" disabled={p.closed || vote.isPending} aria-pressed={mine} onClick={() => vote.mutate({ id: p.id, option: i })} className={cn("relative flex min-h-11 w-full items-center justify-between gap-3 overflow-hidden rounded-md border px-3.5 py-2 text-left font-medium transition-colors", mine ? "border-primary" : "border-input/60 enabled:hover:border-foreground/50")}>
                {p.counts && <motion.span aria-hidden className={cn("absolute inset-y-0 left-0", mine ? "bg-primary/25" : "bg-primary/10")} initial={{ width: 0 }} animate={{ width: `${share}%` }} transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }} />}
                <span className="relative flex items-center gap-2">{mine && <Check className="size-4 text-primary" />}{o}</span>{p.counts && <span className="relative tabular-nums">{share}%</span>}
              </button>
            );
          })}</div>
          <p className="mt-4 text-sm text-muted-foreground">{count(p.total, "vote")}{p.closed ? ". Closed" : p.closesAt ? `. Closes ${day(p.closesAt)}` : ""}{p.myVote !== null && !p.closed && ". You can change your vote"}</p>
        </Card>
      ))}</div> : <Empty title="No polls open" body="When the organisers want your opinion, you'll find it here." />}</Await>
    </>
  );
}
