import { useState } from "react";
import { Link } from "react-router-dom";
import type { MemberCard } from "@shared/types";
import { MemberTile } from "@/components/MemberTile";
import { Await, Button, Empty, Item, List, PageHeader, Tabs } from "@/components/ui/kit";
import { useApi, useTitle } from "@/lib/hooks";

type Tab = "connected" | "incoming" | "outgoing";
export default function Network() {
  const q = useApi<Record<Tab, MemberCard[]>>("/connections");
  const [picked, setTab] = useState<Tab | null>(null);
  const tab = picked ?? (q.data?.incoming.length ? "incoming" : "connected");
  useTitle("Connections");
  return (
    <>
      <PageHeader title="Connections" sub="Connections can see the contact details you share only with them." />
      <Await q={q}>{(d) => <>
        <Tabs label="Connections" value={tab} onChange={setTab} items={[{ id: "connected", label: "Connected", n: d.connected.length }, { id: "incoming", label: "Asking to connect", n: d.incoming.length }, { id: "outgoing", label: "Sent", n: d.outgoing.length }]} />
        {d[tab].length ? <List key={tab} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{d[tab].map((m) => <Item key={m.id}><MemberTile m={m} /></Item>)}</List>
          : <Empty title={{ connected: "No connections yet", incoming: "No requests waiting", outgoing: "No requests sent" }[tab]} body="Find people you know in the directory."><Button asChild><Link to="/members">Open the directory</Link></Button></Empty>}
      </>}</Await>
    </>
  );
}
