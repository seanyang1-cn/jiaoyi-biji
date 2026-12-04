// Astryx tokens are written to `:root` in the distributed stylesheet, which
// would leak `--color-*` etc. into the shadcn theme. Scoping them to `.astryx-scope`
// keeps Astryx components working while the rest of the site keeps its own variables.
import astryxCss from "@astryxdesign/core/astryx.css?raw"

const STYLE_ID = "astryx-scoped-styles"
const SCOPED_SELECTORS = astryxCss.replace(/:root,/g, ".astryx-scope,")

const SCOPING_RULES = `
.astryx-scope { color-scheme: light; }
.dark .astryx-scope { color-scheme: dark; }
.astryx-scope div:has(> [data-article-scroll]) { min-width: 0; }
`

function ensureAstryxStyles() {
  if (typeof document === "undefined" || document.getElementById(STYLE_ID)) return
  const style = document.createElement("style")
  style.id = STYLE_ID
  style.textContent = SCOPED_SELECTORS + SCOPING_RULES
  document.head.appendChild(style)
}

export function AstryxScope({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  ensureAstryxStyles()
  return (
    <div className={`astryx-scope ${className ?? ""}`}>
      {children}
    </div>
  )
}
