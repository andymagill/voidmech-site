/**
 * Static copy and media for every page. Keep browser-served assets in the public
 * asset tree so they can be referenced by absolute URLs without SSR bundling
 * issues. The remaining marketing source files stay in `content/marketing-assets`
 * for editing/batch export, while the app consumes the public URLs below.
 */

const publicAssetBase = '/assets/images'

const combatLaserSrc = `${publicAssetBase}/vm_fight_03.png`
const miningSweepSrc = `${publicAssetBase}/vm_mining_sweep_01.png`
const gameplayPlanetSrc = `${publicAssetBase}/voidmech_gameplay_fight_09_1920x1080.png`
const gameplayAsteroidsSrc = `${publicAssetBase}/voidmech_gameplay_fight_08_1920x1080.png`
const gameplayBeamsSrc = `${publicAssetBase}/voidmech_gameplay_fight_11_1920x1080.png`
const gameplayCannonSrc = `${publicAssetBase}/voidmech_gameplay_fight_16_1920x1080.png`
// Hero poster and meta assets are served from the public asset tree. The clips
// themselves are still served from the R2 bucket at /media/:file.
const combatPosterSrc = `${publicAssetBase}/voidmech-combat-poster.jpg`

/** External destinations shared across the footer and CTAs. */
export const siteLinks = {
  itch: 'https://ndxmii.itch.io/voidmech',
  reddit: 'https://www.reddit.com/r/VoidMech/',
  discord: 'https://discord.gg/C7q5SBxs6r',
} as const

/** Release-specific social announcement links. */
export const releaseAnnouncements = {
  '0.1.0-alpha.1': {
    reddit: 'https://www.reddit.com/r/VoidMech/comments/1xvllnf/voidmech_alpha_release_010alpha1_for_friday/',
    itch: 'https://ndxmii.itch.io/voidmech/devlog/1776108/voidmech-alpha-release-010-alpha1-for-friday-november-13',
  },
} as const

/**
 * A link inside an FAQ answer: `href` for in-page modal hashes (`#feedback`),
 * `to` for client-side navigation to another route. `label` styles it as a
 * mono, uppercase lead-in instead of an inline text link.
 */
export type FaqLink = { text: string; label?: boolean } & (
  | { href: string }
  | { to: '/' | '/roadmap' }
)

/** An FAQ answer is a plain string, or paragraphs mixing text and links. */
export type FaqEntry = {
  question: string
  answer: string | ReadonlyArray<ReadonlyArray<string | FaqLink>>
}

/** A screenshot shown through `ScreenshotFigure`. */
export type SiteImage = {
  src: string
  alt: string
  caption: string
}

/** A silent gameplay clip shown through `HeroVideo`. */
export type SiteVideo = {
  src: string
  caption: string
}

/**
 * Hero media: a still `poster` (server-rendered, and all that reduced-motion
 * visitors see) and the `clips` one of which is picked at random per visit.
 */
export type SiteHeroVideo = {
  poster: SiteImage
  clips: ReadonlyArray<SiteVideo>
}

