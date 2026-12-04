import { lazy, Suspense } from "react"
import {
  BrowserRouter,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
} from "react-router-dom"

import { SiteLayout } from "@/components/site-layout"
import { TradingDataProvider } from "@/components/trading/trading-data"
import {
  DEFAULT_SECTION_TAB,
  SECTION_TABS,
  latestMonthNotePath,
} from "@/data/notes"
import { NotesInboxPage } from "@/pages/notes-inbox-page"

const TradingOverviewPage = lazy(() =>
  import("@/pages/trading/overview-page").then((module) => ({
    default: module.TradingOverviewPage,
  })),
)
const TradingReviewsInboxPage = lazy(() =>
  import("@/pages/trading/review-detail-page").then((module) => ({
    default: module.TradingReviewsInboxPage,
  })),
)

function RedirectKeepSearch({ to }: { to: string }) {
  const { search } = useLocation()
  return <Navigate to={{ pathname: to, search }} replace />
}

/** 旧的月份地址（/notes/YYYY-MM 与 /YYYY-MM）跳到该月最新文章。 */
function LegacyMonthRedirect() {
  const { pathname } = useLocation()
  const target = latestMonthNotePath(pathname)
  return <Navigate to={target ?? "/notes"} replace />
}

export default function App() {
  return (
    <BrowserRouter>
      <Suspense
        fallback={
          <div className="px-8 py-16 text-sm text-muted-foreground">正在加载页面…</div>
        }
      >
        <Routes>
          <Route element={<SiteLayout />}>
            <Route path="/" element={<RedirectKeepSearch to="/trading" />} />
            <Route path="/favorites" element={<Navigate to="/notes?view=favorites" replace />} />
            {/* 笔记：Inbox 双栏。默认栏目不额外增加历史项。 */}
            <Route path="/notes" element={<NotesInboxPage />} />
            {SECTION_TABS.map((tab) => (
              <Route key={tab.id} path={tab.path} element={<NotesInboxPage />} />
            ))}
            <Route path="/notes/:monthId" element={<LegacyMonthRedirect />} />
            {SECTION_TABS.map((tab) => (
              <Route
                key={`legacy-${tab.id}`}
                path={`/${tab.section === "Case Study" ? "case-study" : tab.id}/:slug`}
                element={<NotesInboxPage />}
              />
            ))}
            <Route path="/mindset/:slug" element={<NotesInboxPage />} />
            <Route path="/process/:slug" element={<NotesInboxPage />} />
            <Route path="/case-study/:slug" element={<NotesInboxPage />} />
            {["2026-02", "2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11"].map(
              (monthId) => (
                <Route
                  key={`legacy-${monthId}`}
                  path={`/${monthId}`}
                  element={<LegacyMonthRedirect />}
                />
              ),
            )}
            <Route
              path="/trading"
              element={
                <TradingDataProvider>
                  <Outlet />
                </TradingDataProvider>
              }
            >
              <Route index element={<TradingOverviewPage />} />
              <Route
                path="positions"
                element={<Navigate to="/trading?tab=positions" replace />}
              />
              <Route
                path="closed"
                element={<Navigate to="/trading?tab=closed" replace />}
              />
              <Route path="reviews" element={<TradingReviewsInboxPage />} />
              <Route path="reviews/:episodeKey" element={<TradingReviewsInboxPage />} />
            </Route>
            <Route path="*" element={<Navigate to="/trading" replace />} />
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}

export { DEFAULT_SECTION_TAB }
