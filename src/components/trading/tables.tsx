import { TradingTableScroll } from "@/components/trading/table-scroll"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import type { TradingSnapshot } from "@/data/trading/snapshot"
import { periodValue } from "@/lib/trading"

export function PeriodStatsTable({ period }: { period: TradingSnapshot["period"] }) {
  const headers = period[0] ?? []
  const rows = period.slice(1)
  if (!rows.length) {
    return (
      <p className="py-12 text-center text-sm text-muted-foreground">暂无时段统计</p>
    )
  }
  return (
    <TradingTableScroll label="时段统计表格横向滚动区域">
      <Table disableScroll className="min-w-[520px]">
        <TableHeader className="bg-muted">
          <TableRow>
            {headers.map((header, index) => (
              <TableHead key={index}>{header}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row, rowIndex) => (
            <TableRow key={String(row[0])}>
              {row.map((value, columnIndex) => (
                <TableCell
                  key={columnIndex}
                  className={columnIndex > 0 ? "text-right tabular-nums" : ""}
                >
                  {periodValue(value, rowIndex, columnIndex)}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TradingTableScroll>
  )
}