const siteImages = {
  builder: {
    src: `${publicAssetBase}/vm_editor_scout_01.png`,
    alt: 'A small red and white ship in the build dock, with the ship stats panel listing its mass, thrust, turning, braking and power, and a warning that it has no shield.',
    caption: 'The build dock: stats and warnings before launch',
  },
  catalog: {
    src: `${publicAssetBase}/vm_ui_catalog_01.png`,
    alt: 'The Ship Catalog: a grid of template ship cards with their block counts and mass, above a row of player-built ships.',
    caption: 'The Ship Catalog',
  },
  shieldBreak: {
    src: `${publicAssetBase}/vm_fight_04.png`,
    alt: 'An orange and teal ship under laser fire against a bright star, its shield glowing and the HUD showing the shield almost drained.',
    caption: 'Shield almost down under laser fire',
  },
  overview: {
    src: `${publicAssetBase}/vm_overview_01.png`,
    alt: 'Overview mode: a top-down tactical map of the asteroid belt with every ship and station bracketed, range rings, and a list of contacts down the right side.',
    caption: 'Overview mode: the tactical map',
  },
  salvage: {
    src: `${publicAssetBase}/vm_salvage_site_01.png`,
    alt: 'A ship holding off a derelict in front of a gas giant, its salvage beam cutting blocks from the wreck.',
    caption: 'Salvaging a derelict',
  },
  heavy: {
    src: `${publicAssetBase}/vm_fight_23.png`,
    alt: 'A long grey heavy ship burning its main engines through a dense asteroid field.',
    caption: 'A heavy ship at full burn',
  },
  traffic: {
    src: `${publicAssetBase}/vm_station_nearmiss_01.png`,
    alt: 'Several ships crowding a busy stretch of the asteroid belt beside a gas giant.',
    caption: 'Traffic in the belt',
  },
  powerShort: {
    src: `${publicAssetBase}/vm_station_traffic_01.png`,
    alt: 'A pink and teal ship turning through the asteroid belt, the HUD power gauge red and reading SHORT.',
    caption: 'Pushing past the power budget',
  },
  hitAndDebris: {
    src: `${publicAssetBase}/vm_fight_07.png`,
    alt: 'An orange ship taking hits beside a large blue asteroid, sparks and smoke flying off its hull.',
    caption: 'Taking hits in the belt',
  },
  combatLaser: {
    src: combatLaserSrc,
    alt: 'A brown and teal ship under two laser beams beside a large asteroid, its shield flaring where they land.',
    caption: 'Ship caught in laser fire',
  },
  miningSweep: {
    src: miningSweepSrc,
    alt: 'A small ship mining the face of a large asteroid with a green beam, dust streaming off the rock and the HUD cargo gauge filling.',
    caption: 'Mining an asteroid',
  },
  gameplayPlanet: {
    src: gameplayPlanetSrc,
    alt: 'Player ship flying past a gas giant and asteroid field with the full flight HUD visible.',
    caption: 'Ship against a gas giant',
  },
  gameplayAsteroids: {
    src: gameplayAsteroidsSrc,
    alt: 'Ship thrusting through a dense ice and rock asteroid cluster beside a gas giant.',
    caption: 'Asteroid field beside a gas giant',
  },
  gameplayBeams: {
    src: gameplayBeamsSrc,
    alt: 'Player ship under fire from enemy beams in an asteroid field near a bright star.',
    caption: 'Fighter under laser fire',
  },
  gameplayCannon: {
    src: gameplayCannonSrc,
    alt: 'Red and white fighter firing a cannon while enemy beams cross an asteroid field.',
    caption: 'Fighter firing a cannon in an asteroid field',
  },
} satisfies Record<string, SiteImage>

export const homeHeroVideo: SiteHeroVideo = {
  poster: {
    src: combatPosterSrc,
    alt: 'Red and white fighter chasing an enemy ship past a large asteroid, with the flight HUD visible.',
    caption: 'Combat footage',
  },
  // R2 keys in the MEDIA bucket; the suffix is the file's sha256 prefix, so a
  // re-encode gets a new URL (responses are cached as immutable).
  clips: [
    { src: '/media/voidmech-combat-1-a92de0c1.mp4', caption: 'Fighter chasing a target' },
    { src: '/media/voidmech-combat-2-931d12ad.mp4', caption: 'Dogfight beside a gas giant' },
    { src: '/media/voidmech-combat-3-4ffd7e1d.mp4', caption: 'Ship thrusting through an asteroid field' },
  ],
}

/** Every screenshot the site ships, for `/gallery`. */
export const galleryScreenshots: ReadonlyArray<SiteImage> = Object.values(siteImages)

/** The hero clips for `/gallery`, each over the hero poster. */
export const galleryVideos = homeHeroVideo.clips.map((clip) => ({
  image: { src: homeHeroVideo.poster.src, alt: clip.caption, caption: clip.caption },
  clip: clip.src,
}))

/** `/gallery` copy. Release pictures come from `content/releases` (`#/lib/release-media`). */
export const galleryPage = {
  eyebrow: 'Media',
  title: 'Gallery',
  intro:
    "Gameplay clips and screenshots from the VoidMech alpha, the template ships it comes with, and every picture from a release's notes, newest release first.",
  description:
    'Gameplay videos, screenshots, template ships and release-note pictures from VoidMech, the ship-building space-combat sandbox in alpha.',
  videos: { eyebrow: 'Gameplay', title: 'Videos' },
  screenshots: { eyebrow: 'In game', title: 'Screenshots' },
  ships: {
    eyebrow: 'Hangar',
    title: 'Template ships',
    intro:
      'Every world starts with a ship from the Ship Catalog. Fly a template as it is, or change it in the dock: your first edit makes a copy of your own.',
  },
  releases: { eyebrow: 'Release notes', title: 'From the releases' },
}

