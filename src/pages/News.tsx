import { ArrowLeft, Pencil, Plus, Trash2 } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { newsSchema } from "@shared/schemas";
import type { NewsView } from "@shared/types";
import { FormDialog, type FormField } from "@/components/ui/form-dialog";
import { Await, Badge, Button, Confirm, Empty, Img, Item, List, PageHeader } from "@/components/ui/kit";
import { api } from "@/lib/api";
import { cap, day } from "@/lib/format";
import { useAction, useApi, usePortal, useTitle } from "@/lib/hooks";

const FIELDS: FormField[] = [
  { name: "title", label: "Headline" }, { name: "category", label: "Kind", type: "select", options: ["announcement", "story", "achievement", "newsletter"].map((value) => ({ value, label: cap(value) })) },
  { name: "summary", label: "Summary", hint: "One sentence, shown in the list and in notifications" }, { name: "body", label: "Text", type: "area" }, { name: "image", label: "Picture", type: "image" },
];
export default function News() {
  const { id } = useParams();
  return id ? <Story id={id} /> : <Index />;
}
function Index() {
  const { staff } = usePortal();
  const q = useApi<NewsView[]>("/news");
  useTitle("News");
  return (
    <>
      <PageHeader title="News" sub="Announcements, stories and good news worth passing on.">{staff && <FormDialog title="Publish news" fields={FIELDS} schema={newsSchema} initial={{ category: "announcement" }} submit="Publish" done="Published. Members were notified" onSubmit={(v) => api.post("/news", v)}><Button><Plus />Publish news</Button></FormDialog>}</PageHeader>
      <Await q={q}>{(d) => d.length ? <List className="divide-y border-y">{d.map((n, i) => (
        <Item key={n.id}><Link to={`/news/${n.id}`} className="group flex items-start justify-between gap-6 py-6">
          <div><div className="flex items-center gap-3 text-sm text-muted-foreground"><Badge>{cap(n.category)}</Badge>{day(n.createdAt)}</div><h2 className={`mt-3 font-bold leading-tight group-hover:underline ${i === 0 ? "text-3xl sm:text-5xl" : "text-2xl"}`}>{n.title}</h2><p className="mt-2 max-w-[60ch] text-lg text-muted-foreground">{n.summary}</p></div>
          {n.image && <Img id={n.image} className="aspect-[4/3] w-28 shrink-0 rounded-md sm:w-52" />}
        </Link></Item>
      ))}</List> : <Empty title="No news yet" body="Announcements and stories will appear here." />}</Await>
    </>
  );
}
function Story({ id }: { id: string }) {
  const { staff } = usePortal();
  const go = useNavigate();
  const q = useApi<NewsView>(`/news/${id}`);
  const remove = useAction(() => api.del(`/news/${id}`), { done: "Deleted", then: () => go("/news") });
  useTitle(q.data?.title ?? "News");
  return (
    <Await q={q}>{(n) => (
      <article className="mx-auto max-w-3xl">
        <Link to="/news" className="mb-6 inline-flex items-center gap-1.5 font-medium text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" />All news</Link>
        <h1 className="text-4xl font-bold leading-[1.05] sm:text-5xl">{n.title}</h1>
        {n.summary && <p className="mt-4 text-xl text-muted-foreground">{n.summary}</p>}
        <p className="mt-5 text-muted-foreground">{n.author.name}, {day(n.createdAt)}</p>
        {n.image && <Img id={n.image} className="mt-7 max-h-[30rem] w-full rounded-lg" />}
        <p className="prose-text mt-7 text-lg">{n.body}</p>
        {staff && <div className="mt-8 flex gap-2 border-t pt-5"><FormDialog title="Edit story" fields={FIELDS} schema={newsSchema} initial={{ ...n }} submit="Save changes" onSubmit={(v) => api.put(`/news/${id}`, v)}><Button look="outline"><Pencil />Edit</Button></FormDialog><Confirm title="Delete this story?" body="This can't be undone." action="Delete" onConfirm={() => remove.mutate()}><Button look="danger"><Trash2 />Delete</Button></Confirm></div>}
      </article>
    )}</Await>
  );
}
