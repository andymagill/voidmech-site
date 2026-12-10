// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import ClipFigure from './ClipFigure'

const image = { src: '/media/shot-1.jpg', alt: 'Shot alt', caption: 'Shot caption' }
const CLIP = '/media/clip-1.mp4'

/** Lets the test say when the figure is on screen. */
let report: ((visible: boolean) => void) | null = null

class FakeIntersectionObserver {
  constructor(callback: IntersectionObserverCallback) {
    report = (visible) => callback([{ isIntersecting: visible } as IntersectionObserverEntry], this as never)
  }
  observe() {}
  disconnect() {
    report = null
  }
}

function setReducedMotion(reduce: boolean) {
  vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({ matches: reduce }))
}

describe('ClipFigure', () => {
  let play: ReturnType<typeof vi.fn<() => Promise<void>>>
  let pause: ReturnType<typeof vi.fn<() => void>>

  beforeEach(() => {
    vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver)
    play = vi.fn<() => Promise<void>>().mockResolvedValue(undefined)
    pause = vi.fn<() => void>()
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(play)
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(pause)
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    report = null
  })

  it('plays the clip over its picture only while on screen', () => {
    setReducedMotion(false)
    const { container } = render(<ClipFigure image={image} clip={CLIP} />)
    expect(container.querySelector('img')?.getAttribute('src')).toBe(image.src)
    expect(container.querySelector('video')).toBeNull()

    act(() => report?.(true))
    const video = container.querySelector('video')
    expect(video?.getAttribute('src')).toBe(CLIP)
    expect(video?.muted).toBe(true)
    expect(play).toHaveBeenCalled()

    act(() => report?.(false))
    expect(pause).toHaveBeenCalled()
    // Kept, so scrolling back doesn't load it again.
    expect(container.querySelector('video')).not.toBeNull()
  })

  it('keeps the picture for reduced-motion visitors', () => {
    setReducedMotion(true)
    const { container } = render(<ClipFigure image={image} clip={CLIP} />)
    expect(report).toBeNull()
    expect(container.querySelector('video')).toBeNull()
  })

  it('opens the clip with controls, and closes on Escape', () => {
    setReducedMotion(true)
    render(<ClipFigure image={image} clip={CLIP} />)
    const button = screen.getByRole('button', { name: 'Play clip: Shot caption' })
    button.focus()
    fireEvent.click(button)

    const dialog = screen.getByRole('dialog', { name: 'Shot caption' })
    const video = dialog.querySelector('video')
    expect(video?.getAttribute('src')).toBe(CLIP)
    expect(video?.getAttribute('poster')).toBe(image.src)
    expect(video?.hasAttribute('controls')).toBe(true)
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Close clip' }))

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(button)
  })

  it('leaves out the caption when asked', () => {
    setReducedMotion(true)
    const { container } = render(<ClipFigure image={image} clip={CLIP} showCaption={false} />)
    expect(container.querySelector('figcaption')).toBeNull()
  })
})
