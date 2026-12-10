import { Link, createFileRoute } from '@tanstack/react-router'
import ClipFigure from '#/components/ClipFigure'
import ScreenshotFigure from '#/components/ScreenshotFigure'
import { SectionHeading } from '#/components/ui/section-heading'
import { galleryPage, galleryScreenshots, galleryVideos, hangarShips } from '#/content/site-content'
import { releasePictures } from '#/lib/release-media'
import { releases } from '#/lib/releases'
import { pageHead } from '#/lib/seo'

/**
 * `/gallery`: the hero clips, the site's screenshots, the template ships, and every picture the
 * release notes carry (`#/lib/release-media`), newest release first, each
 * captioned with its alt text under its release's version, which links the
 * release's page. A new release's pictures appear here when its notes are
 * published. Not `/media`, which serves the bucket's files (`/media/:file`).
 */
export const Route = createFileRoute('/gallery')({
  head: () =>
    pageHead({
      path: '/gallery',
      title: 'VoidMech Gallery: Videos and Screenshots | VoidMech',
      description: galleryPage.description,
    }),
  component: GalleryPage,
})

const grid = 'mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3'

function GalleryPage() {
  const pictured = releases
    .map((release) => ({ release, pictures: releasePictures(release.body) }))
    .filter(({ pictures }) => pictures.length > 0)

  return (
    <main className="vm-wrap pb-16 pt-10">
      <section className="vm-panel p-6 md:p-8">
        <SectionHeading level={1} eyebrow={galleryPage.eyebrow} title={galleryPage.title} />
        <p className="mb-0 mt-2 max-w-3xl text-base leading-8 text-vm-text">{galleryPage.intro}</p>
      </section>

      <section className="vm-panel mt-10 p-6 md:p-8" aria-labelledby="gallery-videos">
        <SectionHeading id="gallery-videos" eyebrow={galleryPage.videos.eyebrow} title={galleryPage.videos.title} />
        <div className={grid}>
          {galleryVideos.map(({ image, clip }) => (
            <ClipFigure key={clip} image={image} clip={clip} className="aspect-video" />
          ))}
        </div>
      </section>

      <section className="vm-panel mt-10 p-6 md:p-8" aria-labelledby="gallery-screenshots">
        <SectionHeading
          id="gallery-screenshots"
          eyebrow={galleryPage.screenshots.eyebrow}
          title={galleryPage.screenshots.title}
        />
        <div className={grid}>
          {galleryScreenshots.map((image) => (
            <ScreenshotFigure key={image.src} image={image} className="aspect-video" />
          ))}
        </div>
      </section>

      <section className="vm-panel mt-10 p-6 md:p-8" aria-labelledby="gallery-ships">
        <SectionHeading id="gallery-ships" eyebrow={galleryPage.ships.eyebrow} title={galleryPage.ships.title} />
        <p className="mb-0 mt-2 max-w-3xl text-sm leading-7 text-vm-text">{galleryPage.ships.intro}</p>
        <ul className={`${grid} list-none p-0`}>
          {hangarShips.map((ship) => (
            <li key={ship.name} className="border border-[var(--vm-slate)] bg-vm-surface-soft">
              <img
                src={ship.src}
                alt={`The ${ship.name} in the build dock.`}
                width={480}
                height={270}
                loading="lazy"
                decoding="async"
                className="block aspect-video w-full object-cover"
              />
              <div className="p-4">
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="m-0 font-mono text-lg tracking-[0.04em] text-[var(--vm-white)]">{ship.name}</h3>
                  <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--vm-cyan)]">
                    {ship.blocks} blocks
                  </span>
                </div>
                <p className="mb-0 mt-2 text-sm leading-7 text-vm-text-muted">{ship.body}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {pictured.length > 0 && (
        <section className="vm-panel mt-10 p-6 md:p-8" aria-labelledby="gallery-releases">
          <SectionHeading
            id="gallery-releases"
            eyebrow={galleryPage.releases.eyebrow}
            title={galleryPage.releases.title}
          />
          {pictured.map(({ release, pictures }) => (
            <article key={release.version} className="mt-8">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <h3 className="m-0 font-mono text-xl tracking-[0.04em] text-[var(--vm-white)]">
                  <Link
                    to="/releases/$version"
                    params={{ version: release.version }}
                    className="text-inherit no-underline hover:text-[var(--vm-cyan)] hover:underline"
                  >
                    {release.version}
                  </Link>
                </h3>
                <time
                  dateTime={release.date}
                  className="font-mono text-[10px] uppercase tracking-[0.2em] text-[var(--vm-cyan)]"
                >
                  {release.date}
                </time>
              </div>
              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {pictures.map((picture, index) => {
                  const image = { src: picture.src, alt: picture.alt, caption: picture.alt }
                  return (
                    <div key={`${picture.src}-${index}`}>
                      {picture.clip ? (
                        <ClipFigure image={image} clip={picture.clip} showCaption={false} className="aspect-video" />
                      ) : (
                        <ScreenshotFigure image={image} showCaption={false} className="aspect-video" />
                      )}
                      <p className="mb-0 mt-2 text-sm leading-6 text-vm-text">{picture.alt}</p>
                    </div>
                  )
                })}
              </div>
            </article>
          ))}
        </section>
      )}
    </main>
  )
}
