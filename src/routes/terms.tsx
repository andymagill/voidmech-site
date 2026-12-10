import { createFileRoute } from '@tanstack/react-router'
import { LegalPage } from '#/components/LegalPage'
import { terms } from '#/content/legal'
import { pageHead } from '#/lib/seo'

/** `/terms`: the terms (`src/content/legal.ts`), linked from the footer and from the game. */
export const Route = createFileRoute('/terms')({
  head: () =>
    pageHead({
      path: terms.path,
      title: `VoidMech ${terms.title} | VoidMech`,
      description: terms.description,
    }),
  component: () => <LegalPage document={terms} />,
})
