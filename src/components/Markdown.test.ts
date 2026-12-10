import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { Markdown } from './Markdown'

const html = (source: string, headingLevel?: 3 | 4) =>
  renderToStaticMarkup(createElement(Markdown, { source, headingLevel }))

describe('Markdown', () => {
  it('renders headings as h3, lists and paragraphs', () => {
    const out = html('## Fixed\n- one\n- two\n\nSome *new* text\ncontinued')
    expect(out).toContain('<h3')
    expect(out).toContain('Fixed')
    expect(out).toMatch(/<ul[^>]*><li>one<\/li><li>two<\/li><\/ul>/)
    expect(out).toContain('<em>new</em> text continued')
  })

  it('renders headings at the requested level', () => {
    const out = html('### Added\n- one', 4)
    expect(out).toContain('<h4')
    expect(out).not.toContain('<h3')
  })

  it('renders ordered lists, bold, inline and fenced code', () => {
    const out = html('1. first\n2. second\n\n**Bold** and `code`\n\n```\nlet x = 1 < 2\n```')
    expect(out).toMatch(/<ol[^>]*><li>first<\/li><li>second<\/li><\/ol>/)
    expect(out).toContain('<strong>Bold</strong>')
    expect(out).toContain('>code</code>')
    expect(out).toContain('let x = 1 &lt; 2')
  })

  it('escapes raw HTML instead of rendering it', () => {
    const out = html('<script>alert(1)</script> and <img src=x onerror=alert(1)>')
    expect(out).not.toContain('<script')
    expect(out).not.toContain('<img')
    expect(out).toContain('&lt;script&gt;')
  })

  it('links only http(s) and root-relative targets', () => {
    const out = html('[ok](https://example.com/a) [rel](/roadmap) [bad](javascript:alert(1)) [proto](//evil.example)')
    expect(out).toContain('href="https://example.com/a"')
    expect(out).toContain('href="/roadmap"')
    expect(out).not.toContain('javascript:')
    expect(out).not.toContain('href="//evil.example"')
    expect(out).toContain('bad')
  })

  it('does not italicise snake_case words', () => {
    expect(html('use some_var_name here')).toContain('some_var_name')
  })

  describe('pictures', () => {
    const SHOT = 'https://voidmech.com/media/voidmech-0-6-0-290-harpoon-1a2b3c4d.jpg'
    const CLIP = 'https://voidmech.com/media/voidmech-0-6-0-290-harpoon-5e6f7a8b.mp4'

    it('shows an indented picture inside its bullet, from the site, with no caption', () => {
      const out = html(`### Added\n- A harpoon\n  ![A harpoon on the column](${SHOT})\n- Next`)
      expect(out).toMatch(
        /<li>A harpoon<figure[^>]*>.*<img src="\/media\/voidmech-0-6-0-290-harpoon-1a2b3c4d\.jpg" alt="A harpoon on the column" loading="lazy"/,
      )
      expect(out).toContain('aria-label="Expand screenshot: A harpoon on the column"')
      expect(out).not.toContain('<figcaption')
      expect(out).toMatch(/<\/figure><\/li><li>Next<\/li>/)
      expect(out).not.toContain('![')
    })

    it('shows a linked clip as its picture, to play', () => {
      const out = html(`- Blast\n  [![The blast](${SHOT})](${CLIP})`)
      expect(out).toContain('aria-label="Play clip: The blast"')
      expect(out).toContain('src="/media/voidmech-0-6-0-290-harpoon-1a2b3c4d.jpg"')
      // The clip is fetched only on the client, once it is on screen.
      expect(out).not.toContain('<video')
      expect(out).not.toContain('](')
    })

    it('shows a picture on a line of its own as its own block', () => {
      expect(html(`Intro.\n\n![Overview](/media/overview-1.webp)`)).toMatch(/<p[^>]*>Intro.<\/p><figure/)
    })

    it('shows only the alt text for a picture from anywhere else', () => {
      const out = html('- Thing\n  ![Outside picture](https://example.com/a.jpg)\n\n[![Linked](https://example.com/b.jpg)](/media/c.mp4)')
      expect(out).not.toContain('<img')
      expect(out).not.toContain('example.com')
      expect(out).toContain('>Outside picture</p>')
      expect(out).toContain('>Linked</p>')
    })

    it('shows the alt text of an image in the middle of text', () => {
      const out = html(`See ![the harpoon](${SHOT}) and [![the blast](${SHOT})](${CLIP}) here`)
      expect(out).toContain('See the harpoon and the blast here')
      expect(out).not.toContain('<img')
    })
  })
})
