# VoidMech Roadmap + About Content Pack

## Roadmap page content

No visible hero: the community poll is the first section. The page keeps a screen-reader-only h1, **VoidMech roadmap**.

## Community voting section
**Source:** `src/content/polls.ts` (option ids are stored with every vote: never change one).  
**Question:** Vote on the next feature  
**Description:** Community feedback is reviewed weekly and mapped into scoped work. Pick the feature you want prioritised next.

**Options**
- **Station economy layer:** Give ore and salvage a use: blocks cost materials, so what you mine and strip decides what you can build.
- **Ship fabrication and fleet ownership:** Build ships from what you gather and keep a fleet of them, instead of flying one ship at a time.
- **Dock-in-place editing:** Edit the ship you are flying while docked at a station, then undock and carry on in the same world.

## Milestones

Shipped items follow the game's CHANGELOG.md; "Up next" follows its open `enhancement` issues and "Exploring" its `idea` issues and the poll. Keep everything player-facing.

### Shipped in the alpha
- The build dock: 24 block types, mirror planes, select, copy and paste, paint, undo, live stats and warnings, and a Ship Catalog of template ships.
- Flight and combat: Newtonian flight with a flight computer, cannons, lasers, railguns, cloaks and warheads, block-by-block damage, hull scars and Control block explosions.
- Mining, salvage and towing: mining beams, a salvage beam, derelict sites to strip, and a harpoon on a chain that tows what it hooks.
- A 40 km asteroid belt with stations, sensors and Overview mode, in worlds that save themselves.
- Factions at war: the Empire, the Alliance and the Raiders, standing that remembers what you did, stations with their own stock, and NPC patrols, miners, haulers and salvagers.
- Feel and sharing: camera shake, sputtering thrusters, low-poly smoke, a sound pass, and F9 clips of your last 30 seconds.

### Up next
- A scanner block that reads a locked target's hull, shields, cargo and speed, and lets mining ships lock rocks.
- Bigger builds: higher block limits and larger build volumes for ships and stations.
- A cloak rework: no firing while cloaked, a delay before weapons are ready again, and cloaked ships seen up close.

### Exploring
- A station economy with recipe costs that give ore and salvage something to buy.
- Ship fabrication and fleet ownership: build ships from what you gather and keep a fleet of them.
- Dock-in-place editing: change your ship at a station without leaving the world.
- Missions: a contract board at stations, shaped by your standing with each faction.
- A photo mode in the build dock.

## Latest build section

**Eyebrow:** Alpha access  
**Title:** Latest build  
**Left column rows:** Current build and Updated (from the newest `content/releases` file, otherwise "See itch.io"), Platform: Windows 11, 64-bit, Graphics: Vulkan 1.2 (integrated is fine), Distribution: itch.io  
**Notice:** VoidMech is an incomplete alpha. Expect missing features, bugs, and frequent changes. Download at your own discretion.  
**CTA:** Download on itch.io

### Right column: release log (`#release-log`)
**Label:** Release log  
**Body:** What changed in the latest alpha build.  
**Source:** the newest `content/releases` file in full (published from the game repo's changelog); its version links to its page  
**Earlier releases:** a list under the newest one, each version linking to `/releases/<version>` with its date (hidden while there is only one release)  
**Empty state:** No release notes have been published yet. Check back after the next build.

### Release pages (`/releases/<version>`)
**Eyebrow:** Release notes (plus "Current build" on the newest)  
**Title:** VoidMech <version>, with the release date  
**Body:** the release's changelog section, then the alpha notice (newest only) and Download on itch.io  
**Links:** back to the release log; newer and older release

## Roadmap FAQ (optional)

### Q: How often is the roadmap updated?
A: Major updates are posted with each meaningful build cycle, with quick status notes shared between drops.

### Q: Does feedback really change priority?
A: Yes. Player reports and request clusters directly influence sequencing, especially for usability and combat readability work.

---

## About page content

**Not on the site:** there is no `/about` route, and this draft predates the alpha's releases (its "What makes VoidMech different" list is pre-alpha work). Rewrite it from the homepage pack before building the page.

## Hero
**Eyebrow:** Game profile  
**Headline:** Ship systems first, consequences always on  
**Body:** VoidMech is built around one rule: your design choices must show up in flight and combat instantly. Build a ship, push it into danger, then rebuild around what failed and what worked.

## Core philosophy

### Layout is flight behavior
Ship construction is not cosmetic. Block placement defines handling, balance, and survivability, so design decisions are always gameplay decisions.

### Combat changes your ship in real time
Recoil, shield pressure, and destroyed blocks immediately affect movement and power stability, forcing adaptation during active engagements.

### Short tactical iteration loop
Mining, docking, unloading, and rebuilding are paced for quick learning cycles so each run creates better designs and better decisions.

## What makes VoidMech different
- Advanced builder overhaul with selection tools, copy/cut/paste, mirror planes, and faster ship iteration.
- Railgun, cloak, targeting flow, respawn/repair loop, and clearer combat HUD feedback already integrated.
- Large asteroid-belt arena with patrol, attacker, and miner NPC behaviors plus docking/repair activity.
- Polish upgrades across UI motion, sound design, control quality, reticle visibility, and menu presentation.
- Export-ready alpha pipeline foundations including versioning, data externalization, and player file handling.

## Team/about boilerplate (editable)
VoidMech is developed as a live-evolving public alpha where player feedback shapes sequencing. The roadmap is anchored to high-impact systems that deepen the build-fly-fight-rebuild loop.

## About page CTA set
- **Primary CTA:** Download alpha
- **Secondary CTA:** View roadmap
