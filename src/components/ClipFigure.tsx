import { useEffect, useRef, useState } from 'react'
import type { SiteImage } from '#/content/site-content'
import { Lightbox } from './ScreenshotFigure'

/** No `matchMedia` (e.g. jsdom) counts as reduced motion, as in `HeroVideo`. */
function prefersReducedMotion(): boolean {
  return !window.matchMedia || window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * A picture with a clip: the server renders the picture, and on the client the
 * clip plays over it, muted and looping, while it is on screen, fading in once
 * it is actually playing. Visitors who prefer reduced motion (or whose browser
 * blocks autoplay) keep the picture and never download the clip until they
 * open it. A click opens the clip in a `Lightbox`, with controls.
 */
export default function ClipFigure({
  image,
  clip,
  className = '',
  showCaption = true,
}: {
  /** The clip's poster. */
  image: SiteImage
  clip: string
  className?: string
  showCaption?: boolean
}) {
  const figureRef = useRef<HTMLElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  // `mounted` stays true once the clip has been on screen, so scrolling back doesn't reload it.
  const [mounted, setMounted] = useState(false)
  const [inView, setInView] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const figure = figureRef.current
    if (!figure || prefersReducedMotion() || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      ([entry]) => {
        setInView(entry.isIntersecting)
        if (entry.isIntersecting) setMounted(true)
      },
      { threshold: 0.25 },
    )
    observer.observe(figure)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    if (inView && !open) {
      video.muted = true
      video.play().catch(() => {
        // Autoplay blocked (e.g. low-power mode): the picture stays up.
      })
    } else {
      video.pause()
    }
  }, [inView, mounted, open])

  return (
    <>
      <figure ref={figureRef} className={`vm-media-frame group ${className}`}>
        <button
          type="button"
          aria-label={`Play clip: ${image.caption}`}
          onClick={() => setOpen(true)}
          className="relative block h-full w-full cursor-pointer border-0 bg-transparent p-0"
        >
          <img src={image.src} alt={image.alt} loading="lazy" decoding="async" className="vm-media-image" />
          {mounted && (
            <video
              ref={videoRef}
              src={clip}
              muted
              loop
              playsInline
              disablePictureInPicture
              disableRemotePlayback
              aria-hidden="true"
              tabIndex={-1}
              onPlaying={() => setPlaying(true)}
              className="vm-media-image absolute inset-0 transition-opacity duration-700 ease-out"
              style={{ opacity: playing ? 1 : 0 }}
            />
          )}
        </button>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-3 top-3 border border-[rgba(34,224,240,0.4)] bg-[rgba(7,16,24,0.86)] px-1.5 py-1 font-mono text-[10px] leading-none text-[var(--vm-cyan)]"
        >
          ▶ Clip
        </span>
        {showCaption && <figcaption className="vm-media-caption pointer-events-none">{image.caption}</figcaption>}
      </figure>
      {open && <Lightbox image={image} clip={clip} onClose={() => setOpen(false)} />}
    </>
  )
}
