import { EditPositionFields } from "@/components/trading/edit-position-fields"
import type { TradingEditorEntry } from "@/data/trading/snapshot"

export function EditPositionDialog({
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
  return (
    <EditPositionFields
      key={`${symbol}-${open ? "open" : "closed"}`}
      open={open}
      onOpenChange={onOpenChange}
      symbol={symbol}
      editor={editor}
      saving={saving}
      onSave={onSave}
    />
  )
}
