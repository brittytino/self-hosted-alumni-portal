import { useState } from "react";
import { CheckCircle2, Plus } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { questionSchema } from "@shared/schemas";
import type { QuestionView } from "@shared/types";
import { FormDialog } from "@/components/ui/form-dialog";
import { Await, Badge, Button, Card, Empty, Input, Item, List, PageHeader, Tabs } from "@/components/ui/kit";
import { api } from "@/lib/api";
import { ago, count } from "@/lib/format";
import { useApi, useDebounced, useTitle } from "@/lib/hooks";

export default function Forum() {
  const [sort, setSort] = useState<"new" | "top" | "unanswered">("new");
  const [q, setQ] = useState("");
  const [tag, setTag] = useState("");
  const go = useNavigate();
  const res = useApi<{ questions: QuestionView[]; tags: string[] }>(`/questions?${new URLSearchParams({ sort, tag, q: useDebounced(q) })}`);
  useTitle("Questions");
  return (
    <>
      <PageHeader title="Questions" sub="Ask once. The best answer stays at the top."><FormDialog title="Ask a question" fields={[{ name: "title", label: "Your question", placeholder: "How did you…?" }, { name: "body", label: "Details", type: "area", hint: "What have you tried or considered so far?" }, { name: "tags", label: "Tags", type: "tags", placeholder: "careers, higher studies" }]} schema={questionSchema} submit="Post question" onSubmit={(v) => api.post<QuestionView>("/questions", v)} then={(x) => go(`/forum/${x.id}`)}><Button><Plus />Ask a question</Button></FormDialog></PageHeader>
      <Tabs label="Sort" value={sort} onChange={setSort} items={[{ id: "new", label: "Newest" }, { id: "top", label: "Most useful" }, { id: "unanswered", label: "Unanswered" }]} />
      <Input type="search" aria-label="Search questions" placeholder="Search questions" className="mb-3" value={q} onChange={(e) => setQ(e.target.value)} />
      <Await q={res}>{(d) => <>
        <div className="mb-5 flex flex-wrap gap-1.5" role="group" aria-label="Tags">{d.tags.map((t) => <button key={t} type="button" aria-pressed={tag === t} onClick={() => setTag(tag === t ? "" : t)} className="rounded-full"><Badge tone={tag === t ? "primary" : "plain"} className="px-3 py-1">{t}</Badge></button>)}</div>
        {d.questions.length ? <List key={sort + tag} className="space-y-4">{d.questions.map((x) => (
          <Item key={x.id}><Card>
            <h2 className="text-xl font-semibold"><Link className="hover:underline" to={`/forum/${x.id}`}>{x.title}</Link></h2>
            <p className="mt-1 line-clamp-2 text-muted-foreground">{x.body}</p>
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm"><span className={x.acceptedId ? "flex items-center gap-1 font-semibold text-primary" : "font-semibold"}>{x.acceptedId && <CheckCircle2 className="size-4" />}{count(x.answers.length, "answer")}</span><span>{count(x.votes, "vote")}</span><span className="text-muted-foreground">{x.author.name}, {ago(x.createdAt)}</span><span className="flex gap-1.5">{x.tags.map((t) => <Badge key={t}>{t}</Badge>)}</span></div>
          </Card></Item>
        ))}</List> : <Empty title="No questions here" body="If you're wondering about something, someone else is too." />}
      </>}</Await>
    </>
  );
}