/** One picture per mechanics card, in the cards' order: design, combat, world. */
export const homeSystemGallery = [
  siteImages.builder,
  siteImages.shieldBreak,
  siteImages.overview,
]

export const roadmapImages = [
  siteImages.gameplayAsteroids,
  siteImages.gameplayBeams,
  siteImages.gameplayCannon,
]

export const homeHero = {
  eyebrow: 'Build / fly / rebuild',
  headline: 'Spaceship Building & Battle Sandbox',
  body:
    'What you build is how it flies. Assemble a ship block by block from hull, thrusters, gyros, generators, shields and weapons, and the dock shows how it will handle before you launch. Then take it into a 40 km asteroid belt where factions are at war, and find out.',
  primaryCta: 'Download alpha',
  secondaryCta: 'Vote on the roadmap',
}

export const mechanics = [
  {
    title: 'What you build is how it flies',
    kicker: 'Design',
    body:
      "Every ship is assembled block by block from 24 block types, and the layout alone sets its mass, thrust, turning, power and shields. Off-centre engines wobble and heavy ships turn slowly. The dock's live stats and warnings tell you how it will fly, and a test flight is one key away.",
  },
  {
    title: 'Damage you can feel',
    kicker: 'Combat',
    body:
      'Cannons, lasers, railguns, cloaks and warheads. Hits knock blocks off, and a ship that loses thrusters or generators flies differently at once. Every hit leaves a scar on the hull, wrecks break into pieces you can salvage, and a destroyed Control block explodes.',
  },
  {
    title: 'A belt that runs without you',
    kicker: 'World',
    body:
      'The Empire and the Alliance hunt Raiders while miners, haulers and salvagers work the belt. Every faction remembers what you do to it: push one too far and its patrols hunt you on sight. Mine ore, salvage wrecks, tow with the harpoon, and come back to a world that saved itself.',
  },
]

/** A template ship from the game's Ship Catalog, for the gallery's template ships section. */
export type HangarShip = {
  name: string
  src: string
  blocks: number
  body: string
}

const shipThumbBase = `${publicAssetBase}/ships`

/**
 * The template ships every player starts with (`game/data/ships` in the game
 * repo); pictures are the catalog's own 480 × 270 thumbnails.
 */
export const hangarShips: ReadonlyArray<HangarShip> = [
  {
    name: 'Dart',
    src: `${shipThumbBase}/dart.png`,
    blocks: 14,
    body: 'A light, quick fighter: one engine and a laser. The Dart R trades the laser for a railgun and a cloak.',
  },
  {
    name: 'Wasp',
    src: `${shipThumbBase}/wasp.png`,
    blocks: 45,
    body: 'An armoured fighter with twin cannons. The Wasp S carries lasers and a shield; the Wasp R, railguns and a cloak.',
  },
  {
    name: 'Bolt',
    src: `${shipThumbBase}/bolt.png`,
    blocks: 57,
    body: 'An all-rounder with lasers, two mining beams and a hold. The Bolt B and Bolt C are its laser and cannon gunships.',
  },
  {
    name: 'Hulk',
    src: `${shipThumbBase}/hulk.png`,
    blocks: 446,
    body: 'A heavy armoured slab with cannons, lasers and six shield generators. It turns slowly and takes a beating.',
  },
  {
    name: 'Miner',
    src: `${shipThumbBase}/miner.png`,
    blocks: 19,
    body: 'A small mining ship: one mining beam and two cargo blocks to carry ore home.',
  },
  {
    name: 'Pelican',
    src: `${shipThumbBase}/pelican.png`,
    blocks: 100,
    body: 'A hauler built around 36 cargo blocks.',
  },
  {
    name: 'Salvager',
    src: `${shipThumbBase}/salvager.png`,
    blocks: 24,
    body: 'A salvage beam and two cargo blocks: it cuts blocks off wrecks and carries them home whole.',
  },
  {
    name: 'Tug',
    src: `${shipThumbBase}/tug.png`,
    blocks: 27,
    body: 'A small ship built around a harpoon, for towing wrecks and other ships, or mooring to a station.',
  },
  {
    name: 'Pilgrim',
    src: `${shipThumbBase}/pilgrim.png`,
    blocks: 385,
    body: 'A big unarmed prospector: three mining beams, a sensor and 21 main engines.',
  },
]

