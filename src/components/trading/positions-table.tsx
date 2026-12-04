import { ChevronDownIcon, ChevronRightIcon, PencilIcon } from "lucide-react"
import { useState } from "react"

import { Pnl } from "@/components/trading/cells"
import { TradingTableScroll } from "@/components/trading/table-scroll"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  POSITION_SUMMARY_FIELDS,
  type PositionGroup,
  type PositionRow,
  type PositionSummary,
} from "@/data/trading/snapshot"
import { cn } from "cn"
import { formatNumber, formatQuantity, pnlTone } from "@/lib/trading"

const HKD_FIELDS = new Set([
  "DownsideHKD",
  "UpsideHKD",
  "PositionValueHKD",
  "UnrealizedHKD",
  "RealizedHKD",
  "EpisodePnLHKD",
])
const PNL_FIELDS = new Set([
  "CurrentR:R",
  "RemainRiskR",
  "UnrealizedHKD",
  "RealizedHKD",
  "EpisodePnLHKD",
])
const TEXT_FIELDS = new Set([
  "Symbol",
  "Theme",
  "TradeType",
  "Direction",
  "EntryDate",
  "Notes",
  "DataCheck",
])

function SummaryCell({ field, value }: { field: string; value: PositionSummary[keyof PositionSummary] }) {
  if (TEXT_FIELDS.has(field)) return <>{value === null ? "—" : String(value)}</>
  if (field === "Unrealized%") {
    return <>{value === null ? "—" : `${(Number(value) * 100).toFixed(1)}%`}</>
  }
  if (field === "DaysOpen") {
    return <>{value === null ? "—" : `${formatNumber(value as number | null, "", false, 0)} d`}</>
  }
  if (field === "NetQty" || field === "CurrentR:R" || field === "RemainRiskR") {
    if (field === "NetQty") return <>{formatQuantity(value as number | null)}</>
    if (field === "CurrentR:R") return <span className={pnlTone(value as number | null)}>{value === null ? "—" : `${formatNumber(value as number | null)}x`}</span>
    return <span className={pnlTone(value as number | null)}>{value === null ? "—" : `${formatNumber(value as number | null)}R`}</span>
  }
  if (HKD_FIELDS.has(field)) {
    return PNL_FIELDS.has(field) ? (
      <Pnl value={value as number | null} suffix=" HKD" />
    ) : (
      <>{formatNumber(value as number | null, " HKD")}</>
    )
  }
  return <>{formatNumber(value as number | null)}</>
}

