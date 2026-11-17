import { useEffect, useRef, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { RefreshCwIcon, SlidersHorizontalIcon } from "lucide-react"

import { ChartAreaInteractive } from "@/components/trading/chart-area-interactive"
import { EditPositionDialog } from "@/components/trading/position-editor"
import { ClosedDataTable } from "@/components/trading/closed-data-table"
import { PlanPanel } from "@/components/trading/plan-panel"
import { PositionsTable } from "@/components/trading/positions-table"
import { SectionCards } from "@/components/trading/section-cards"
import { PeriodStatsTable } from "@/components/trading/tables"
import { BackfillRiskDialog, ImportReportsButton, RiskSettingsDialog } from "@/components/trading/trading-actions"
import { SnapshotFooter, TradingPageState, useTradingData } from "@/components/trading/trading-data"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import type { TradingState } from "@/data/trading/snapshot"
import {
  cancelPlan as cancelPlanRequest,
  createPlan as createPlanRequest,
  savePosition as savePositionRequest,
  updatePlan as updatePlanRequest,
} from "@/data/trading/state-client"
import { orderClosed, parseTradingTab } from "@/lib/trading"

export function TradingOverviewPage() {
  useEffect(() => {
    document.title = "交易概览"
  }, [])

  return (
    <TradingPageState>
      {(snapshot, live) => <TradingOverviewContent snapshot={snapshot} live={live} />}
    </TradingPageState>
  )
}

function TradingOverviewContent({ snapshot, live }: { snapshot: TradingState; live: boolean }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const tab = parseTradingTab(searchParams.get("tab"))
  const lastTab = useRef(tab)
  const { reload, applyState } = useTradingData()
  const [editing, setEditing] = useState<{ groupKey: string; symbol: string } | null>(null)
  const [riskOpen, setRiskOpen] = useState(false)
  const [riskBackfill, setRiskBackfill] = useState<{ episodeKey: string; symbol: string; realizedHkd: number | null } | null>(null)
  const [saving, setSaving] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  useEffect(() => {
    lastTab.current = tab
  }, [tab])

  const revision = snapshot.revision ?? 0
  const readOnly = !live
  const canEdit = !readOnly && !saving
  const editors = snapshot.editors ?? []
  const plans = snapshot.plans ?? []
  const openEpisodes = (snapshot.positionGroups ?? []).map((group) => ({
    episodeKey: group.groupKey,
    symbol: group.summary.Symbol,
  }))
  const editorEntry = editing ? editors.find((entry) => entry.groupKey === editing.groupKey) : undefined

  const changeTab = (value: string) => {
    const nextTab = parseTradingTab(value)
    if (nextTab === tab || nextTab === lastTab.current) return
    lastTab.current = nextTab
    const next = new URLSearchParams(searchParams)
    next.set("tab", nextTab)
    setSearchParams(next)
  }

  const run = async <T,>(action: () => Promise<T>) => {
    setActionError(null)
    setSaving(true)
    try {
      return await action()
    } catch (error) {
      setActionError(error instanceof Error ? error.message : String(error))
      throw error
    } finally {
      setSaving(false)
    }
  }

  const savePosition = async (changes: Record<string, unknown>) => {
    if (!editing) throw new Error("没有选中的持仓")
    const result = await run(() => savePositionRequest(editing.groupKey, revision, changes))
    applyState(result.state)
    return { changed: result.meta.changed ?? true, fields: result.meta.fields }
  }

  const createPlan = async (payload: Record<string, unknown>) => {
    const result = await run(() => createPlanRequest(revision, payload))
    applyState(result.state)
  }

  const updatePlan = async (plan: { plan_id: string }, payload: Record<string, unknown>) => {
    const result = await run(() => updatePlanRequest(plan.plan_id, revision, payload))
    applyState(result.state)
  }

  const cancelPlan = async (plan: { plan_id: string }) => {
    const result = await run(() => cancelPlanRequest(plan.plan_id, revision))
    applyState(result.state)
  }

  return (
    <>
      <div className="trading-scope @container/main flex flex-col gap-4 md:gap-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={reload} disabled={saving}>
              <RefreshCwIcon />
              刷新数据
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => setRiskOpen(true)} disabled={readOnly}>
              <SlidersHorizontalIcon />
              风险比例 {snapshot.riskRatio ? `${Number((snapshot.riskRatio * 100).toFixed(2))}%` : "—"}
            </Button>
            {readOnly ? (
              <span className="rounded-lg border border-border bg-muted/40 px-3 py-1.5 text-xs text-muted-foreground">
                演示数据（只读快照）：本机服务未运行，编辑与导入已禁用
              </span>
            ) : null}
          </div>
          <ImportReportsButton
            revision={revision}
            readOnly={readOnly || saving}
            onImported={(result) => { applyState(result.state) }}
          />
        </div>
        {actionError ? <p role="alert" className="text-sm text-destructive">{actionError}</p> : null}
        <SectionCards snapshot={snapshot} />
        <ChartAreaInteractive windows={snapshot.dashboardMetrics.winRateWindows} />
        <Tabs value={tab} onValueChange={changeTab} className="gap-4">
          <TabsList className="w-fit">
            <TabsTrigger value="positions">当前持仓</TabsTrigger>
            <TabsTrigger value="closed">全部已平仓</TabsTrigger>
            <TabsTrigger value="stats">时段统计</TabsTrigger>
            <TabsTrigger value="plans">交易计划</TabsTrigger>
          </TabsList>
          <TabsContent value="positions" forceMount className="data-[state=inactive]:hidden">
            <PositionsTable
              positionGroups={snapshot.positionGroups}
              legacyPositions={snapshot.positions}
              canEdit={canEdit}
              onEdit={(group) => setEditing({ groupKey: group.groupKey, symbol: group.summary.Symbol })}
            />
          </TabsContent>
          <TabsContent value="closed" forceMount className="data-[state=inactive]:hidden">
            <ClosedDataTable
              closed={orderClosed(snapshot.closed)}
              closedTimes={snapshot.closedTimes}
              canBackfill={canEdit}
              initialRiskByKey={snapshot.closedInitialRisk}
              onBackfillRisk={(row) => setRiskBackfill({
                episodeKey: row[10],
                symbol: row[0],
                realizedHkd: row[5],
              })}
            />
          </TabsContent>
          <TabsContent value="stats" forceMount className="data-[state=inactive]:hidden">
            <PeriodStatsTable period={snapshot.period} />
          </TabsContent>
          <TabsContent value="plans" forceMount className="data-[state=inactive]:hidden">
            <PlanPanel
              plans={plans}
              openEpisodes={openEpisodes}
              readOnly={!canEdit}
              saving={saving}
              onCreate={createPlan}
              onUpdate={updatePlan}
              onCancel={cancelPlan}
            />
          </TabsContent>
        </Tabs>
        <SnapshotFooter exportedAt={snapshot.exportedAt} live={live} revision={snapshot.revision} />
      </div>
      <EditPositionDialog
        open={Boolean(editing)}
        onOpenChange={(open) => { if (!open) setEditing(null) }}
        symbol={editing?.symbol ?? ""}
        editor={editorEntry}
        saving={saving}
        onSave={savePosition}
      />
      <BackfillRiskDialog
        key={`${riskBackfill?.episodeKey ?? "none"}-${riskBackfill ? "open" : "closed"}`}
        open={Boolean(riskBackfill)}
        onOpenChange={(open) => { if (!open) setRiskBackfill(null) }}
        revision={revision}
        episode={riskBackfill}
        onSaved={(result) => { applyState(result.state) }}
      />
      <RiskSettingsDialog
        key={riskOpen ? "open" : "closed"}
        open={riskOpen}
        onOpenChange={setRiskOpen}
        revision={revision}
        riskRatio={snapshot.riskRatio}
        oneR={snapshot.oneR}
        readOnly={readOnly}
        onSaved={(result) => { applyState(result.state) }}
      />
    </>
  )
}
