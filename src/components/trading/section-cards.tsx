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

const gridClasses =
  "grid grid-cols-1 gap-4 *:data-[slot=card]:bg-gradient-to-t *:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card *:data-[slot=card]:shadow-xs md:grid-cols-3"

export function SectionCards({ snapshot }: { snapshot: TradingSnapshot }) {
  const { kpi, remainTotalR, dashboardMetrics } = snapshot
  const fields = [
    { label: "账户净值", value: kpi[0], suffix: " HKD", signed: false },
    { label: "未实现盈亏", value: kpi[2], suffix: " HKD", signed: true },
  ]

  return (
    <div className={gridClasses}>
      {fields.map((field) => (
        <Card key={field.label} data-metric-card className="@container/card min-w-0">
          <CardHeader>
            <CardDescription>{field.label}</CardDescription>
            <CardTitle
              className={`text-2xl font-semibold tabular-nums break-words tracking-tight @[250px]/card:text-3xl ${field.signed ? pnlTone(field.value) : ""}`}
            >
              {formatNumber(field.value, field.suffix, field.signed)}
            </CardTitle>
          </CardHeader>
        </Card>
      ))}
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
    </div>
  )
}

