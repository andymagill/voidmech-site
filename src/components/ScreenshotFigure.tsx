import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { SiteImage } from '#/content/site-content'
import { useFocusTrap, useScrollLock } from './dialog-behavior'
import { Button } from './ui/button'

/**
 * Full-size view of a screenshot, or of a clip (`clip`, with `image` as its
 * poster), portalled to `document.body` so it escapes any clipping or stacking
 * context of the card it was opened from. A clip plays muted and looping, with
 * controls. Scroll lock and focus handling come from `dialog-behavior`.
 */
export function Lightbox({ image, clip, onClose }: { image: SiteImage; clip?: string; onClose: () => void }) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)

  useScrollLock(true)
  useFocusTrap(dialogRef, true, onClose, closeRef)

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    // React doesn't reliably reflect `muted`, and browsers only autoplay muted video.
    video.muted = true
    video.play().catch(() => {
      // Autoplay blocked: the controls are there.
    })
  }, [])

  return createPortal(
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={image.caption}
      tabIndex={-1}
      className="fixed inset-0 z-[110] flex items-center justify-center bg-[rgba(7,16,24,0.92)] p-4 outline-none backdrop-blur-sm md:p-8"
    >
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />
      <figure className="vm-media-frame relative z-10 m-0 flex max-h-full max-w-6xl flex-col bg-[var(--vm-space)]">
        {clip ? (
          <video
            ref={videoRef}
            src={clip}
            poster={image.src}
            aria-label={image.alt}
            controls
            muted
            loop
            playsInline
            disablePictureInPicture
            disableRemotePlayback
            className="block min-h-0 w-full object-contain"
            style={{ maxHeight: 'calc(100vh - 8rem)' }}
          />
        ) : (
          <img
            src={image.src}
            alt={image.alt}
            decoding="async"
            className="block min-h-0 w-full object-contain"
            style={{ maxHeight: 'calc(100vh - 8rem)' }}
          />
        )}
        <figcaption className="flex items-center justify-between gap-4 border-t border-[var(--vm-slate)] px-3 py-2 font-mono text-[10px] uppercase tracking-[0.18em] text-vm-text-strong">
          <span>{image.caption}</span>
          <Button
            ref={closeRef}
            type="button"
            variant="secondary"
            size="sm"
            aria-label={clip ? 'Close clip' : 'Close screenshot'}
            onClick={onClose}
          >
            Close
          </Button>
        </figcaption>
      </figure>
    </div>,
    document.body,
  )
}

/**
 * Screenshot thumbnail that expands into a `Lightbox` on click. Use
 * `loading="eager"` only for above-the-fold images, so the rest stay lazy.
 * `showCaption={false}` drops the caption overlay where the text beside the
 * picture already says it (the lightbox keeps it).
 */
export default function ScreenshotFigure({
  image,
  className = '',
  loading = 'lazy',
  showCaption = true,
}: {
  image: SiteImage
  className?: string
  loading?: 'lazy' | 'eager'
  showCaption?: boolean
}) {
  const [open, setOpen] = useState(false)

  return (
    <>
      <figure className={`vm-media-frame group ${className}`}>
        <button
          type="button"
          aria-label={`Expand screenshot: ${image.caption}`}
          onClick={() => setOpen(true)}
          className="block h-full w-full cursor-zoom-in border-0 bg-transparent p-0"
        >
          <img
            src={image.src}
            alt={image.alt}
            loading={loading}
            decoding="async"
            className="vm-media-image"
          />
        </button>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-3 top-3 border border-[rgba(34,224,240,0.4)] bg-[rgba(7,16,24,0.86)] px-1.5 py-1 font-mono text-[10px] leading-none text-[var(--vm-cyan)] opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100"
        >
          Expand
        </span>
        {showCaption && <figcaption className="vm-media-caption pointer-events-none">{image.caption}</figcaption>}
      </figure>
      {open && <Lightbox image={image} onClose={() => setOpen(false)} />}
    </>
  )
}
