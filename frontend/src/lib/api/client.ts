import type { Account, Cluster, GraphData, Metrics, PRCurve, ReasonCode } from "@/types";
import { useToast } from "@/store/toast";

export const dataSource = process.env.NEXT_PUBLIC_DATA_SOURCE ?? "mock";
export const apiBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

let lastDisconnectToastAt = 0;

function notifyBackendDisconnected(detail: string) {
  const now = Date.now();
  if (now - lastDisconnectToastAt < 10_000) return;
  lastDisconnectToastAt = now;
  useToast.getState().show(`Backend server is not connected (${detail}). Showing offline sample data instead.`);
}

async function get<T>(name: string, jobId?: string): Promise<T> {
  const path = name.replaceAll("_", "-");
  const params = jobId ? `?job_id=${encodeURIComponent(jobId)}` : "";
  const mockUrl = `/mock/${name}.json`;

  if (dataSource === "api") {
    try {
      const response = await fetch(`${apiBase}/${path}${params}`);
      if (response.ok) {
        return (await response.json()) as T;
      }
      console.warn(`[api] ${path} returned ${response.status}; falling back to local mock`);
      notifyBackendDisconnected(`server returned ${response.status}`);
    } catch {
      console.warn(`[api] ${path} unreachable; falling back to local mock`);
      notifyBackendDisconnected("unable to reach server");
    }
  }

  const fallback = await fetch(mockUrl);
  if (!fallback.ok) {
    throw new Error(`Unable to load ${name} (${fallback.status})`);
  }
  return (await fallback.json()) as T;
}

export const api = {
  accounts: (jobId?: string) => get<Account[]>("accounts", jobId),
  clusters: (jobId?: string) => get<Cluster[]>("clusters", jobId),
  graph: (jobId?: string) => get<GraphData>("graph", jobId),
  metrics: (jobId?: string) => get<Metrics>("metrics", jobId),
  prCurve: (jobId?: string) => get<PRCurve>("pr_curve", jobId),
  reasonCodes: (jobId?: string) => get<ReasonCode[]>("reason_codes", jobId),
};
