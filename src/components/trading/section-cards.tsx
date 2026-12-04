import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import type { TradingSnapshot } from "@/data/trading/snapshot"
import { formatNumber, pnlTone } from "@/lib/trading"
import { cn } from "cn"

const gridClasses =
  "grid auto-rows-fr grid-cols-1 gap-4 *:data-[slot=card]:h-full *:data-[slot=card]:bg-gradient-to-t *:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card *:data-[slot=card]:shadow-xs md:grid-cols-2 xl:grid-cols-4"

export function SectionCards({ snapshot }: { snapshot: TradingSnapshot }) {
  const { kpi, remainTotalR, dashboardMetrics } = snapshot
  const stopNav = dashboardMetrics.stopNav
  const stopNavValue = typeof stopNav === "number" && Number.isFinite(stopNav) ? stopNav : null
  const positionCount = typeof kpi[1] === "number" && Number.isFinite(kpi[1])
    ? Math.max(0, Math.trunc(kpi[1]))
    : null
  const navText = formatNumber(kpi[0], " HKD")
  const longNav = navText.length > 18

  return (
    <div className={gridClasses}>
      <Card data-metric-card className="@container/card min-w-0">
        <CardHeader>
          <CardDescription>账户净值</CardDescription>
          <CardTitle
            className={cn(
              "font-semibold tabular-nums tracking-tight break-all",
              longNav
                ? "text-xl @[250px]/card:text-2xl"
                : "text-2xl @[250px]/card:text-3xl",
            )}
          >
            {navText}
          </CardTitle>
          <p
            className="text-xs break-all text-muted-foreground"
            title={stopNavValue === null ? "缺少止损或行情数据，止损后净值无法计算" : undefined}
          >
            止损后净值：{stopNavValue === null ? "—" : formatNumber(stopNavValue, " HKD")}
          </p>
        </CardHeader>
      </Card>
      <Card data-metric-card className="@container/card min-w-0">
        <CardHeader>
          <CardDescription>未实现盈亏</CardDescription>
          <CardTitle
            className={`text-2xl font-semibold tabular-nums break-words tracking-tight @[250px]/card:text-3xl ${pnlTone(kpi[2])}`}
          >
            {formatNumber(kpi[2], " HKD", true)}
          </CardTitle>
        </CardHeader>
      </Card>
      <Card data-metric-card className="@container/card min-w-0">
        <CardHeader>
          <CardDescription className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>Remain 总 R</span>
            {dashboardMetrics.missing.length > 0 ? (
              <TooltipProvider delayDuration={0}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      className="text-xs text-muted-foreground underline decoration-dotted underline-offset-4 outline-none focus-visible:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
                      aria-label="止损未完整，查看缺失止损详情"
                    >
                      止损未完整
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>
                    未设止损：{dashboardMetrics.missing.join("、")}
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            ) : null}
          </CardDescription>
          <CardTitle
            className={`text-2xl font-semibold tabular-nums break-words tracking-tight @[250px]/card:text-3xl ${pnlTone(remainTotalR ?? null)}`}
          >
            {formatNumber(remainTotalR ?? null, " R", true)}
          </CardTitle>
        </CardHeader>
      </Card>
      <Card data-metric-card className="@container/card min-w-0">
        <CardHeader>
          <CardDescription>持仓总数</CardDescription>
          <CardTitle className="text-2xl font-semibold tabular-nums break-words tracking-tight @[250px]/card:text-3xl">
            {positionCount === null ? "—" : positionCount.toLocaleString("en-US")}
          </CardTitle>
        </CardHeader>
      </Card>
    </div>
  )
}
