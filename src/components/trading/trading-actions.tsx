import { useState } from "react"
import { UploadIcon } from "lucide-react"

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
import { backfillInitialRisk, importReports, saveRiskRatio, type MutationResult } from "@/data/trading/state-client"
import { formatNumber } from "@/lib/trading"

export function RiskSettingsDialog({
  open,
  onOpenChange,
  revision,
  riskRatio,
  oneR,
  readOnly,
  onSaved,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  revision: number
  riskRatio: number | null | undefined
  oneR: number | null | undefined
  readOnly: boolean
  onSaved: (result: MutationResult) => Promise<void> | void
}) {
  const [percent, setPercent] = useState(() => (riskRatio ? String(Number((riskRatio * 100).toFixed(4))) : "1"))
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ type: "error" | "success"; text: string } | null>(null)

  const submit = async () => {
    setMessage(null)
    const numeric = Number(percent.trim())
    if (!Number.isFinite(numeric) || numeric <= 0 || numeric > 100) {
      setMessage({ type: "error", text: "风险比例必须在 0% 到 100% 之间" })
      return
    }
    setSaving(true)
    try {
      const result = await saveRiskRatio(revision, numeric / 100)
      await onSaved(result)
      setMessage({ type: "success", text: "已保存，三张指标卡与计划指标会按新比例重算" })
    } catch (error) {
      setMessage({ type: "error", text: error instanceof Error ? error.message : String(error) })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>风险比例设置</DialogTitle>
          <DialogDescription>
            1R = 全部止损后净值 × 风险比例。新交易首次入库时固定初始风险，之后不再变化。
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          <Label htmlFor="risk-ratio-percent">风险比例（%）</Label>
          <Input
            id="risk-ratio-percent"
            inputMode="decimal"
            value={percent}
            disabled={saving || readOnly}
            onChange={(event) => setPercent(event.target.value)}
          />
          <p className="text-xs text-muted-foreground">当前 1R：{formatNumber(oneR ?? null, " HKD")}</p>
        </div>
        {message ? (
          <p role={message.type === "error" ? "alert" : "status"} className={message.type === "error" ? "text-sm text-destructive" : "text-sm"}>
            {message.text}
          </p>
        ) : null}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>关闭</Button>
          <Button type="button" onClick={submit} disabled={saving || readOnly}>
            {saving ? "保存中…" : "保存"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function ImportReportsButton({
  revision,
  readOnly,
  onImported,
}: {
  revision: number
  readOnly: boolean
  onImported: (result: MutationResult) => Promise<void> | void
}) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ type: "error" | "success" | "info"; text: string } | null>(null)

  const run = async () => {
    setBusy(true)
    setMessage(null)
    try {
      const result = await importReports(revision)
      await onImported(result)
      const info = result.meta.import
      if (!info) {
        setMessage({ type: "info", text: "扫描完成" })
      } else if (info.skipped) {
        setMessage({ type: "info", text: `没有新增成交（${info.reason ?? "已是最新"}）` })
      } else {
        const parts = [
          `扫描 ${info.files ?? 0} 份报表`,
          `新增 ${info.added ?? 0} 笔成交`,
          `新开 ${info.opened?.length ?? 0} 个轮次`,
          `平仓 ${info.closed?.length ?? 0} 个轮次`,
        ]
        if (info.duplicateIds?.length) parts.push(`批内去重 ${info.duplicateIds.length} 笔`)
        setMessage({ type: "success", text: parts.join(" · ") })
      }
    } catch (error) {
      setMessage({ type: "error", text: error instanceof Error ? error.message : String(error) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button type="button" variant="outline" size="sm" onClick={run} disabled={busy || readOnly}>
        <UploadIcon />
        {busy ? "导入中…" : "扫描导入 IBKR 报表"}
      </Button>
      {message ? (
        <p
          role={message.type === "error" ? "alert" : "status"}
          className={message.type === "error" ? "max-w-[360px] text-right text-xs text-destructive" : "max-w-[360px] text-right text-xs text-muted-foreground"}
        >
          {message.text}
        </p>
      ) : null}
    </div>
  )
}

export function BackfillRiskDialog({
  open,
  onOpenChange,
  revision,
  episode,
  onSaved,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  revision: number
  episode: { episodeKey: string; symbol: string; realizedHkd: number | null } | null
  onSaved: (result: MutationResult) => Promise<void> | void
}) {
  const [amount, setAmount] = useState("")
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ type: "error" | "success"; text: string } | null>(null)

  const submit = async () => {
    if (!episode) return
    setMessage(null)
    const numeric = Number(amount.trim())
    if (!Number.isFinite(numeric) || numeric <= 0) {
      setMessage({ type: "error", text: "初始风险必须是有限正数" })
      return
    }
    setSaving(true)
    try {
      const result = await backfillInitialRisk(episode.episodeKey, revision, numeric)
      await onSaved(result)
      setMessage({ type: "success", text: "已补录并固定，之后不会随止损或风险比例变化" })
    } catch (error) {
      setMessage({ type: "error", text: error instanceof Error ? error.message : String(error) })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>补录初始风险 · {episode?.episodeKey ?? ""}</DialogTitle>
          <DialogDescription>
            {episode?.symbol} 的这笔历史轮次缺少 I 列初始风险（多为单边了结，开仓成交不在已导入报表内）。
            补录一次后冻结，R = 已实现 HKD ÷ 初始风险。
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          <Label htmlFor="backfill-risk">Initial Risk HKD</Label>
          <Input
            id="backfill-risk"
            inputMode="decimal"
            value={amount}
            placeholder="例如 443.17"
            disabled={saving}
            onChange={(event) => setAmount(event.target.value)}
          />
          <p className="text-xs text-muted-foreground">
            已实现：{formatNumber(episode?.realizedHkd ?? null, " HKD")}
          </p>
        </div>
        {message ? (
          <p role={message.type === "error" ? "alert" : "status"} className={message.type === "error" ? "text-sm text-destructive" : "text-sm"}>
            {message.text}
          </p>
        ) : null}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>关闭</Button>
          <Button type="button" onClick={submit} disabled={saving}>
            {saving ? "保存中…" : "补录并冻结"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
