import { useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { Heart, MessageCircle, Pin, Trash2, X } from "lucide-react";
import { Link } from "react-router-dom";
import type { PostView } from "@shared/types";
import { api } from "@/lib/api";
import { ago, count } from "@/lib/format";
import { useAction, useMe, usePortal } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import { ReportButton } from "./Report";
import { Avatar, Await, Button, Card, Confirm, Empty, ImagePicker, Img, Input, PersonRow, Textarea } from "./ui/kit";

interface Page { posts: PostView[]; next: string | null }

export function Composer({ groupId = null, prompt }: { groupId?: string | null; prompt: string }) {
  const me = useMe();
  const [body, setBody] = useState("");
  const [image, setImage] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const post = useAction(() => api.post("/posts", { body, image, groupId }), { then: () => { setBody(""); setImage(null); setOpen(false); } });
  return (
    <Card>
      <form className="flex gap-3" onSubmit={(e) => { e.preventDefault(); if (body.trim()) post.mutate(); }}>
        <Avatar person={me} />
        <div className="min-w-0 flex-1 space-y-3">
          <Textarea aria-label="Write a post" rows={open ? 4 : 1} value={body} maxLength={4000} placeholder={prompt} onFocus={() => setOpen(true)} onChange={(e) => setBody(e.target.value)} />
          {open && <div className="flex flex-wrap items-center justify-between gap-3"><ImagePicker value={image} onChange={setImage} /><Button type="submit" busy={post.isPending} disabled={!body.trim()}>Post</Button></div>}
        </div>
      </form>
    </Card>
  );
}

export function Post({ p }: { p: PostView }) {
  const { staff } = usePortal();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  // The heart fills on tap; the count follows once the server agrees.
  const [liked, setLiked] = useState<boolean | null>(null);
  const like = useAction(() => api.post(`/posts/${p.id}/like`), { then: () => setLiked(null) });
  const comment = useAction(() => api.post(`/posts/${p.id}/comments`, { body: text }), { then: () => setText("") });
  const uncomment = useAction((id: string) => api.del(`/posts/${p.id}/comments/${id}`));
  const remove = useAction(() => api.del(`/posts/${p.id}`), { done: "Post deleted" });
  const pin = useAction(() => api.post(`/posts/${p.id}/pin`));
  const on = liked ?? p.liked;
  const likes = p.likes + (liked === null || liked === p.liked ? 0 : liked ? 1 : -1);
  return (
    <Card>
      {p.pinned && <p className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-primary"><Pin className="size-4" />Pinned</p>}
      <PersonRow person={p.author} size={44} sub={<>{ago(p.createdAt)}{p.group && <> in <Link className="hover:underline" to={`/groups/${p.group.id}`}>{p.group.name}</Link></>}</>} />
      <p className="prose-text mt-4">{p.body}</p>
      {p.image && <Img id={p.image} className="mt-4 max-h-[28rem] w-full rounded-md" />}
      <div className="-mx-2 mt-3 flex flex-wrap items-center gap-1">
        <Button look="ghost" size="sm" aria-pressed={on} disabled={like.isPending} className={cn("disabled:opacity-100", on && "text-destructive")} onClick={() => { setLiked(!on); like.mutate(); }}>
          <motion.span key={String(on)} initial={liked === null ? false : { scale: 0.5 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 600, damping: 14 }}><Heart className={cn(on && "fill-current")} /></motion.span>{count(likes, "like")}
        </Button>
        <Button look="ghost" size="sm" aria-expanded={open} onClick={() => setOpen(!open)}><MessageCircle />{p.comments.length ? count(p.comments.length, "comment") : "Comment"}</Button>
        <span className="ml-auto flex">
          {staff && <Button look="ghost" size="sm" onClick={() => pin.mutate()}><Pin />{p.pinned ? "Unpin" : "Pin"}</Button>}
          {p.canEdit ? <Confirm title="Delete this post?" body="Its comments go too. This can't be undone." action="Delete" onConfirm={() => remove.mutate()}><Button look="ghost" size="sm" aria-label="Delete post"><Trash2 /></Button></Confirm> : <ReportButton target="posts" id={p.id} />}
        </span>
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22 }} className="overflow-hidden">
            <div className="space-y-4 border-t pt-4 mt-2">
              {p.comments.map((x) => (
                <div key={x.id} className="flex gap-3"><Avatar person={x.author} size={32} />
                  <div className="min-w-0 flex-1"><p className="text-sm"><span className="font-semibold">{x.author.name}</span> <span className="text-muted-foreground">{ago(x.at)}</span></p><p className="prose-text text-[0.95rem]">{x.body}</p></div>
                  {x.mine && <Button look="ghost" size="sm" aria-label="Delete comment" onClick={() => uncomment.mutate(x.id)}><X /></Button>}
                </div>
              ))}
              <form className="flex gap-2 p-0.5" onSubmit={(e) => { e.preventDefault(); if (text.trim()) comment.mutate(); }}><Input aria-label="Write a comment" placeholder="Write a comment" value={text} maxLength={4000} onChange={(e) => setText(e.target.value)} /><Button type="submit" busy={comment.isPending} disabled={!text.trim()}>Send</Button></form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  );
}

export function Feed({ query = "", empty }: { query?: string; empty: string }) {
  const q = useInfiniteQuery({
    queryKey: ["posts", query], initialPageParam: "", getNextPageParam: (l: Page) => l.next ?? undefined,
    queryFn: ({ pageParam }) => api.get<Page>(`/posts?${query}${pageParam ? `&before=${encodeURIComponent(pageParam)}` : ""}`),
  });
  return (
    <Await q={q}>{(d) => {
      const posts = d.pages.flatMap((p) => p.posts);
      return (
        <div className="space-y-4">
          {!posts.length && <Empty title="Nothing here yet" body={empty} />}
          <AnimatePresence initial={false}>{posts.map((p) => <motion.div key={p.id} layout="position" initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.98 }} transition={{ duration: 0.25 }}><Post p={p} /></motion.div>)}</AnimatePresence>
          {q.hasNextPage && <div className="text-center"><Button look="outline" busy={q.isFetchingNextPage} onClick={() => q.fetchNextPage()}>Show older posts</Button></div>}
        </div>
      );
    }}</Await>
  );
}
