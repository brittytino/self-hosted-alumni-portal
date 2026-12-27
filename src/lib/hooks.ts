import { createContext, useContext, useEffect, useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { Me, Module, OrgInfo } from "@shared/types";
import { api } from "./api";

export const useApi = <T,>(path: string | null, opts: { every?: number } = {}) =>
  useQuery({
    queryKey: [path], queryFn: () => api.get<T>(path!), enabled: path !== null, refetchInterval: opts.every, placeholderData: keepPreviousData,
  });

/** Runs a change, refreshes what's on screen, and reports problems in one place. */
export function useAction<V = void, R = unknown>(fn: (v: V) => Promise<R>, opts: { done?: string | ((r: R) => string); then?: (r: R) => void; quiet?: boolean } = {}) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: async (r) => {
      if (opts.done) toast.success(typeof opts.done === "string" ? opts.done : opts.done(r));
      opts.then?.(r);
      await client.invalidateQueries();
    },
    onError: (e) => { if (!opts.quiet) toast.error(e.message); },
  });
}

export interface Portal extends OrgInfo { me: Me | null; setMe: (me: Me | null) => void; has: (m: Module) => boolean; staff: boolean; admin: boolean }
export const PortalContext = createContext<Portal | null>(null);
export const usePortal = () => useContext(PortalContext)!;
/** For pages behind the sign-in wall, where there is always someone signed in. */
export const useMe = () => usePortal().me!;

export function useDebounced<T>(value: T, ms = 250) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}
export function useTitle(title: string) {
  const { org } = usePortal();
  useEffect(() => { document.title = title ? `${title} · ${org.name}` : org.name; }, [title, org.name]);
}
