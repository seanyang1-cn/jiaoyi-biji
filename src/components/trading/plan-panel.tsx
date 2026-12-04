import { useState } from "react"
import { HistoryIcon, PencilIcon, PlusIcon, XCircleIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import type { TradingPlan } from "@/data/trading/snapshot"
import { formatNumber } from "@/lib/trading"
import { cn } from "cn"

const STATUS_ORDER: Record<string, number> = { PLANNED: 0, WORKING: 1, EXECUTED: 2, CANCELLED: 3 }

const STATUS_STYLE: Record<string, string> = {
  PLANNED: "border-sky-300 bg-sky-50 text-sky-900 dark:border-sky-800 dark:bg-sky-950 dark:text-sky-100",
  WORKING: "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100",
  EXECUTED: "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-100",
  CANCELLED: "border-border bg-muted text-muted-foreground",
}

function StatusBadge({ status }: { status: string }) {
  return (
    <span className={cn("inline-flex rounded-full border px-2 py-0.5 text-xs font-medium", STATUS_STYLE[status] ?? STATUS_STYLE.CANCELLED)}>
      {status}
    </span>
  )
}

function numberText(value: number | null | undefined) {
  return value === null || value === undefined ? "" : String(value)
}

type PlanForm = {
  symbol: string
  direction: string
  entry: string
  initialStop: string
  target: string
  theme: string
  tradeType: string
  riskUnits: string
  notes: string
  status: string
  episodeKey: string
}

function formFrom(plan: TradingPlan | null): PlanForm {
  return {
    symbol: plan?.symbol ?? "",
    direction: plan?.direction ?? "LONG",
    entry: numberText(plan?.entry_usd),
    initialStop: numberText(plan?.initial_stop),
    target: numberText(plan?.target_usd),
    theme: plan?.theme ?? "",
    tradeType: plan?.tradetype ?? "",
    riskUnits: numberText(plan?.risk_units ?? 1),
    notes: plan?.notes ?? "",
    status: plan?.status ?? "PLANNED",
    episodeKey: plan?.episode_key ?? "",
  }
}

function optionalNumber(value: string, label: string) {
  const text = value.trim()
  if (!text) return null
  const numeric = Number(text)
  if (!Number.isFinite(numeric) || numeric <= 0) throw new Error(`${label} 必须是有限正数`)
  return numeric
}

function PlanDialog({
  open,
  onOpenChange,
  plan,
  openEpisodes,
  saving,
  onSubmit,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  plan: TradingPlan | null
  openEpisodes: Array<{ episodeKey: string; symbol: string }>
  saving: boolean
  onSubmit: (payload: Record<string, unknown>, planId: string | null) => Promise<void>
}) {
  const [form, setForm] = useState<PlanForm>(() => formFrom(plan))
  const [error, setError] = useState<string | null>(null)
  const isEdit = Boolean(plan)
  const linked = Boolean(plan?.episode_key)
  const linkedOpen = Boolean(plan?.episode_key && openEpisodes.some((episode) => episode.episodeKey === plan?.episode_key))
  const candidates = openEpisodes.filter((episode) => episode.symbol === form.symbol.trim().toUpperCase())

  const set = (field: keyof PlanForm) => (value: string) => setForm((current) => ({ ...current, [field]: value }))

  const submit = async () => {
    setError(null)
    try {
      if (!form.symbol.trim()) throw new Error("标的不能为空")
      const payload: Record<string, unknown> = {
        direction: form.direction,
        entry: optionalNumber(form.entry, "Entry"),
        initialStop: optionalNumber(form.initialStop, "Initial Stop"),
        target: optionalNumber(form.target, "Target"),
        theme: form.theme.trim(),
        tradetype: form.tradeType.trim(),
        riskUnits: optionalNumber(form.riskUnits, "风险单位") ?? 1,
        notes: form.notes.trim(),
        episodeKey: form.episodeKey || null,
      }
      if (isEdit) {
        payload.status = form.status
      } else {
        payload.symbol = form.symbol.trim().toUpperCase()
      }
      await onSubmit(payload, plan?.plan_id ?? null)
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : String(submitError))
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{isEdit ? `${plan?.plan_id} · 编辑交易计划` : "新建交易计划"}</DialogTitle>
          <DialogDescription>
            {linked
              ? "该计划已关联交易轮次，历史结果已冻结；可调整计划字段但不会回写已平仓结果。"
              : "计划指标（R:R、风险/股、建议数量、最大盈亏）由服务端按当前 1R 自动计算。"}
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="plan-symbol">标的</Label>
            <Input
              id="plan-symbol"
              value={form.symbol}
              disabled={saving || isEdit}
              onChange={(event) => set("symbol")(event.target.value.toUpperCase())}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label>方向</Label>
            <Select value={form.direction} onValueChange={set("direction")} disabled={saving}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="LONG">LONG</SelectItem>
                <SelectItem value="SHORT">SHORT</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="plan-entry">Entry USD</Label>
            <Input id="plan-entry" inputMode="decimal" value={form.entry} disabled={saving} onChange={(event) => set("entry")(event.target.value)} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="plan-stop">Initial Stop USD</Label>
            <Input id="plan-stop" inputMode="decimal" value={form.initialStop} disabled={saving} onChange={(event) => set("initialStop")(event.target.value)} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="plan-target">Target USD</Label>
            <Input id="plan-target" inputMode="decimal" value={form.target} disabled={saving} onChange={(event) => set("target")(event.target.value)} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="plan-risk-units">风险单位 R</Label>
            <Input id="plan-risk-units" inputMode="decimal" value={form.riskUnits} disabled={saving} onChange={(event) => set("riskUnits")(event.target.value)} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="plan-theme">Theme</Label>
            <Input id="plan-theme" value={form.theme} maxLength={200} disabled={saving} onChange={(event) => set("theme")(event.target.value)} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="plan-tradetype">TradeType</Label>
            <Input id="plan-tradetype" value={form.tradeType} maxLength={40} disabled={saving} onChange={(event) => set("tradeType")(event.target.value)} />
          </div>
          {isEdit ? (
            <div className="flex flex-col gap-2">
              <Label>状态</Label>
              <Select value={form.status} onValueChange={set("status")} disabled={saving || linked}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="PLANNED">PLANNED</SelectItem>
                  <SelectItem value="WORKING">WORKING</SelectItem>
                  <SelectItem value="EXECUTED">EXECUTED</SelectItem>
                </SelectContent>
              </Select>
            </div>
          ) : null}
          <div className="flex flex-col gap-2">
            <Label>关联未平仓轮次</Label>
            <Select
              value={form.episodeKey || "__none__"}
              onValueChange={(value) => set("episodeKey")(value === "__none__" ? "" : value)}
              disabled={saving || (isEdit && linked && !linkedOpen)}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="不关联" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">不关联</SelectItem>
                {candidates.map((episode) => (
                  <SelectItem key={episode.episodeKey} value={episode.episodeKey}>
                    {episode.symbol} · {episode.episodeKey}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              {isEdit && linked && !linkedOpen
                ? "已关联历史轮次，不能改绑"
                : "仅同一标的的未平仓轮次可选；关联后冻结初始风险仍取首次入库值"}
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="plan-notes">备注（写入计划历史）</Label>
            <Textarea id="plan-notes" value={form.notes} maxLength={500} rows={2} disabled={saving} onChange={(event) => set("notes")(event.target.value)} />
          </div>
        </div>
        {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            取消
          </Button>
          <Button type="button" onClick={submit} disabled={saving}>
            {saving ? "保存中…" : isEdit ? "保存计划" : "创建计划"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function historySummary(change: unknown) {
  if (!change || typeof change !== "object") return "—"
  const record = change as Record<string, unknown>
  const type = typeof record.type === "string" ? record.type : "change"
  const fields = record.fields && typeof record.fields === "object" ? Object.keys(record.fields as object) : []
  return fields.length ? `${type}: ${fields.join(", ")}` : type
}

export function PlanPanel({
  plans,
  openEpisodes,
  readOnly,
  saving,
  onCreate,
  onUpdate,
  onCancel,
}: {
  plans: TradingPlan[]
  openEpisodes: Array<{ episodeKey: string; symbol: string }>
  readOnly: boolean
  saving: boolean
  onCreate: (payload: Record<string, unknown>) => Promise<void>
  onUpdate: (plan: TradingPlan, payload: Record<string, unknown>) => Promise<void>
  onCancel: (plan: TradingPlan) => Promise<void>
}) {
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<TradingPlan | null>(null)
  const [historyPlan, setHistoryPlan] = useState<TradingPlan | null>(null)
  const [error, setError] = useState<string | null>(null)

  const ordered = [...plans].sort((left, right) =>
    (STATUS_ORDER[left.status] ?? 9) - (STATUS_ORDER[right.status] ?? 9)
    || right.created_at.localeCompare(left.created_at))

  const submit = async (payload: Record<string, unknown>, planId: string | null) => {
    setError(null)
    if (planId && editing) await onUpdate(editing, payload)
    else await onCreate(payload)
    setFormOpen(false)
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          共 {plans.length} 个计划 · 活跃 {plans.filter((plan) => plan.status === "PLANNED" || plan.status === "WORKING").length} 个
        </p>
        <Button
          type="button"
          size="sm"
          disabled={readOnly}
          onClick={() => { setEditing(null); setFormOpen(true) }}
        >
          <PlusIcon />
          新建计划
        </Button>
      </div>
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      <div className="overflow-x-auto rounded-lg border">
        <Table className="min-w-[1360px]">
          <TableHeader className="bg-muted">
            <TableRow>
              {["PlanID", "标的", "方向", "状态", "Entry USD", "Initial Stop", "Target", "R:R", "建议数量", "最大亏损 HKD", "最大盈利 HKD", "Notes", "创建时间", "操作"].map((header) => (
                <TableHead key={header} className="whitespace-nowrap">{header}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {ordered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={14} className="py-10 text-center text-sm text-muted-foreground">
                  暂无交易计划
                </TableCell>
              </TableRow>
            ) : ordered.map((plan) => {
              const active = plan.status === "PLANNED" || plan.status === "WORKING"
              return (
                <TableRow key={plan.plan_id}>
                  <TableCell className="whitespace-nowrap font-medium">{plan.plan_id}</TableCell>
                  <TableCell className="font-medium">{plan.symbol}</TableCell>
                  <TableCell>{plan.direction}</TableCell>
                  <TableCell><StatusBadge status={plan.status} /></TableCell>
                  <TableCell className="text-right tabular-nums">{formatNumber(plan.entry_usd)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatNumber(plan.initial_stop)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatNumber(plan.target_usd)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatNumber(plan.rr)}x</TableCell>
                  <TableCell className="text-right tabular-nums">{formatNumber(plan.suggested_qty, "", false, 1)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatNumber(plan.max_loss, " HKD")}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatNumber(plan.max_gain, " HKD")}</TableCell>
                  <TableCell className="max-w-[220px] truncate text-sm text-muted-foreground" title={plan.notes ?? undefined}>{plan.notes || "—"}</TableCell>
                  <TableCell className="whitespace-nowrap text-sm text-muted-foreground">{plan.created_at.slice(0, 16).replace("T", " ")}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={readOnly}
                        onClick={() => { setEditing(plan); setFormOpen(true) }}
                      >
                        <PencilIcon />
                        编辑
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setHistoryPlan(plan)}
                      >
                        <HistoryIcon />
                        历史
                      </Button>
                      {active ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={readOnly}
                          onClick={() => { void cancel(plan) }}
                        >
                          <XCircleIcon />
                          取消
                        </Button>
                      ) : null}
                    </div>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>
      <PlanDialog
        key={`${editing?.plan_id ?? "new"}-${formOpen ? "open" : "closed"}`}
        open={formOpen}
        onOpenChange={setFormOpen}
        plan={editing}
        openEpisodes={openEpisodes}
        saving={saving}
        onSubmit={submit}
      />
      <Dialog open={Boolean(historyPlan)} onOpenChange={(open) => { if (!open) setHistoryPlan(null) }}>
        <DialogContent className="max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{historyPlan?.plan_id} · 计划历史</DialogTitle>
            <DialogDescription>按时间倒序，最多显示最近 20 条。</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2 text-sm">
            {(historyPlan?.history ?? []).length === 0 ? (
              <p className="text-muted-foreground">暂无历史记录</p>
            ) : (historyPlan?.history ?? []).map((item, index) => (
              <div key={`${item.at}-${index}`} className="flex flex-col gap-0.5 rounded-md border border-border px-3 py-2">
                <span className="font-medium">{historySummary(item.change)}</span>
                <span className="text-xs text-muted-foreground">{item.at.slice(0, 19).replace("T", " ")} · {item.by}</span>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )

  async function cancel(plan: TradingPlan) {
    setError(null)
    if (!window.confirm(`确认取消计划 ${plan.plan_id}（${plan.symbol}）？`)) return
    try {
      await onCancel(plan)
    } catch (cancelError) {
      setError(cancelError instanceof Error ? cancelError.message : String(cancelError))
    }
  }
}