function LegacyPositionsTable({ positions }: { positions: PositionRow[] }) {
  return (
    <div className="flex flex-col gap-3">
      <p className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
        快照缺少完整持仓字段，请重新同步后再编辑。
      </p>
      <TradingTableScroll label="持仓表格（兼容字段）横向滚动区域">
        <Table disableScroll className="min-w-[820px]">
          <TableHeader className="bg-muted">
            <TableRow>
              {["标的", "方向", "净数量", "成本 USD", "现价 USD", "未实现 HKD", "进场日期", "持仓天数"].map((header, index) => (
                <TableHead key={header} className={cn(index === 0 && "sticky left-0 z-20 bg-muted")} >
                  {header}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {positions.map((row, index) => (
              <TableRow key={`${row[0]}-${index}`}>
                <TableCell className="sticky left-0 z-10 border-r bg-background font-medium">{row[0]}</TableCell>
                <TableCell>{row[1]}</TableCell>
                <TableCell className="text-right tabular-nums">{formatQuantity(row[2])}</TableCell>
                <TableCell className="text-right tabular-nums">{formatNumber(row[3], " USD")}</TableCell>
                <TableCell className="text-right tabular-nums">{formatNumber(row[4], " USD")}</TableCell>
                <TableCell className="text-right tabular-nums"><Pnl value={row[5]} suffix=" HKD" /></TableCell>
                <TableCell>{row[6] || "—"}</TableCell>
                <TableCell className="text-right tabular-nums">{formatNumber(row[7], "", false, 0)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TradingTableScroll>
    </div>
  )
}

export function PositionsTable({
  positionGroups,
  legacyPositions,
  canEdit,
  onEdit,
}: {
  positionGroups?: PositionGroup[]
  legacyPositions: PositionRow[]
  canEdit: boolean
  onEdit: (group: PositionGroup) => void
}) {
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set())
  if (!positionGroups) return <LegacyPositionsTable positions={legacyPositions} />
  if (!positionGroups.length) {
    return <p className="py-12 text-center text-sm text-muted-foreground">当前没有开放持仓</p>
  }
  const toggle = (key: string) => {
    setExpanded((current) => {
      const next = new Set(current)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">共 {positionGroups.length} 笔</p>
      <TradingTableScroll label="当前持仓表格横向滚动区域">
        <Table disableScroll className="min-w-[2380px]">
          <TableHeader className="bg-muted">
            <TableRow>
              {POSITION_SUMMARY_FIELDS.map((field, index) => (
                <TableHead
                  key={field}
                  className={cn("whitespace-nowrap", index === 0 && "sticky left-0 z-20 border-r bg-muted")}
                >
                  {field}
                </TableHead>
              ))}
              {canEdit ? <TableHead>编辑</TableHead> : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {positionGroups.map((group) => {
              const isExpanded = expanded.has(group.groupKey)
              const detailId = `position-detail-${group.groupKey}`
              return (
                <FragmentRows
                  key={group.groupKey}
                  group={group}
                  isExpanded={isExpanded}
                  detailId={detailId}
                  canEdit={canEdit}
                  onToggle={() => toggle(group.groupKey)}
                  onEdit={onEdit}
                />
              )
            })}
          </TableBody>
        </Table>
      </TradingTableScroll>
    </div>
  )
}

function FragmentRows({
  group,
  isExpanded,
  detailId,
  canEdit,
  onToggle,
  onEdit,
}: {
  group: PositionGroup
  isExpanded: boolean
  detailId: string
  canEdit: boolean
  onToggle: () => void
  onEdit: (group: PositionGroup) => void
}) {
  return (
    <>
      <TableRow>
        {POSITION_SUMMARY_FIELDS.map((field, index) => (
          <TableCell
            key={field}
            className={cn(
              "whitespace-nowrap tabular-nums",
              index === 0 && "sticky left-0 z-10 border-r bg-background",
            )}
          >
            {index === 0 ? (
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-7"
                  aria-expanded={isExpanded}
                  aria-controls={detailId}
                  aria-label={`${isExpanded ? "收起" : "展开"} ${group.summary.Symbol} 明细`}
                  onClick={onToggle}
                >
                  {isExpanded ? <ChevronDownIcon /> : <ChevronRightIcon />}
                </Button>
                <span className="font-medium">{group.summary.Symbol}</span>
              </div>
            ) : (
              <SummaryCell field={field} value={group.summary[field]} />
            )}
          </TableCell>
        ))}
        {canEdit ? (
          <TableCell>
            <Button type="button" variant="outline" size="sm" onClick={() => onEdit(group)}>
              <PencilIcon />
              编辑
            </Button>
          </TableCell>
        ) : null}
      </TableRow>
      {isExpanded ? (
        <TableRow id={detailId}>
          <TableCell colSpan={POSITION_SUMMARY_FIELDS.length + (canEdit ? 1 : 0)} className="bg-muted/30 p-0">
            <div className="px-4 py-3">
              {group.details.length ? (
                <Table disableScroll className="min-w-[720px] bg-background">
                  <TableHeader>
                    <TableRow>
                      {["日期", "买卖方向", "动作", "时间", "数量", "成交价", "已实现 HKD", "备注"].map((header) => (
                        <TableHead key={header}>{header}</TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {group.details.map((detail, index) => (
                      <TableRow key={`${detail.date}-${detail.action}-${index}`}>
                        <TableCell>{detail.date || "—"}</TableCell>
                        <TableCell>{detail.buySell}</TableCell>
                        <TableCell>{detail.action}</TableCell>
                        <TableCell>{detail.time || "—"}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatQuantity(detail.qty)}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatNumber(detail.price, " USD")}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          <Pnl value={detail.realizedHKD} suffix=" HKD" />
                        </TableCell>
                        <TableCell className="whitespace-normal">{detail.notes || "—"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <p className="text-sm text-muted-foreground">暂无明细</p>
              )}
            </div>
          </TableCell>
        </TableRow>
      ) : null}
    </>
  )
}
