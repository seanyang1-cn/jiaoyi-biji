import * as React from "react"
import {
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  useReactTable,
  type ColumnDef,
} from "@tanstack/react-table"
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronsLeftIcon,
  ChevronsRightIcon,
} from "lucide-react"

import { Pnl, ReviewCell, SymbolCell, TradeDate } from "@/components/trading/cells"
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
import type { ClosedRow, TradingSnapshot } from "@/data/trading/snapshot"
import { clampPageIndex, formatNumber } from "@/lib/trading"

const PAGE_SIZE = 20

type ClosedTableRow = {
  row: ClosedRow
  entryTime: string | null | undefined
  exitTime: string | null | undefined
}

function buildColumns(
  onBackfillRisk?: (row: ClosedRow) => void,
  initialRiskByKey?: Record<string, number | null>,
): ColumnDef<ClosedTableRow>[] {
  return [
  {
    id: "symbol",
    header: "标的 / EpisodeKey",
    cell: ({ row }) => (
      <SymbolCell symbol={row.original.row[0]} episodeKey={row.original.row[10]} />
    ),
  },
  { id: "direction", header: "方向", cell: ({ row }) => row.original.row[1] },
  {
    id: "entry",
    header: () => <div className="text-right">进场 USD</div>,
    cell: ({ row }) => (
      <span className="block text-right tabular-nums">
        {formatNumber(row.original.row[2], " USD")}
      </span>
    ),
  },
  {
    id: "exit",
    header: () => <div className="text-right">出场 USD</div>,
    cell: ({ row }) => (
      <span className="block text-right tabular-nums">
        {formatNumber(row.original.row[3], " USD")}
      </span>
    ),
  },
  {
    id: "entryDate",
    header: "进场日期（上海时间）",
    cell: ({ row }) => (
      <TradeDate date={row.original.row[6]} time={row.original.entryTime} />
    ),
  },
  {
    id: "exitDate",
    header: "出场日期（上海时间）",
    cell: ({ row }) => (
      <TradeDate date={row.original.row[7]} time={row.original.exitTime} />
    ),
  },
  {
    id: "days",
    header: () => <div className="text-right">持仓天数</div>,
    cell: ({ row }) => (
      <span className="block text-right tabular-nums">
        {formatNumber(row.original.row[8], "", false, 0)}
      </span>
    ),
  },
  {
    id: "realized",
    header: () => <div className="text-right">Realized HKD</div>,
    cell: ({ row }) => (
      <span className="block text-right tabular-nums">
        <Pnl value={row.original.row[5]} suffix=" HKD" />
      </span>
    ),
  },
  {
    id: "r",
    header: () => <div className="text-right">R</div>,
    cell: ({ row }) => (
      <span className="flex items-center justify-end gap-2 text-right tabular-nums">
        <Pnl value={row.original.row[4]} suffix="R" />
        {(initialRiskByKey ? initialRiskByKey[row.original.row[10]] == null : row.original.row[4] === null) && onBackfillRisk ? (
          <Button type="button" variant="outline" size="sm" onClick={() => onBackfillRisk(row.original.row)}>
            补录 1R
          </Button>
        ) : null}
      </span>
    ),
  },
  {
    id: "review",
    header: "复盘",
    cell: ({ row }) => <ReviewCell episodeKey={row.original.row[10]} />,
  },
  ]
}

export function ClosedDataTable({
  closed,
  closedTimes,
  canBackfill = false,
  onBackfillRisk,
  initialRiskByKey,
}: {
  closed: ClosedRow[]
  closedTimes: TradingSnapshot["closedTimes"]
  canBackfill?: boolean
  onBackfillRisk?: (row: ClosedRow) => void
  initialRiskByKey?: Record<string, number | null>
}) {
  const columns = React.useMemo(
    () => buildColumns(canBackfill ? onBackfillRisk : undefined, initialRiskByKey),
    [canBackfill, onBackfillRisk, initialRiskByKey],
  )
  const data = React.useMemo<ClosedTableRow[]>(
    () =>
      closed.map((row) => ({
        row,
        entryTime: closedTimes[row[10]]?.entry,
        exitTime: closedTimes[row[10]]?.exit,
      })),
    [closed, closedTimes],
  )
  const [pagination, setPagination] = React.useState({
    pageIndex: 0,
    pageSize: PAGE_SIZE,
  })
  const pageCount = Math.max(1, Math.ceil(data.length / pagination.pageSize))
  const pageIndex = clampPageIndex(pagination.pageIndex, data.length, pagination.pageSize)
  const table = useReactTable({
    data,
    columns,
    state: { pagination: { ...pagination, pageIndex } },
    onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    autoResetPageIndex: false,
    getRowId: (item) => item.row[10],
  })

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <TradingTableScroll label="全部已平仓表格横向滚动区域">
        <Table disableScroll className="min-w-[1080px]">
          <TableHeader className="bg-muted">
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableHead key={header.id}>
                    {header.isPlaceholder
                      ? null
                      : flexRender(header.column.columnDef.header, header.getContext())}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow key={row.id}>
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={columns.length} className="h-24 text-center">
                  暂无已平仓记录
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TradingTableScroll>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-muted-foreground">
          共 {table.getFilteredRowModel().rows.length} 笔 · 每页 {PAGE_SIZE} 笔
        </p>
        <div className="ml-auto flex items-center gap-4">
          <p className="text-sm font-medium">
            第 {table.getState().pagination.pageIndex + 1} / {pageCount} 页
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              className="hidden size-8 p-0 lg:flex"
              onClick={() => table.setPageIndex(0)}
              disabled={!table.getCanPreviousPage()}
            >
              <span className="sr-only">第一页</span>
              <ChevronsLeftIcon />
            </Button>
            <Button
              variant="outline"
              size="icon"
              className="size-8"
              onClick={() => table.previousPage()}
              disabled={!table.getCanPreviousPage()}
            >
              <span className="sr-only">上一页</span>
              <ChevronLeftIcon />
            </Button>
            <Button
              variant="outline"
              size="icon"
              className="size-8"
              onClick={() => table.nextPage()}
              disabled={!table.getCanNextPage()}
            >
              <span className="sr-only">下一页</span>
              <ChevronRightIcon />
            </Button>
            <Button
              variant="outline"
              className="hidden size-8 p-0 lg:flex"
              onClick={() => table.setPageIndex(pageCount - 1)}
              disabled={!table.getCanNextPage()}
            >
              <span className="sr-only">最后一页</span>
              <ChevronsRightIcon />
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
