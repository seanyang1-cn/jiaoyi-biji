import type { ReactNode } from "react"
import type { Note } from "@/data/notes"

export function articleHeadings(note: Note) {
  return note.body.map((block, index) => ({
    id: `section-${index + 1}`,
    text: block.heading,
  }))
}

function ArticleFigures({
  figures,
}: {
  figures?: { src: string; alt: string; caption: string }[]
}) {
  if (!figures?.length) return null
  return (
    <>
      {figures.map((figure) => (
        <figure key={figure.src}>
          <img
            src={figure.src}
            alt={figure.alt}
            className="h-auto w-full rounded-[var(--radius)] border border-border bg-black object-contain"
          />
          <figcaption>{figure.caption}</figcaption>
        </figure>
      ))}
    </>
  )
}

function sectionId(index: number) {
  return `section-${index + 1}`
}

export function ArticleBody({
  note,
  tocSlot,
  titleAction,
}: {
  note: Note
  tocSlot?: ReactNode
  titleAction?: ReactNode
}) {
  return (
    <>
      <p className="reading-kicker">{note.section}</p>
      <div className="flex items-start justify-between gap-3">
        <h1 className="reading-title min-w-0 flex-1">{note.title}</h1>
        {titleAction ? <div className="shrink-0 pt-1">{titleAction}</div> : null}
      </div>
      <p className="reading-meta">
        {note.dateLabel} · {note.duration} · {note.source}
      </p>
      {tocSlot}
      {note.callout ? (
        <div className="reading-callout">
          <p className="reading-callout-label">交易启示</p>
          <p>{note.callout}</p>
        </div>
      ) : null}
      <ArticleFigures figures={note.figures} />
      {note.body.map((block, index) => (
        <section key={block.heading}>
          <h2 id={sectionId(index)}>{block.heading}</h2>
          {block.paragraphs?.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
          {block.list ? (
            <ul>
              {block.list.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          ) : null}
          <ArticleFigures figures={block.figures} />
        </section>
      ))}
    </>
  )
}
