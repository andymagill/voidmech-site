import { MEDIA_KEY } from './endpoints/media'

/**
 * Pictures and clips in release notes. The game repo's release tooling takes a
 * shot of a change, uploads it to the site's R2 bucket and writes an image line
 * under the change's bullet in `CHANGELOG.md`, which reaches
 * `content/releases/<version>.md` unchanged:
 *
 *   - A harpoon on the mining column.
 *     ![A harpoon on the mining column.](https://voidmech.com/media/voidmech-0-6-0-290-harpoon-1a2b3c4d.jpg)
 *
 * A change with a clip links the picture to it, `[![alt](<picture>)](<clip>)`,
 * so every plain-Markdown copy of the notes (GitHub, Reddit, itch.io) plays it
 * on a click; the site plays it in the picture's place.
 *
 * Only the site's own media is shown (`/media/<key>`, or the same path on
 * https://voidmech.com), so the notes cannot pull in outside content: an image
 * line with any other source shows its alt text. `scripts/release-announcement.mjs`
 * applies the same rule to the Reddit, itch.io and Discord copies.
 */

/** A picture the site shows, with its clip if it has one. `src` and `clip` are `/media/<key>` paths. */
export type ReleasePicture = { alt: string; src: string; clip?: string }

/** An image line as written, before its sources are checked. */
export type ImageLine = { alt: string; src: string; clip?: string; indented: boolean }

const MEDIA_URL = /^(?:https:\/\/voidmech\.com)?\/media\/([^/?#]+)$/
const PICTURE_TYPES = ['jpg', 'webp']
const CLIP_TYPES = ['mp4', 'webm']

/** `/media/<key>` for a picture or clip on the site, or null for anything else. */
export function mediaPath(url: string, kind: 'picture' | 'clip'): string | null {
  const key = MEDIA_URL.exec(url)?.[1]
  if (!key || !MEDIA_KEY.test(key)) return null
  const extension = key.slice(key.lastIndexOf('.') + 1)
  return (kind === 'picture' ? PICTURE_TYPES : CLIP_TYPES).includes(extension) ? `/media/${key}` : null
}

const IMAGE_LINE =
  /^(\s*)(?:!\[([^\]]*)\]\(([^)\s]+)\)|\[!\[([^\]]*)\]\(([^)\s]+)\)\]\(([^)\s]+)\))\s*$/

/** The line as an image line (`![alt](src)` or `[![alt](src)](clip)`, alone on it), or null. */
export function parseImageLine(line: string): ImageLine | null {
  const match = IMAGE_LINE.exec(line)
  if (!match) return null
  const [, indent, alt, src, linkedAlt, linkedSrc, clip] = match
  return src !== undefined
    ? { alt, src, indented: indent.length > 0 }
    : { alt: linkedAlt, src: linkedSrc, clip, indented: indent.length > 0 }
}

/**
 * What the site shows for an image line: its picture (and clip, when that too is
 * on the site), or null when the picture is not, and only the alt text is shown.
 */
export function linePicture(line: ImageLine): ReleasePicture | null {
  const src = mediaPath(line.src, 'picture')
  if (!src) return null
  const clip = line.clip === undefined ? null : mediaPath(line.clip, 'clip')
  return clip ? { alt: line.alt, src, clip } : { alt: line.alt, src }
}

/** Every image line in a release body, in order, outside code fences. */
export function imageLines(body: string): ImageLine[] {
  const lines: ImageLine[] = []
  let inFence = false
  for (const line of body.replace(/\r\n?/g, '\n').split('\n')) {
    if (line.trimStart().startsWith('```')) inFence = !inFence
    else if (!inFence) {
      const image = parseImageLine(line)
      if (image) lines.push(image)
    }
  }
  return lines
}

/** The pictures a release body shows, in order. */
export function releasePictures(body: string): ReleasePicture[] {
  return imageLines(body).flatMap((line) => linePicture(line) ?? [])
}
