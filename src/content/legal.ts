/**
 * The privacy policy (`/privacy`) and the terms (`/terms`), rendered by
 * `LegalPage`. Kept apart from `site-content.ts` because each is one long
 * document with its own version.
 *
 * **Accuracy rules.** Every statement here describes what the code does:
 * - usage stats: docs/integrations/usage-stats.md (the list under "What is in
 *   a summary" is the contract's list);
 * - crash reports: docs/integrations/crash-reports.md;
 * - player accounts: the game repo's backend/docs/identity.md (its "What is kept");
 * - forms and votes: src/lib/endpoints/;
 * - retention: src/lib/retention.ts (12 months; newsletter addresses until removed);
 * - request logs: `observability` in wrangler.jsonc (Workers Logs, 7 days).
 * Change the code and the policy together, and raise `version` and `date`.
 *
 * **The game's consent.** The game records the policy version a player
 * answered under (`UsageConsent.PolicyVersion` in the game repo) and asks again
 * when it rises. Raise `privacyPolicy.version` only for a change in what is
 * collected or how it is used; a wording fix keeps the version and changes the date.
 */

/** A run of text, a link out (`href`, `mailto:` included), or a link to another page of the site (`to`). */
export type LegalInline = string | { text: string; href: string } | { text: string; to: '/privacy' | '/terms' }

/** A paragraph (text, or text and links), or a bulleted list of them. */
export type LegalBlock = string | ReadonlyArray<LegalInline> | { list: ReadonlyArray<string | ReadonlyArray<LegalInline>> }

export type LegalSubsection = {
  title: string
  blocks: ReadonlyArray<LegalBlock>
}

export type LegalSection = {
  /** The section's anchor (`/privacy#usage-stats`), so the game and other pages can link a section. */
  id: string
  title: string
  blocks: ReadonlyArray<LegalBlock>
  subsections?: ReadonlyArray<LegalSubsection>
}

export type LegalDocument = {
  path: '/privacy' | '/terms'
  /** Page title (h1) and the `<title>`'s first part. */
  title: string
  /** Meta description. */
  description: string
  /** Raised when what the document says changes in substance; see the file comment. */
  version: number
  /** The day this version takes effect, `YYYY-MM-DD`. */
  date: string
  /** The opening paragraphs, before the contents list. */
  intro: ReadonlyArray<LegalBlock>
  sections: ReadonlyArray<LegalSection>
}

/**
 * The address people write to about their data. Cloudflare Email Routing on
 * voidmech.com forwards it to the developer's inbox.
 */
export const legalContactEmail = 'privacy@voidmech.com'

const email = { text: legalContactEmail, href: `mailto:${legalContactEmail}` } as const
const toPrivacy = { text: 'privacy policy', to: '/privacy' } as const
const toTerms = { text: 'terms', to: '/terms' } as const
const itchPrivacy = {
  text: 'itch.io’s privacy policy',
  href: 'https://itch.io/docs/legal/privacy-policy',
} as const
const cloudflarePrivacy = {
  text: 'Cloudflare’s privacy policy',
  href: 'https://www.cloudflare.com/privacypolicy/',
} as const

