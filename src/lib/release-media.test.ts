import { describe, expect, it } from 'vitest'
import { imageLines, linePicture, mediaPath, parseImageLine, releasePictures } from './release-media'

const SHOT = 'https://voidmech.com/media/voidmech-0-6-0-290-harpoon-1a2b3c4d.jpg'
const CLIP = 'https://voidmech.com/media/voidmech-0-6-0-290-harpoon-5e6f7a8b.mp4'

describe('mediaPath', () => {
  it('takes the site media, absolute or root-relative, as a /media path', () => {
    expect(mediaPath(SHOT, 'picture')).toBe('/media/voidmech-0-6-0-290-harpoon-1a2b3c4d.jpg')
    expect(mediaPath('/media/a-1.webp', 'picture')).toBe('/media/a-1.webp')
    expect(mediaPath(CLIP, 'clip')).toBe('/media/voidmech-0-6-0-290-harpoon-5e6f7a8b.mp4')
    expect(mediaPath('/media/a-1.webm', 'clip')).toBe('/media/a-1.webm')
  })

  it.each([
    ['another host', 'https://example.com/media/a.jpg'],
    ['plain http', 'http://voidmech.com/media/a.jpg'],
    ['a look-alike host', 'https://voidmech.com.evil.dev/media/a.jpg'],
    ['a protocol-relative URL', '//voidmech.com/media/a.jpg'],
    ['another path', '/assets/images/a.jpg'],
    ['a key the bucket route refuses', '/media/../secret.jpg'],
    ['an upper-case key', '/media/Shot.jpg'],
    ['a query string', '/media/a.jpg?x=1'],
    ['a clip as a picture', '/media/a.mp4'],
  ])('refuses %s', (_name, url) => {
    expect(mediaPath(url, 'picture')).toBeNull()
  })

  it('refuses a picture as a clip', () => {
    expect(mediaPath(SHOT, 'clip')).toBeNull()
  })
})

describe('parseImageLine', () => {
  it('reads a picture line and a linked clip line, indented or not', () => {
    expect(parseImageLine(`  ![A harpoon](${SHOT})`)).toEqual({ alt: 'A harpoon', src: SHOT, indented: true })
    expect(parseImageLine(`[![A harpoon](${SHOT})](${CLIP})`)).toEqual({
      alt: 'A harpoon',
      src: SHOT,
      clip: CLIP,
      indented: false,
    })
    expect(parseImageLine(`![](${SHOT})`)).toMatchObject({ alt: '' })
  })

  it('takes only a line that is nothing but the image', () => {
    expect(parseImageLine(`See ![a](${SHOT})`)).toBeNull()
    expect(parseImageLine(`![a](${SHOT}) and more`)).toBeNull()
    expect(parseImageLine(`- ![a](${SHOT})`)).toBeNull()
    expect(parseImageLine(`[a](${SHOT})`)).toBeNull()
  })
})

describe('linePicture', () => {
  it('shows the site media, dropping a clip from elsewhere', () => {
    expect(linePicture({ alt: 'a', src: SHOT, clip: CLIP, indented: true })).toEqual({
      alt: 'a',
      src: '/media/voidmech-0-6-0-290-harpoon-1a2b3c4d.jpg',
      clip: '/media/voidmech-0-6-0-290-harpoon-5e6f7a8b.mp4',
    })
    expect(linePicture({ alt: 'a', src: SHOT, clip: 'https://example.com/x.mp4', indented: true })).toEqual({
      alt: 'a',
      src: '/media/voidmech-0-6-0-290-harpoon-1a2b3c4d.jpg',
    })
  })

  it('shows nothing (only the alt text) for a picture from elsewhere', () => {
    expect(linePicture({ alt: 'a', src: 'https://example.com/a.jpg', clip: CLIP, indented: false })).toBeNull()
  })
})

describe('releasePictures', () => {
  it('lists the pictures in order, skipping code fences and outside sources', () => {
    const body = [
      '### Added',
      '- Harpoon',
      `  ![Harpoon](${SHOT})`,
      '- Elsewhere',
      '  ![Elsewhere](https://example.com/a.jpg)',
      '```',
      `![In code](${SHOT})`,
      '```',
      '- Blast',
      `  [![Blast](/media/blast-1.jpg)](/media/blast-2.mp4)`,
    ].join('\n')
    expect(imageLines(body)).toHaveLength(3)
    expect(releasePictures(body)).toEqual([
      { alt: 'Harpoon', src: '/media/voidmech-0-6-0-290-harpoon-1a2b3c4d.jpg' },
      { alt: 'Blast', src: '/media/blast-1.jpg', clip: '/media/blast-2.mp4' },
    ])
  })
})
