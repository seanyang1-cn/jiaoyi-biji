import {
  parseTradingState,
  type TradingState,
} from "@/data/trading/snapshot"

export type MutationMeta = {
  changed?: boolean
  fields?: Record<string, { value: unknown; source?: string; sourceLabel?: string; planId?: string | null }>
  planId?: string
  import?: {
    files?: number
    added?: number
    skipped?: boolean
    reason?: string
    opened?: string[]
    closed?: string[]
    duplicateIds?: string[]
  }
}

export type MutationResult = { state: TradingState; meta: MutationMeta }

async function request(path: string, init?: RequestInit): Promise<unknown> {
  const response = await fetch(path, { cache: "no-store", credentials: "same-origin", ...init })
  const type = response.headers.get("content-type") || ""
  const body = type.includes("application/json")
    ? (await response.json() as Record<string, unknown>)
    : {}
  if (!response.ok) throw new Error(String(body.error || `请求失败（HTTP ${response.status}）`))
  return body
}

export function stateApiUrl() {
  return "/api/trading/state"
}

export async function fetchTradingState(): Promise<TradingState> {
  return parseTradingState(await request(stateApiUrl()))
}

function mutation(body: Record<string, unknown>): RequestInit {
  return {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }
}

function post(body: Record<string, unknown>): RequestInit {
  return {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }
}

function result(body: unknown): MutationResult {
  const raw = body as Record<string, unknown>
  return {
    state: parseTradingState(raw),
    meta: {
      changed: typeof raw.changed === "boolean" ? raw.changed : undefined,
      fields: raw.fields as MutationMeta["fields"],
      planId: typeof raw.planId === "string" ? raw.planId : undefined,
      import: raw.import as MutationMeta["import"],
    },
  }
}

export async function savePosition(
  symbol: string,
  revision: number,
  changes: Record<string, unknown>,
): Promise<MutationResult> {
  return result(await request(`/api/trading/positions/${encodeURIComponent(symbol)}`, mutation({ revision, changes })))
}

export async function createPlan(revision: number, plan: Record<string, unknown>) {
  return result(await request("/api/trading/plans", post({ revision, plan })))
}

export async function updatePlan(planId: string, revision: number, plan: Record<string, unknown>) {
  return result(await request(`/api/trading/plans/${encodeURIComponent(planId)}`, mutation({ revision, plan })))
}

export async function cancelPlan(planId: string, revision: number) {
  return result(await request(`/api/trading/plans/${encodeURIComponent(planId)}/cancel`, post({ revision })))
}

export async function saveRiskRatio(revision: number, riskRatio: number) {
  return result(await request("/api/trading/settings", mutation({ revision, riskRatio })))
}

export async function backfillInitialRisk(episodeKey: string, revision: number, amount: number) {
  return result(await request(`/api/trading/episodes/${encodeURIComponent(episodeKey)}/initial-risk`, post({ revision, amount })))
}

export async function importReports(revision: number, files: string[] | null = null) {
  return result(await request("/api/trading/import", post({ revision, files })))
}