export const privacyPolicy: LegalDocument = {
  path: '/privacy',
  title: 'Privacy policy',
  description:
    'What the VoidMech game and website send and keep, why, where, for how long, and how to have it deleted.',
  version: 2,
  date: '2026-12-24',
  intro: [
    'VoidMech is a game in alpha, and this is its website. This policy says what the game and the site send and keep about you, why, where it is kept, for how long, and how to have it deleted.',
    [
      '“We” means VoidMech, the game’s developer, who decides what is collected and is responsible for it. Write to ',
      email,
      ' about anything in this policy.',
    ],
    {
      list: [
        'The game sends nothing about you unless you turn on Send usage stats. It asks once, and the answer never changes what you can play.',
        'The site keeps what you type into its forms, a pseudonymous mark against each vote, and its host’s request logs for 7 days.',
        'If you sign in with itch.io, your player account keeps your itch.io user id and when you used it, and nothing else about you.',
        'There are no adverts, no tracking cookies and no third-party analytics, and nothing is sold or shared for marketing.',
        'Everything is deleted after 12 months at most, except a newsletter address and a player account, each kept until you ask us to remove it.',
      ],
    },
  ],
  sections: [
    {
      id: 'usage-stats',
      title: 'Usage stats from the game',
      blocks: [
        'If you turn on Send usage stats, the game counts what each play session did and sends us a summary. The game asks you once, with the switch off, and you can change your answer at any time on the settings screen’s Privacy tab. While the switch is off, or before you have answered, nothing is counted, kept or sent.',
      ],
      subsections: [
        {
          title: 'What is in a summary',
          blocks: [
            'One summary per session, a session being one run of the game from launch to quit. It holds numbers and the game’s own names for things, and nothing else:',
            {
              list: [
                'the session: the game’s version and build, the platform (Windows), the hour it started (UTC) and how long it lasted;',
                'the machine: the operating system’s name and version, the graphics card’s name, the number of processor cores, the memory rounded down to 4, 8, 16, 32 or 64 GB, the screen size and the interface scale;',
                'performance: the time spent in the menu, the dock, the sandbox and a world, the time spent at each frame-rate band in each of them, and how many worlds and docks loaded and how long they took;',
                'features: how many times you made or edited a ship, launched, made or loaded a world, docked, saved a clip and salvaged a block, how much ore you mined, how many blocks of each kind you placed, and the same kind of count for features later versions add;',
                'flights: ships you lost, by the kind of damage and by the kind of ship that last hit you; enemy ships you destroyed, by their kind; and your hits and damage, by weapon.',
              ],
            },
            'A summary never holds your name, your account, a file path, the names or contents of your ships and worlds, anything you typed, your IP address or your country.',
          ],
        },
        {
          title: 'The install id: pseudonymous, not anonymous',
          blocks: [
            'Each summary carries an install id: a random number the game makes when you turn the switch on. It is not taken from your computer, your account or your name, and Reset id replaces it with a new one. We store only a keyed hash of it, never the id itself.',
            'The id links one installation’s sessions together, so we can see how play changes from one session to the next. That makes the stats pseudonymous, not anonymous: we cannot tell who you are, but data-protection law still treats them as personal data, and so do we.',
          ],
        },
        {
          title: 'Why, and on what basis',
          blocks: [
            'To see how the game runs on players’ machines, which features are used and where players stop, and how fights go, so we can fix, speed up and balance the game. The legal basis is your consent.',
            'The game writes each summary to its folder on your computer as you play and sends it when you next start the game, never during a session. It is sent over HTTPS to this site and to no one else. Like every request to the site, the one carrying it is in our host’s request logs for 7 days, with your IP address (see Visiting the site), but the address is never stored with the stats.',
          ],
        },
        {
          title: 'Turning it off and deleting what was sent',
          blocks: [
            'Turn off Send usage stats, or press Reset id, on the Privacy tab. The game then deletes the summaries it has not sent yet and asks the site to delete every summary stored under the old id, which it does straight away. Turning the switch back on starts again with a new id.',
            [
              'If you have uninstalled the game, it can no longer ask for you. Email ',
              email,
              ' with your full install id, which is in the settings file in your %APPDATA%\\VoidMech folder, and we will delete your summaries. Without the full id we cannot find them, because we keep only its hash, and they are deleted after 12 months anyway.',
            ],
          ],
        },
      ],
    },
    {
      id: 'crash-reports',
      title: 'Crash reports from the game',
      blocks: [
        'The game does not send crash reports yet. When a version does, it will ask for your permission separately from the usage stats, and this policy will say so in a new version.',
        'A crash report will hold the game’s version and build, the platform, the operating system, the graphics card’s name, the error and where in the game’s code it happened, and the end of the game’s log, with your user folder’s name taken out on your computer before it is sent. It carries a hash of a random install id, so repeats of one crash can be grouped, and nothing else that identifies you. The legal basis will be your consent. We keep a report for 12 months, and you can ask us to delete yours at any time.',
      ],
    },
    {
      id: 'accounts',
      title: 'Player accounts',
      blocks: [
        'A player account is for VoidMech’s multiplayer, which is being built: it tells the game’s servers which player is which. The game does not sign in yet. Today you can sign in only on our sign-in page, and only with your itch.io account.',
      ],
      subsections: [
        {
          title: 'What is kept',
          blocks: [
            {
              list: [
                'Your account: an id we make for it, your itch.io user id, the time it was made and the time you last signed in or got a join token.',
                'Each sign-in: a hash of its secret and the time it ends, 30 days after you sign in. The secret itself is kept only by your browser, in its local storage, with your account id, until you sign out.',
                'Join tokens: a short-lived signed note of your account id, which a game server checks to know it is you. Each lasts an hour, and we do not store them.',
              ],
            },
            'An account never holds your itch.io username, your email address or your password. When you sign in, itch.io gives us a key to read your public profile; we use it once, to read your user id, and do not keep it.',
          ],
        },
        {
          title: 'Signing in with itch.io',
          blocks: [
            [
              'You sign in on itch.io’s own page, which asks you to let VoidMech see your public profile; itch.io then tells us your user id. What itch.io does with your data is in ',
              itchPrivacy,
              '. You can take VoidMech’s access away at any time in your itch.io account’s settings.',
            ],
            'We use your account only to know which player you are in the game’s multiplayer. The legal basis is giving you the account you asked for. Like every request to the site, each sign-in request is in our host’s request logs for 7 days, with your IP address (see Visiting the site), but the address is never stored with your account.',
          ],
        },
        {
          title: 'Deleting it',
          blocks: [
            'Signing out ends the sign-in at once. A sign-in that has ended is deleted within a day.',
            ['To delete your account, email ', email, ' with your account id, which the sign-in page shows, and we will delete it and its sign-ins.'],
          ],
        },
      ],
    },
    {
      id: 'forms',
      title: 'The site’s forms',
      blocks: [
        {
          list: [
            'Newsletter: your email address, to send you news about the game. The legal basis is your consent. We keep the address until you ask us to remove it, or until the newsletter ends.',
            'Feedback: your message, and the topic and email address if you give them. Bug reports: the summary, the details and the severity you choose, and an email address if you give one. We use them to understand and fix the game, and the email address only to answer you. The legal basis is our legitimate interest in reading and answering what you chose to send us. We keep them for 12 months.',
          ],
        },
        'Please do not put anything personal in a message that you would not want us to keep.',
        ['To remove a newsletter address or delete a message, email ', email, ' from the address you used, or tell us enough about the message for us to find it.'],
      ],
    },
    {
      id: 'votes',
      title: 'Roadmap votes',
      blocks: [
        'When you vote in a roadmap poll, we keep the option you chose, the time, and a keyed hash of your network address and the poll. The hash lets each household vote once a day; your IP address itself is not stored. The legal basis is our legitimate interest in a fair poll.',
        'After 12 months we remove the hash, so the vote is only a count in the poll’s results. Your browser keeps the results you last saw in its local storage, on your device only, so they show at once on your next visit.',
        ['To have a vote deleted sooner, email ', email, ' with the poll and the IP address you voted from: without the address we cannot tell which vote is yours.'],
      ],
    },
    {
      id: 'visiting',
      title: 'Visiting the site',
      blocks: [
        {
          list: [
            'Request logs: our host’s logs keep a record of each request to the site for 7 days, holding the address asked for, the time, your IP address, your browser’s user agent and other request headers, and the rough location Cloudflare works out from the connection. We use them to run the site, fix errors and stop abuse, which is our legitimate interest, and for nothing else.',
            'Abuse limits: the site counts the requests from each IP address over about a minute, to stop floods, and the count lasts only that long.',
            [
              'Bot check: when you send a form or vote, Cloudflare Turnstile checks in your browser that you are not a bot. Cloudflare processes information from your browser to do that, as ',
              cloudflarePrivacy,
              ' describes.',
            ],
            'The site sets no cookies of its own and runs no analytics or advertising. Its pictures and clips come from its own host.',
            'Links to itch.io, Reddit and Discord take you to sites with their own privacy policies.',
          ],
        },
      ],
    },
    {
      id: 'where',
      title: 'Where it is kept, and who sees it',
      blocks: [
        [
          'Everything above is kept by Cloudflare, which hosts the site and its database and acts as our processor: it handles the data only on our instructions, under its data processing terms. Its servers are in many countries, so your data may be handled outside your own; those terms include the safeguards the law requires for that. See ',
          cloudflarePrivacy,
          '.',
        ],
        'Only the developer reads the data. We do not sell it or share it with anyone else, unless the law requires us to.',
      ],
    },
    {
      id: 'your-rights',
      title: 'Your rights',
      blocks: [
        [
          'You can ask to see, correct, delete or take a copy of your data, object to how we use it, and withdraw your consent at any time, which does not affect what was done before. Email ',
          email,
          '; we answer within a month. For the usage stats and crash reports we need your install id, because we cannot find your data any other way.',
        ],
        'If you are unhappy with how we handle your data, you can also complain to the data-protection authority where you live.',
      ],
    },
    {
      id: 'children',
      title: 'Children',
      blocks: [
        [
          'VoidMech is not made for children, and the usage stats are not meant for them. If you are under 16, please ask a parent before you turn them on or send us anything. If you think a child has sent us personal data, email ',
          email,
          ' and we will delete it.',
        ],
      ],
    },
    {
      id: 'changes',
      title: 'Changes to this policy',
      blocks: [
        'Each version of this policy has a number and a date, shown at the top. We announce a change in the game’s release notes and on this page. If a change means the game would send something new, the game asks you again, and sends nothing more until you answer.',
        ['See also the ', toTerms, '.'],
      ],
    },
  ],
}

