import { Github, Globe, Linkedin, Mail, MapPin, Phone } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import type { Profile } from "@shared/types";
import { Feed } from "@/components/Feed";
import { ConnectButton, MessageButton, place, role } from "@/components/MemberTile";
import { ReportButton } from "@/components/Report";
import { Avatar, Await, Badge, Button, Card, Stack } from "@/components/ui/kit";
import { cap } from "@/lib/format";
import { useApi, usePortal, useTitle } from "@/lib/hooks";

export default function Member() {
  const { id } = useParams();
  const { org, has } = usePortal();
  const q = useApi<Profile>(`/members/${id}`);
  const p = q.data;
  useTitle(p?.name ?? "Member");
  return (
    <Await q={q}>{(p) => (
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="space-y-6">
          <Card className="sm:p-7">
            <div className="flex flex-wrap items-start gap-5">
              <Avatar person={p} size={92} />
              <div className="min-w-0 flex-1 basis-60">
                <h1 className="text-3xl font-bold">{p.name}</h1>
                <p className="mt-1 text-lg">{p.headline}</p>
                {role(p) && role(p) !== p.headline && <p className="text-muted-foreground">{role(p)}</p>}
                <div className="mt-3 flex flex-wrap gap-1.5"><Badge>{org.terms.cohort} {p.cohort}</Badge><Badge>{p.unit}</Badge>{p.kind !== "alumni" && <Badge>{cap(p.kind)}</Badge>}{p.role !== "member" && <Badge tone="primary">{cap(p.role)}</Badge>}</div>
              </div>
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              {p.connection === "self" ? <Button asChild look="outline"><Link to="/settings">Edit profile</Link></Button> : <><ConnectButton id={p.id} name={p.name} state={p.connection} size="md" /><MessageButton id={p.id} size="md" /><ReportButton target="users" id={p.id} /></>}
            </div>
          </Card>
          {p.bio && <Card><h2 className="mb-2 text-lg font-semibold">About</h2><p className="prose-text">{p.bio}</p></Card>}
          {has("feed") && <section><h2 className="mb-3 text-lg font-semibold">Posts</h2><Feed key={p.id} query={`author=${p.id}`} empty={`${p.name.split(" ")[0]} hasn't posted yet.`} /></section>}
        </div>
        <div className="space-y-4">
          <Card>
            <h2 className="mb-3 text-lg font-semibold">Contact</h2>
            <ul className="space-y-2.5 text-[0.95rem] [&_svg]:mt-1 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground [&>li]:flex [&>li]:gap-2.5 [&_a]:min-w-0 [&_a]:break-words">
              {place(p) && <li><MapPin />{place(p)}</li>}
              {p.email && <li><Mail /><a className="link" href={`mailto:${p.email}`}>{p.email}</a></li>}
              {p.phone && <li><Phone /><a className="link" href={`tel:${p.phone}`}>{p.phone}</a></li>}
              {p.links.linkedin && <li><Linkedin /><a className="link" rel="noreferrer" target="_blank" href={p.links.linkedin}>LinkedIn</a></li>}
              {p.links.github && <li><Github /><a className="link" rel="noreferrer" target="_blank" href={p.links.github}>GitHub</a></li>}
              {p.links.website && <li><Globe /><a className="link" rel="noreferrer" target="_blank" href={p.links.website}>Website</a></li>}
            </ul>
            {!p.email && <p className="mt-3 text-sm text-muted-foreground">{p.connection === "connected" ? `${p.name.split(" ")[0]} keeps their email private.` : "Connect to see more, if they share it."}</p>}
          </Card>
          {(p.skills.length > 0 || Object.values(p.openTo).some(Boolean)) && (
            <Card className="space-y-4">
              {p.skills.length > 0 && <div><h2 className="mb-2 text-lg font-semibold">Knows about</h2><div className="flex flex-wrap gap-1.5">{p.skills.map((s) => <Link key={s} to={`/members?q=${encodeURIComponent(s)}`}><Badge className="hover:bg-foreground/15">{s}</Badge></Link>)}</div></div>}
              {Object.values(p.openTo).some(Boolean) && <div><h2 className="mb-2 text-lg font-semibold">Open to</h2><div className="flex flex-wrap gap-1.5">{p.openTo.mentoring && <Badge tone="primary">Mentoring</Badge>}{p.openTo.hiring && <Badge tone="marigold">Hiring</Badge>}{p.openTo.work && <Badge tone="marigold">New work</Badge>}{p.openTo.volunteering && <Badge>Volunteering</Badge>}</div>{p.openTo.mentoring && p.connection !== "self" && has("mentorship") && <Button asChild look="outline" size="sm" className="mt-3"><Link to="/mentorship">Ask for mentoring</Link></Button>}</div>}
            </Card>
          )}
          {p.mutual.length > 0 && <Card><h2 className="mb-3 text-lg font-semibold">You both know</h2><Stack people={p.mutual} /><p className="mt-2 text-sm text-muted-foreground">{p.mutual.map((x) => x.name).join(", ")}</p></Card>}
        </div>
      </div>
    )}</Await>
  );
}
