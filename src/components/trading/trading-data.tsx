import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"

import {
  parseTradingState,
  type TradingState,
} from "@/data/trading/snapshot"
import { stateApiUrl } from "@/data/trading/state-client"
import { Button } from "@/components/ui/button"

type TradingDataState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; snapshot: TradingState; live: boolean }

type TradingDataContextValue = {
  state: TradingDataState
  retry: () => void
  reload: () => void
  applyState: (snapshot: TradingState) => void
}

const TradingDataContext = createContext<TradingDataContextValue | null>(null)

export function snapshotUrl() {
  const base = import.meta.env.BASE_URL || "/"
  return `${base.endsWith("/") ? base : `${base}/`}trading/snapshot.json`
}

async function readJson(url: string) {
  const response = await fetch(url, { cache: "no-store", credentials: "same-origin" })
  const type = response.headers.get("content-type") || ""
  if (!type.includes("application/json")) return null
  const body = await response.json().catch(() => null) as Record<string, unknown> | null
  return { ok: response.ok, status: response.status, body }
}

async function loadState(): Promise<{ snapshot: TradingState; live: boolean }> {
  const live = await readJson(stateApiUrl()).catch(() => null)
  if (live) {
    if (!live.ok) throw new Error(String(live.body?.error || `数据库接口失败（HTTP ${live.status}）`))
    return { snapshot: parseTradingState(live.body ?? {}), live: true }
  }
  const staticSnapshot = await readJson(snapshotUrl())
  if (!staticSnapshot) throw new Error("找不到网站数据库接口或只读快照")
  if (!staticSnapshot.ok) throw new Error(`加载交易快照失败（HTTP ${staticSnapshot.status}）`)
  return { snapshot: parseTradingState(staticSnapshot.body ?? {}), live: false }
}

export function TradingDataProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<TradingDataState>({ status: "loading" })
  const [attempt, setAttempt] = useState(0)
  const retry = useCallback(() => {
    setState({ status: "loading" })
    setAttempt((value) => value + 1)
  }, [])
  const reload = useCallback(() => setAttempt((value) => value + 1), [])
  const applyState = useCallback((snapshot: TradingState) => {
    setState({ status: "ready", snapshot, live: true })
  }, [])

  useEffect(() => {
    let cancelled = false
    loadState()
      .then(({ snapshot, live }) => {
        if (!cancelled) setState({ status: "ready", snapshot, live })
      })
      .catch((error: unknown) => {
        if (cancelled) return
        setState({
          status: "error",
          message: error instanceof Error ? error.message : String(error),
        })
      })
    return () => {
      cancelled = true
    }
  }, [attempt])

  const value = useMemo(() => ({ state, retry, reload, applyState }), [state, retry, reload, applyState])
  return <TradingDataContext.Provider value={value}>{children}</TradingDataContext.Provider>
}

export function useTradingData() {
  const context = useContext(TradingDataContext)
  if (!context) throw new Error("useTradingData 必须在 TradingDataProvider 内使用")
  return context
}

export function TradingPageState({ children }: { children: (snapshot: TradingState, live: boolean) => ReactNode }) {
  const { state, retry } = useTradingData()
  if (state.status === "loading") {
    return (
      <div className="rounded-lg border border-border px-6 py-10 text-sm text-muted-foreground">
        正在加载交易数据…
      </div>
    )
  }
  if (state.status === "error") {
    return (
      <div className="rounded-lg border border-border px-6 py-10" role="alert">
        <p className="text-sm font-medium">交易数据加载失败</p>
        <p className="mt-2 text-sm text-muted-foreground">{state.message}</p>
        <p className="mt-2 text-sm text-muted-foreground">
          编辑与导入需要本机服务运行。启动方式见项目 README。
        </p>
        <Button variant="outline" size="sm" className="mt-4" onClick={retry}>
          重新加载
        </Button>
      </div>
    )
  }
  return <>{children(state.snapshot, state.live)}</>
}

export function SnapshotFooter({ exportedAt, live, revision }: { exportedAt: string; live: boolean; revision?: number }) {
  const short = exportedAt.slice(0, 16)
  return (
    <p
      className="text-xs text-muted-foreground"
      title={`Asia/Shanghai · ${exportedAt}`}
      aria-label={`更新于 ${short}（Asia/Shanghai）`}
    >
      {live ? `数据：网站数据库 · 版本 ${revision ?? 0} · 更新于 ${short}` : "只读快照（本机服务未运行）"}
    </p>
  )
}