export const faq: ReadonlyArray<FaqEntry> = [
  {
    question: 'Where can I download the alpha?',
    answer: [
      [
        'The current alpha is distributed via the official VoidMech itch.io page. The latest build section on the ',
        { text: 'roadmap', to: '/roadmap' },
        ' lists the current version and its release notes; known issues and launch troubleshooting are above.',
      ],
    ],
  },
  {
    question: 'Is VoidMech available on Steam?',
    answer:
      'Not yet. Current public alpha distribution is through itch.io, and storefront expansion updates will be posted on the roadmap.',
  },
  {
    question: 'What kind of game is VoidMech?',
    answer:
      'VoidMech is a ship-building and space-combat sandbox. You build a ship block by block in the dock, and its layout decides how it flies; then you fly it in a persistent asteroid-belt world with mining, salvage, towing and a faction war going on around you.',
  },
  {
    question: 'Do my saved worlds carry over to a new build?',
    answer:
      'Not always. While VoidMech is in alpha, a build that changes what a world holds cannot load worlds saved by an earlier version, and its release notes say so. The game names the world it refused instead of loading it wrong.',
  },
  {
    question: 'How do I record a clip?',
    answer: [
      [
        "Add -- --clips=on after VoidMech.exe in a shortcut's Target and start the game from it, then press F9 at any time to save the last 30 seconds, picture and sound, as an MP4 under 20 MB. That is small enough to post on ",
        { text: 'Discord', href: siteLinks.discord },
        ' with a free account. Recording is off by default because it costs some frame rate.',
      ],
    ],
  },
  {
    question: 'Can I submit feedback or bug reports?',
    answer: [
      [
        { text: 'SIGNAL FEEDBACK', href: '#feedback', label: true },
        ': This is a good way to help shape the player experience. You can use it to share broad thoughts on the core loop, general ideas for expanding mechanics, granular gameplay impressions, and feature suggestions to improve ship building and combat.',
      ],
      [
        { text: 'BUG REPORT', href: '#bug-report', label: true },
        ': Dedicated to technical stability. When you encounter crashes, graphical glitches, or physics anomalies, providing clear reproduction steps helps address issues efficiently.',
      ],
    ],
  },
  {
    question: 'Will my feedback affect the roadmap?',
    answer: [
      [
        "Player ",
        { text: 'feedback', href: '#feedback' },
        ', ',
        { text: 'bug reports', href: '#bug-report' },
        ', and community votes on the ',
        { text: 'roadmap', to: '/roadmap' },
        " directly feed into implementation priorities, helping determine the sequencing and pacing new features.",
      ],
    ],
  },
  {
    question: 'Do I need a high-end PC?',
    answer:
      'No. The alpha is developed and played on a laptop with Intel Iris Xe integrated graphics. It needs 64-bit Windows 11 and a graphics driver with Vulkan 1.2 support.',
  },
]

/** Roadmap section: the current build and the itch.io CTA, with the release log as its right column. */
export const latestBuild = {
  eyebrow: 'Alpha access',
  title: 'Latest build',
  primaryCta: 'Download on itch.io',
}

/**
 * Right column of the roadmap's latest build section: the newest release from
 * `content/releases` in full, then links to every earlier release's own page.
 */
export const releaseLog = {
  title: 'Release log',
  body: 'What changed in the latest alpha build.',
  empty: 'No release notes have been published yet. Check back after the next build.',
  earlierTitle: 'Earlier releases',
}

/** `/releases/<version>`: one release's notes on their own page. */
export const releasePage = {
  eyebrow: 'Release notes',
  /** Page title and `<title>`, e.g. "VoidMech 0.4.2-alpha". */
  title: (version: string) => `VoidMech ${version}`,
  description: (version: string, date: string) =>
    `What changed in VoidMech ${version}, the public alpha build released ${date}.`,
  backLink: 'Release log',
  latestBadge: 'Current build',
  newer: 'Newer',
  older: 'Older',
  /** Callout under the notes, on every release page: the newest build on itch.io. */
  download: {
    title: 'Download the latest version',
    current: (version: string) => `VoidMech ${version} is the current alpha build for Windows.`,
    outdated: (version: string, latest: string) =>
      `${version} is an older build. The current alpha for Windows is ${latest}.`,
    cta: (latest: string) => `Download ${latest} on itch.io`,
  },
}

