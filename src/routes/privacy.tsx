import { createFileRoute } from '@tanstack/react-router'
import { LegalPage } from '#/components/LegalPage'
import { privacyPolicy } from '#/content/legal'
import { pageHead } from '#/lib/seo'

/** `/privacy`: the privacy policy (`src/content/legal.ts`), linked from the footer and from the game. */
export const Route = createFileRoute('/privacy')({
  head: () =>
    pageHead({
      path: privacyPolicy.path,
      title: `VoidMech ${privacyPolicy.title} | VoidMech`,
      description: privacyPolicy.description,
    }),
  component: () => <LegalPage document={privacyPolicy} />,
})
