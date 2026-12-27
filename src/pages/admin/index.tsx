import { NavLink, Navigate, Route, Routes } from "react-router-dom";
import { usePortal } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/ui/kit";
import Overview from "./Overview";
import Members from "./Members";
import { AuditLog, Invites, Pledges, Reports } from "./Lists";
import Engagement from "./Engagement";
import Setup from "./Setup";

export default function Admin() {
  const { admin, staff, has } = usePortal();
  if (!staff) return <Navigate to="/home" replace />;
  if (!admin) return <><PageHeader title="Reports" sub="Things members have flagged." /><Reports /></>;
  const tabs = [["", "Overview"], ["members", "Members"], ["reports", "Reports"], ...(has("giving") ? [["pledges", "Pledges"]] : []), ["invites", "Invites"], ["engagement", "Annual figures"], ["settings", "Settings"], ["audit", "Activity log"]];
  return (
    <>
      <div className="no-print"><PageHeader title="Administration" />
        <nav aria-label="Administration" className="mb-6 flex gap-1 overflow-x-auto border-b">{tabs.map(([to, label]) => <NavLink key={to} end={!to} to={`/admin${to && `/${to}`}`} className={({ isActive }) => cn("-mb-px shrink-0 border-b-[3px] px-3 pb-2.5 pt-2 font-semibold transition-colors focus-visible:-outline-offset-2", isActive ? "border-primary" : "border-transparent text-muted-foreground hover:text-foreground")}>{label}</NavLink>)}</nav></div>
      <Routes>
        <Route index element={<Overview />} /><Route path="members" element={<Members />} /><Route path="reports" element={<Reports />} /><Route path="pledges" element={<Pledges />} />
        <Route path="invites" element={<Invites />} /><Route path="engagement" element={<Engagement />} /><Route path="settings" element={<Setup />} /><Route path="audit" element={<AuditLog />} /><Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </>
  );
}