export const terms: LegalDocument = {
  path: '/terms',
  title: 'Terms',
  description: 'The terms for the VoidMech alpha and its website: what the alpha is, its licence, and conduct on the site’s forms.',
  version: 1,
  date: '2026-12-10',
  intro: [
    'These terms cover the VoidMech game and this website. You do not need to accept them to play, and they have nothing to do with whether you send usage stats, which is your separate choice.',
    ['What the game and the site keep about you is in the ', toPrivacy, '.'],
  ],
  sections: [
    {
      id: 'alpha',
      title: 'An alpha, provided as is',
      blocks: [
        'VoidMech is an alpha: it is unfinished, it has faults, and it may lose the ships and worlds you make in it. Anything in it may change or be removed from one version to the next.',
        'The game and the site are provided as they are, without any warranty, and we are not liable for any loss that comes from using them, as far as the law allows. Nothing in these terms takes away rights the law gives you that cannot be taken away.',
      ],
    },
    {
      id: 'licence',
      title: 'The game’s licence',
      blocks: [
        'The game is free to download, install and play, and to share your impressions of. You may not sell it, redistribute it or any part of it (its data files and sounds included), change it and distribute the result, or take anything out of it for another project.',
        'The full licence is LICENSE.txt in the game’s folder. The fonts, the sounds, the engine and FFmpeg, which saves the game’s clips, are other people’s work under their own licences, named in CREDITS.txt and the licenses folder beside it.',
      ],
    },
    {
      id: 'conduct',
      title: 'Using the site’s forms and polls',
      blocks: [
        'The newsletter, feedback and bug-report forms and the roadmap polls are there for players. When you use them:',
        {
          list: [
            'send only what is true and yours to send: no one else’s personal data;',
            'send nothing abusive, unlawful or meant to harm, and no spam, adverts or malicious files or links;',
            'do not get around the limits: no bots or scripts, and no voting more than once a day from different addresses;',
            'do not send the site made-up usage stats or crash reports, or use the game’s connection to the site for anything else.',
          ],
        },
        'We may ignore or delete what breaks these rules, and block where it comes from.',
        'When you send feedback or a bug report, you let us use what it says to improve the game, without payment. We will not publish a message with your name without asking you first. Polls are advice to the developer, not a promise of what will be built.',
      ],
    },
    {
      id: 'law',
      title: 'The law that applies',
      blocks: [
        'These terms are governed by the laws of the State of New York, United States. If you live elsewhere, this does not take away any protection the law where you live gives you.',
      ],
    },
    {
      id: 'changes',
      title: 'Changes and contact',
      blocks: [
        'Each version of these terms has a number and a date, shown at the top, and applies from that date.',
        ['Questions about these terms go to ', email, '.'],
      ],
    },
  ],
}
