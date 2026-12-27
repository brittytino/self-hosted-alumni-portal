import { useState } from "react";
import { motion } from "framer-motion";
import { ArrowBigUp, CheckCircle2, Trash2 } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import type { QuestionView } from "@shared/types";
import { ReportButton } from "@/components/Report";
import { Await, Badge, Button, Card, Confirm, PersonRow, Textarea } from "@/components/ui/kit";
import { api } from "@/lib/api";
import { ago, count } from "@/lib/format";
import { useAction, useApi, useTitle } from "@/lib/hooks";
import { cn } from "@/lib/utils";

const Vote = ({ n, on, onClick }: { n: number; on: boolean; onClick: () => void }) => (
  <button type="button" aria-pressed={on} aria-label={`Useful, ${count(n, "vote")}`} onClick={onClick} className={cn("grid h-14 w-12 shrink-0 place-content-center justify-items-center rounded-md border font-bold leading-none transition-colors", on ? "border-primary bg-primary/10 text-primary" : "border-input/60 hover:border-foreground/50")}><ArrowBigUp className={cn("size-6", on && "fill-current")} />{n}</button>
);
export default function Question() {
  const { id } = useParams();
  const go = useNavigate();
  const q = useApi<QuestionView>(`/questions/${id}`);
  const [text, setText] = useState("");
  const act = useAction((path: string) => api.post(`/questions/${id}/${path}`));
  const reply = useAction(() => api.post(`/questions/${id}/answers`, { body: text }), { then: () => setText("") });
  const removeAnswer = useAction((a: string) => api.del(`/questions/${id}/answers/${a}`), { done: "Answer deleted" });
  const remove = useAction(() => api.del(`/questions/${id}`), { done: "Question deleted", then: () => go("/forum") });
  useTitle(q.data?.title ?? "Question");
  return (
    <Await q={q}>{(x) => (
      <div className="mx-auto max-w-3xl">
        <div className="flex gap-4"><Vote n={x.votes} on={x.voted} onClick={() => act.mutate("vote")} /><div className="min-w-0"><h1 className="text-3xl font-bold sm:text-4xl">{x.title}</h1><p className="prose-text mt-4 text-lg">{x.body}</p><div className="mt-4 flex flex-wrap gap-1.5">{x.tags.map((t) => <Badge key={t}>{t}</Badge>)}</div></div></div>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-b pb-5"><PersonRow person={x.author} sub={`Asked ${ago(x.createdAt)}`} />{x.canEdit ? <Confirm title="Delete this question?" body="All its answers are deleted too." action="Delete question" onConfirm={() => remove.mutate()}><Button look="ghost" size="sm"><Trash2 />Delete</Button></Confirm> : <ReportButton target="questions" id={x.id} />}</div>
        <h2 className="mb-4 mt-7 text-2xl font-semibold">{count(x.answers.length, "answer")}</h2>
        <div className="space-y-4">{x.answers.map((a) => (
          <motion.div layout="position" key={a.id}><Card className={cn("flex gap-4", a.id === x.acceptedId && "border-primary")}>
            <Vote n={a.votes} on={a.voted} onClick={() => act.mutate(`answers/${a.id}/vote`)} />
            <div className="min-w-0 flex-1">
              {a.id === x.acceptedId && <p className="mb-2 flex items-center gap-1.5 font-semibold text-primary"><CheckCircle2 className="size-5" />Accepted by {x.mine ? "you" : x.author.name}</p>}
              <p className="prose-text">{a.body}</p>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2"><PersonRow person={a.author} size={32} sub={ago(a.at)} /><div className="flex">{x.mine && <Button look="ghost" size="sm" onClick={() => act.mutate(`answers/${a.id}/accept`)}>{a.id === x.acceptedId ? "Undo accept" : "Accept answer"}</Button>}{a.mine && <Confirm title="Delete this answer?" body="This can't be undone." action="Delete" onConfirm={() => removeAnswer.mutate(a.id)}><Button look="ghost" size="sm" aria-label="Delete answer"><Trash2 /></Button></Confirm>}</div></div>
            </div>
          </Card></motion.div>
        ))}</div>
        <form className="mt-6 space-y-3" onSubmit={(e) => { e.preventDefault(); if (text.trim()) reply.mutate(); }}><label htmlFor="answer" className="text-lg font-semibold">Your answer</label><Textarea id="answer" rows={5} maxLength={4000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Share what worked for you" /><Button type="submit" busy={reply.isPending} disabled={!text.trim()}>Post answer</Button></form>
      </div>
    )}</Await>
  );
}
