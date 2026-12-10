import type { ReactNode } from 'react'
import { linePicture, parseImageLine, type ReleasePicture } from '#/lib/release-media'
import ClipFigure from './ClipFigure'
import ScreenshotFigure from './ScreenshotFigure'

/**
 * Renders the small Markdown subset used by changelog sections: headings,
 * bullet and numbered lists, paragraphs, fenced code, and inline code, bold,
 * italic and links. Output is React elements, never an HTML string, so text
 * from the changelog cannot inject markup; only `http(s)` and root-relative
 * link targets are linked.
 *
 * An image line (`![alt](src)` or `[![alt](src)](clip)`, alone on its line)
 * shows its picture, or plays its clip, only when the source is the site's own
 * media (`#/lib/release-media`); any other shows its alt text. Indented under a
 * bullet, it belongs to that bullet. An image in the middle of text shows its
 * alt text.
 *
 * Every heading renders at one level, `headingLevel` (default `h3`), so the
 * caller can nest changelog headings under its own release heading.
 * Nested lists are flattened to one level.
 */

const INLINE =
  /\[!\[([^\]]*)\]\([^)\s]*\)\]\([^)\s]*\)|!\[([^\]]*)\]\([^)\s]*\)|`([^`]+)`|\*\*([^*]+)\*\*|(?:\*([^*\s][^*]*)\*|(?<![A-Za-z0-9])_([^_\s][^_]*)_(?![A-Za-z0-9]))|\[([^\]]+)\]\(([^)\s]+)\)/g

function safeHref(href: string): string | null {
  return /^(https?:\/\/|\/(?!\/))/i.test(href) ? href : null
}

function inline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = []
  let last = 0
  let index = 0

  for (const match of text.matchAll(INLINE)) {
    if (match.index > last) nodes.push(text.slice(last, match.index))
    const key = `${keyPrefix}-${index++}`
    const [, linkedAlt, imageAlt, code, bold, italicStar, italicUnderscore, label, href] = match

    if (linkedAlt !== undefined || imageAlt !== undefined) {
      nodes.push(linkedAlt ?? imageAlt)
    } else if (code !== undefined) {
      nodes.push(
        <code key={key} className="bg-[var(--vm-space)] px-1 font-mono text-[0.9em] text-[var(--vm-cyan)]">
          {code}
        </code>,
      )
    } else if (bold !== undefined) {
      nodes.push(<strong key={key}>{inline(bold, key)}</strong>)
    } else if (italicStar !== undefined || italicUnderscore !== undefined) {
      nodes.push(<em key={key}>{inline(italicStar ?? italicUnderscore, key)}</em>)
    } else {
      const safe = safeHref(href)
      nodes.push(
        safe ? (
          <a key={key} href={safe} rel="noreferrer" className="text-[var(--vm-cyan)] underline">
            {label}
          </a>
        ) : (
          label
        ),
      )
    }
    last = match.index + match[0].length
  }

  if (last < text.length) nodes.push(text.slice(last))
  return nodes
}

type ListItem = { text: string; pictures: ReleasePicture[] }

type Block =
  | { type: 'heading'; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'list'; ordered: boolean; items: ListItem[] }
  | { type: 'code'; text: string }
  | { type: 'picture'; picture: ReleasePicture }
  | { type: 'alt'; text: string }

function parseBlocks(source: string): Block[] {
  const blocks: Block[] = []
  const lines = source.replace(/\r\n?/g, '\n').split('\n')

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    if (!line.trim()) continue

    if (line.trimStart().startsWith('```')) {
      const code: string[] = []
      for (i++; i < lines.length && !lines[i].trimStart().startsWith('```'); i++) code.push(lines[i])
      blocks.push({ type: 'code', text: code.join('\n') })
      continue
    }

    const image = parseImageLine(line)
    if (image) {
      const picture = linePicture(image)
      const previous = blocks[blocks.length - 1]
      if (!picture) blocks.push({ type: 'alt', text: image.alt })
      else if (image.indented && previous?.type === 'list') previous.items[previous.items.length - 1].pictures.push(picture)
      else blocks.push({ type: 'picture', picture })
      continue
    }

    const heading = /^#{1,6}\s+(.*?)\s*#*\s*$/.exec(line)
    if (heading) {
      blocks.push({ type: 'heading', text: heading[1] })
      continue
    }

    const item = /^\s*(?:([-*+])|\d+[.)])\s+(.*)$/.exec(line)
    if (item) {
      const ordered = !item[1]
      const previous = blocks[blocks.length - 1]
      const listItem = { text: item[2], pictures: [] }
      if (previous?.type === 'list' && previous.ordered === ordered) previous.items.push(listItem)
      else blocks.push({ type: 'list', ordered, items: [listItem] })
      continue
    }

    const previous = blocks[blocks.length - 1]
    const continuesParagraph = previous?.type === 'paragraph' && lines[i - 1]?.trim()
    if (continuesParagraph) previous.text += ` ${line.trim()}`
    else blocks.push({ type: 'paragraph', text: line.trim() })
  }

  return blocks
}

/** A picture from the notes, or its clip, at 16:9 (the game's shots); the text beside it is its caption. */
function PictureFigure({ picture, className = '' }: { picture: ReleasePicture; className?: string }) {
  const image = { src: picture.src, alt: picture.alt, caption: picture.alt }
  const frame = `aspect-video max-w-2xl ${className}`
  return picture.clip ? (
    <ClipFigure image={image} clip={picture.clip} showCaption={false} className={frame} />
  ) : (
    <ScreenshotFigure image={image} showCaption={false} className={frame} />
  )
}

type MarkdownProps = {
  source: string
  /** Level for every heading in `source`; one below the heading that introduces it. */
  headingLevel?: 2 | 3 | 4 | 5 | 6
}

export function Markdown({ source, headingLevel = 3 }: MarkdownProps) {
  const Heading = `h${headingLevel}` as const
  return (
    <div className="space-y-3 text-sm leading-7 text-vm-text">
      {parseBlocks(source).map((block, index) => {
        const key = `b${index}`
        switch (block.type) {
          case 'heading':
            return (
              <Heading
                key={key}
                className="m-0 pt-2 font-mono text-[11px] uppercase tracking-[0.2em] text-[var(--vm-cyan)]"
              >
                {inline(block.text, key)}
              </Heading>
            )
          case 'list': {
            const List = block.ordered ? 'ol' : 'ul'
            return (
              <List
                key={key}
                className={`m-0 space-y-1 pl-5 ${block.ordered ? 'list-decimal' : 'list-disc'}`}
              >
                {block.items.map((item, itemIndex) => (
                  <li key={itemIndex}>
                    {inline(item.text, `${key}-${itemIndex}`)}
                    {item.pictures.map((picture) => (
                      <PictureFigure key={picture.src} picture={picture} className="mb-2 mt-3" />
                    ))}
                  </li>
                ))}
              </List>
            )
          }
          case 'picture':
            return <PictureFigure key={key} picture={block.picture} />
          case 'alt':
            return (
              <p key={key} className="m-0">
                {block.text}
              </p>
            )
          case 'code':
            return (
              <pre key={key} className="m-0 overflow-x-auto bg-[var(--vm-space)] p-3 font-mono text-xs">
                <code>{block.text}</code>
              </pre>
            )
          default:
            return (
              <p key={key} className="m-0">
                {inline(block.text, key)}
              </p>
            )
        }
      })}
    </div>
  )
}
