import { Fragment } from 'react'
import { Link } from '@tanstack/react-router'
import { SectionHeading } from '#/components/ui/section-heading'
import type { LegalBlock, LegalDocument, LegalInline } from '#/content/legal'

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

/** `2026-12-10` → `10 December 2026`, the same on the server and in every browser (no locale). */
export function legalDate(isoDay: string): string {
  const [year, month, day] = isoDay.split('-').map(Number)
  return `${day} ${MONTHS[month - 1]} ${year}`
}

const linkClass = 'text-[var(--vm-cyan)] underline underline-offset-4 hover:text-[var(--vm-white)]'

function Inline({ part }: { part: LegalInline }) {
  if (typeof part === 'string') return <>{part}</>
  if ('to' in part) {
    return (
      <Link to={part.to} className={linkClass}>
        {part.text}
      </Link>
    )
  }
  const external = !part.href.startsWith('mailto:')
  return (
    <a href={part.href} className={linkClass} {...(external ? { target: '_blank', rel: 'noreferrer' } : {})}>
      {part.text}
    </a>
  )
}

function Text({ text }: { text: string | ReadonlyArray<LegalInline> }) {
  if (typeof text === 'string') return <>{text}</>
  return (
    <>
      {text.map((part, index) => (
        <Inline key={index} part={part} />
      ))}
    </>
  )
}

function Block({ block }: { block: LegalBlock }) {
  if (typeof block === 'object' && 'list' in block) {
    return (
      <ul className="mt-4 space-y-3 text-base leading-8 text-vm-text">
        {block.list.map((item, index) => (
          <li key={index} className="flex gap-3">
            <span aria-hidden="true" className="mt-3 h-2 w-2 shrink-0 rounded-full bg-[var(--vm-cyan)]" />
            <span>
              <Text text={item} />
            </span>
          </li>
        ))}
      </ul>
    )
  }
  return (
    <p className="mb-0 mt-4 text-base leading-8 text-vm-text">
      <Text text={block} />
    </p>
  )
}

/**
 * One legal document (`src/content/legal.ts`): the title (h1) with its version
 * and date, the intro, a contents list, then each section (h2, with an anchor)
 * and its subsections (h3).
 */
export function LegalPage({ document: doc }: { document: LegalDocument }) {
  return (
    <main className="vm-wrap pb-16 pt-10">
      <article className="vm-panel max-w-4xl p-6 md:p-8">
        <SectionHeading
          level={1}
          eyebrow={`Version ${doc.version}`}
          title={doc.title}
        />
        <p className="m-0 font-mono text-xs uppercase tracking-[0.18em] text-vm-text-muted">
          In effect from <time dateTime={doc.date}>{legalDate(doc.date)}</time>
        </p>

        {doc.intro.map((block, index) => (
          <Block key={index} block={block} />
        ))}

        <nav className="mt-8 border-t border-[var(--vm-slate)] pt-6" aria-labelledby="legal-contents">
          <p id="legal-contents" className="vm-kicker m-0">
            Contents
          </p>
          <ol className="mt-3 space-y-1 pl-0 text-sm leading-7">
            {doc.sections.map((section) => (
              <li key={section.id} className="list-none">
                <a href={`#${section.id}`} className={linkClass}>
                  {section.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        {doc.sections.map((section) => (
          <section
            key={section.id}
            id={section.id}
            className="mt-10 scroll-mt-24 border-t border-[var(--vm-slate)] pt-8"
            aria-labelledby={`${section.id}-title`}
          >
            <h2 id={`${section.id}-title`} className="m-0 font-mono text-2xl tracking-[0.04em] text-[var(--vm-white)]">
              {section.title}
            </h2>
            {section.blocks.map((block, index) => (
              <Block key={index} block={block} />
            ))}
            {section.subsections?.map((subsection) => (
              <Fragment key={subsection.title}>
                <h3 className="mb-0 mt-8 font-mono text-lg tracking-[0.04em] text-[var(--vm-white)]">
                  {subsection.title}
                </h3>
                {subsection.blocks.map((block, index) => (
                  <Block key={index} block={block} />
                ))}
              </Fragment>
            ))}
          </section>
        ))}
      </article>
    </main>
  )
}
