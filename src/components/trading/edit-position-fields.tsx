import { useState } from "react"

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
import { Textarea } from "@/components/ui/textarea"
import type { TradingEditorEntry } from "@/data/trading/snapshot"

function stopText(value: number | null | undefined) {
  return value === null || value === undefined ? "" : String(value)
}

function sameStop(left: number | null, right: number | null) {
  if (left === null || right === null) return left === right
  return Math.abs(left - right) <= 1e-9 * Math.max(1, Math.abs(left), Math.abs(right))
}

function parseStop(value: string, label: string, original: number | null) {
  const text = value.trim()
  if (!text) {
    if (original !== null) throw new Error(`不支持清空已有 ${label}`)
    return null
  }
  const numeric = Number(text)
  if (!Number.isFinite(numeric) || numeric <= 0) throw new Error(`${label} 必须是有限正数`)
  return numeric
}

export function EditPositionFields({
  open,
  onOpenChange,
  symbol,
  editor,
  saving,
  onSave,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  symbol: string
  editor: TradingEditorEntry | undefined
  saving: boolean
  onSave: (changes: Record<string, unknown>) => Promise<{ changed: boolean; fields?: Record<string, { value: unknown }> }>
}) {
  const originalInitial = (editor?.initialStop.value as number | null | undefined) ?? null
  const originalMoving = (editor?.movingStop.value as number | null | undefined) ?? null
  const originalTarget = (editor?.target.value as number | null | undefined) ?? null
  const originalTheme = (editor?.theme.value as string | null | undefined) ?? null
  const originalTradeType = (editor?.tradetype.value as string | null | undefined) ?? null
  const originalNotes = (editor?.notes.value as string | null | undefined) ?? null

  const [initialStop, setInitialStop] = useState(() => stopText(originalInitial))
  const [movingStop, setMovingStop] = useState(() => stopText(originalMoving))
  const [target, setTarget] = useState(() => stopText(originalTarget))
  const [theme, setTheme] = useState(() => originalTheme ?? "")
  const [tradeType, setTradeType] = useState(() => originalTradeType ?? "")
  const [notes, setNotes] = useState(() => originalNotes ?? "")
  const [message, setMessage] = useState<{ type: "error" | "success" | "info"; text: string } | null>(null)

  const submit = async () => {
    setMessage(null)
    if (!editor) {
      setMessage({ type: "error", text: "当前持仓没有可编辑字段，请刷新后重试" })
      return
    }
    try {
      const initial = parseStop(initialStop, "Initial Stop", originalInitial)
      const moving = parseStop(movingStop, "Moving Stop", originalMoving)
      const nextTarget = parseStop(target, "Target", originalTarget)
      const changes: Record<string, unknown> = {}
      if (!sameStop(initial, originalInitial)) changes.initialStop = initial
      if (!sameStop(moving, originalMoving)) changes.movingStop = moving
      if (!sameStop(nextTarget, originalTarget)) changes.target = nextTarget
      if (theme.trim() !== (originalTheme ?? "")) changes.theme = theme.trim()
      if (tradeType.trim() !== (originalTradeType ?? "")) changes.tradetype = tradeType.trim()
      if (notes.trim() !== (originalNotes ?? "")) changes.notes = notes.trim()
      if (!Object.keys(changes).length) {
        setMessage({ type: "info", text: "没有需要保存的修改" })
        return
      }
      const response = await onSave(changes)
      if (!response.changed) {
        setMessage({ type: "info", text: "没有需要保存的修改" })
        return
      }
      setMessage({ type: "success", text: "已保存，交易数据已更新（无需重算 Excel）" })
    } catch (error) {
      setMessage({ type: "error", text: error instanceof Error ? error.message : String(error) })
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{symbol} · 编辑持仓</DialogTitle>
          <DialogDescription>
            修改直接写入网站数据库，保存后立即生效；已平仓历史不受影响。
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="flex flex-col gap-2">
              <Label htmlFor="position-initial-stop">Initial Stop USD</Label>
              <Input
                id="position-initial-stop"
                inputMode="decimal"
                value={initialStop}
                onChange={(event) => setInitialStop(event.target.value)}
                disabled={saving}
              />
              <p className="text-xs text-muted-foreground">
                来源：{editor?.initialStop.sourceLabel ?? "设置"}
                {editor?.initialStop.source === "plan" ? `（关联计划 ${editor.initialStop.planId ?? ""}）` : ""}
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="position-moving-stop">Moving Stop USD</Label>
              <Input
                id="position-moving-stop"
                inputMode="decimal"
                value={movingStop}
                onChange={(event) => setMovingStop(event.target.value)}
                disabled={saving}
              />
              <p className="text-xs text-muted-foreground">来源：{editor?.movingStop.sourceLabel ?? "设置"}</p>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="position-target">Target USD</Label>
              <Input
                id="position-target"
                inputMode="decimal"
                value={target}
                onChange={(event) => setTarget(event.target.value)}
                disabled={saving}
              />
              <p className="text-xs text-muted-foreground">
                来源：{editor?.target.sourceLabel ?? "设置"}
                {editor?.target.source === "plan" ? `（关联计划 ${editor?.target.planId ?? ""}）` : ""}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="position-theme">Theme</Label>
              <Input
                id="position-theme"
                value={theme}
                maxLength={200}
                onChange={(event) => setTheme(event.target.value)}
                disabled={saving}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="position-tradetype">TradeType</Label>
              <Input
                id="position-tradetype"
                value={tradeType}
                maxLength={40}
                placeholder="如 swing / day"
                onChange={(event) => setTradeType(event.target.value)}
                disabled={saving}
              />
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="position-notes">Notes</Label>
            <Textarea
              id="position-notes"
              value={notes}
              maxLength={500}
              rows={3}
              onChange={(event) => setNotes(event.target.value)}
              disabled={saving}
            />
            <p className="text-xs text-muted-foreground">{notes.length}/500</p>
          </div>
          {message ? (
            <p
              role={message.type === "error" ? "alert" : "status"}
              className={
                message.type === "error"
                  ? "text-sm text-destructive"
                  : message.type === "success"
                    ? "text-sm text-foreground"
                    : "text-sm text-muted-foreground"
              }
            >
              {message.text}
            </p>
          ) : null}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            关闭
          </Button>
          <Button type="button" onClick={submit} disabled={saving}>
            {saving ? "保存中…" : "保存"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
