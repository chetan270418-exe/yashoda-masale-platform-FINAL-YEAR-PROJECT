"use client";

import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "@/lib/api";

export function useApi<T>(path: string, refreshKey = 0) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(Boolean(path));
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion(value => value + 1), []);
  useEffect(() => {
    if (!path) { setLoading(false); return; }
    let alive = true;
    setLoading(true); setError("");
    apiRequest<T>(path).then(value => { if (alive) setData(value); }).catch(reason => { if (alive) setError(reason instanceof Error ? reason.message : "The API request failed."); }).finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [path, refreshKey, version]);
  return { data, error, loading, reload };
}