/** The roadmap has no visible hero; this is its screen-reader-only h1. */
export const roadmapPage = {
  title: 'VoidMech roadmap',
}

export const roadmapMilestones = [
  {
    status: 'Shipped in the alpha',
    items: [
      'The build dock: 24 block types, mirror planes, select, copy and paste, paint, undo, live stats and warnings, and a Ship Catalog of template ships.',
      'Flight and combat: Newtonian flight with a flight computer, cannons, lasers, railguns, cloaks and warheads, block-by-block damage, hull scars and Control block explosions.',
      'Mining, salvage and towing: mining beams, a salvage beam, derelict sites to strip, and a harpoon on a chain that tows what it hooks.',
      'A 40 km asteroid belt with stations, sensors and Overview mode, in worlds that save themselves.',
      'Factions at war: the Empire, the Alliance and the Raiders, standing that remembers what you did, stations with their own stock, and NPC patrols, miners, haulers and salvagers.',
      'Feel and sharing: camera shake, sputtering thrusters, low-poly smoke, a sound pass, and F9 clips of your last 30 seconds.',
    ],
  },
  {
    status: 'Up next',
    items: [
      "A scanner block that reads a locked target's hull, shields, cargo and speed, and lets mining ships lock rocks.",
      'Bigger builds: higher block limits and larger build volumes for ships and stations.',
      'A cloak rework: no firing while cloaked, a delay before weapons are ready again, and cloaked ships seen up close.',
    ],
  },
  {
    status: 'Exploring',
    items: [
      'A station economy with recipe costs that give ore and salvage something to buy.',
      'Ship fabrication and fleet ownership: build ships from what you gather and keep a fleet of them.',
      'Dock-in-place editing: change your ship at a station without leaving the world.',
      'Missions: a contract board at stations, shaped by your standing with each faction.',
      'A photo mode in the build dock.',
    ],
  },
]

/** Static rows; the roadmap's latest build section prepends the current build and date from the latest release. */
export const buildDetails = [
  { label: 'Platform', value: 'Windows 11, 64-bit' },
  { label: 'Graphics', value: 'Vulkan 1.2 (integrated is fine)' },
  { label: 'Distribution', value: 'itch.io' },
]

export const knownIssues = [
  'The installer is unsigned, so Windows SmartScreen warns the first time you run it.',
  'A build that changes what a world holds cannot load worlds saved by an earlier version. Its release notes say so.',
  'Clip recording (F9) is off by default and costs some frame rate while it is on.',
  'In Windows Sandbox, and possibly other virtual or remote desktops, mouse steering in flight does nothing. The menus and the dock still work.',
]

export const troubleshootingSteps = [
  'If SmartScreen stops the installer, choose More info, then Run anyway. It installs for your user only and needs no administrator.',
  'Update your graphics driver: the game needs Vulkan 1.2.',
  'If a saved world will not open, check whether it was saved by an older build.',
  'Still stuck? Send a bug report with your hardware and the end of the newest log in %APPDATA%\\VoidMech\\logs.',
]

export const supportPrompts = {
  bug: 'Found something broken? Send a report with what you were doing, what you expected, and what happened instead.',
  feedback:
    'Tell us what felt sharp, unclear, or frustrating. Your notes directly influence patch priorities.',
  newsletter: 'Get build drops, roadmap updates, and focused playtest invites.',
}

/** "Keep the signal open" cards; each opens a submission modal through its URL hash (see SubmissionModals). */
export const supportCards = [
  { label: 'Bug report', tint: 'text-[var(--vm-orange)]', text: supportPrompts.bug, href: '#bug-report', cta: 'Report bug' },
  { label: 'Feedback', tint: 'text-[var(--vm-cyan)]', text: supportPrompts.feedback, href: '#feedback', cta: 'Send feedback' },
  { label: 'Newsletter', tint: 'text-[var(--vm-green)]', text: supportPrompts.newsletter, href: '#newsletter', cta: 'Join newsletter' },
]
