# VoidMech Homepage Content Pack

Brand usage note:
- Logotype display: `voidmech` (lowercase small caps in design treatment)
- Body text: `VoidMech` (CamelCase)

Facts in this pack come from the game repo (CHANGELOG.md, `game/data`, docs/DEV-GUIDE.md). Check a claim there before changing it. The game has no missions, no spending of ore, and no editing of a ship in a world yet; don't imply them.

## Hero section

## Option A (default)
**Eyebrow:** Build / fly / rebuild  
**Headline:** Spaceship Building & Battle Sandbox  
**Body:** What you build is how it flies. Assemble a ship block by block from hull, thrusters, gyros, generators, shields and weapons, and the dock shows how it will handle before you launch. Then take it into a 40 km asteroid belt where factions are at war, and find out.

**Primary CTA:** Download alpha (itch.io)  
**Secondary CTA:** Vote on the roadmap

## Option B (shorter)
**Eyebrow:** Public alpha  
**Headline:** Build your ship. Own the fight.  
**Body:** VoidMech is a ship-building sandbox where every block changes how your ship flies, fights and survives.

**Primary CTA:** Download alpha  
**Secondary CTA:** View roadmap

## Features section

**Eyebrow:** How it plays  
**Section title:** Core systems  
**Pictures (one per card, in order):** the build dock with its stats panel; a shield almost down under laser fire; Overview mode.

### Feature 1
**Kicker:** Design  
**Title:** What you build is how it flies  
**Copy:** Every ship is assembled block by block from 24 block types, and the layout alone sets its mass, thrust, turning, power and shields. Off-centre engines wobble and heavy ships turn slowly. The dock's live stats and warnings tell you how it will fly, and a test flight is one key away.

### Feature 2
**Kicker:** Combat  
**Title:** Damage you can feel  
**Copy:** Cannons, lasers, railguns, cloaks and warheads. Hits knock blocks off, and a ship that loses thrusters or generators flies differently at once. Every hit leaves a scar on the hull, wrecks break into pieces you can salvage, and a destroyed Control block explodes.

### Feature 3
**Kicker:** World  
**Title:** A belt that runs without you  
**Copy:** The Empire and the Alliance hunt Raiders while miners, haulers and salvagers work the belt. Every faction remembers what you do to it: push one too far and its patrols hunt you on sight. Mine ore, salvage wrecks, tow with the harpoon, and come back to a world that saved itself.

## Known issues
**Eyebrow:** Known issues  
**Title:** Current notes  

- The installer is unsigned, so Windows SmartScreen warns the first time you run it.
- A build that changes what a world holds cannot load worlds saved by an earlier version. Its release notes say so.
- Clip recording (F9) is off by default and costs some frame rate while it is on.
- In Windows Sandbox, and possibly other virtual or remote desktops, mouse steering in flight does nothing. The menus and the dock still work.

## Troubleshooting
**Eyebrow:** Troubleshooting  
**Title:** If the build fails to launch  

1. If SmartScreen stops the installer, choose More info, then Run anyway. It installs for your user only and needs no administrator.
2. Update your graphics driver: the game needs Vulkan 1.2.
3. If a saved world will not open, check whether it was saved by an older build.
4. Still stuck? Send a bug report with your hardware and the end of the newest log in `%APPDATA%\VoidMech\logs`.

## FAQ section
**Eyebrow:** FAQ  
**Title:** Pilot briefing

### Q: Where can I download the alpha?
A: The current alpha is distributed via the official VoidMech itch.io page. The latest build section on the roadmap lists the current version and its release notes; known issues and launch troubleshooting are above.

### Q: Is VoidMech available on Steam?
A: Not yet. Current public alpha distribution is through itch.io, and storefront expansion updates will be posted on the roadmap.

### Q: What kind of game is VoidMech?
A: VoidMech is a ship-building and space-combat sandbox. You build a ship block by block in the dock, and its layout decides how it flies; then you fly it in a persistent asteroid-belt world with mining, salvage, towing and a faction war going on around you.

### Q: Do my saved worlds carry over to a new build?
A: Not always. While VoidMech is in alpha, a build that changes what a world holds cannot load worlds saved by an earlier version, and its release notes say so. The game names the world it refused instead of loading it wrong.

### Q: How do I record a clip?
A: Add `-- --clips=on` after VoidMech.exe in a shortcut's Target and start the game from it, then press F9 at any time to save the last 30 seconds, picture and sound, as an MP4 under 20 MB. That is small enough to post on Discord (link) with a free account. Recording is off by default because it costs some frame rate.

### Q: Can I submit feedback or bug reports?
A: **Signal feedback** (link): broad thoughts on the core loop, ideas for mechanics, gameplay impressions and feature suggestions for ship building and combat. **Bug report** (link): crashes, graphical glitches and physics anomalies, with clear reproduction steps.

### Q: Will my feedback affect the roadmap?
A: Player feedback, bug reports, and community votes on the roadmap directly feed into implementation priorities, helping determine the sequencing and pacing of new features.

### Q: Do I need a high-end PC?
A: No. The alpha is developed and played on a laptop with Intel Iris Xe integrated graphics. It needs 64-bit Windows 11 and a graphics driver with Vulkan 1.2 support.

## Keep the signal open (support cards)
**Eyebrow:** Support  
**Title:** Keep the signal open  
Each card's button opens its form in a modal.

**Bug report:** Found something broken? Send a report with what you were doing, what you expected, and what happened instead. **CTA:** Report bug  
**Feedback:** Tell us what felt sharp, unclear, or frustrating. Your notes directly influence patch priorities. **CTA:** Send feedback  
**Newsletter:** Get build drops, roadmap updates, and focused playtest invites. **CTA:** Join newsletter

## Microcopy snippets (optional UI labels)

- **Status pill:** Alpha active  
- **Announcement badge:** New build available  
- **Roadmap teaser:** See what ships next  
- **Support link:** Open pilot support
