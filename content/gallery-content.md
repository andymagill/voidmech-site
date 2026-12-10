# VoidMech Gallery Content Pack

## Gallery page content (`/gallery`)

Linked from the header nav, after Roadmap. In the sitemap.

**Eyebrow:** Media  
**Title (h1):** Gallery  
**Intro:** Gameplay clips and screenshots from the VoidMech alpha, the template ships it comes with, and every picture from a release's notes, newest release first.  
**Meta description:** Gameplay videos, screenshots, template ships and release-note pictures from VoidMech, the ship-building space-combat sandbox in alpha.  

## Videos
**Eyebrow:** Gameplay  
**Title:** Videos  
**Source:** the home hero clips (`homeHeroVideo.clips`), each over the hero poster, captioned with the clip's caption. A clip plays muted and looping while on screen (not for reduced motion); a click opens it with controls.  

## Screenshots
**Eyebrow:** In game  
**Title:** Screenshots  
**Source:** every screenshot the site ships (`siteImages`), captioned; a click opens it full size.  

## Template ships
**Eyebrow:** Hangar  
**Title:** Template ships  
**Intro:** Every world starts with a ship from the Ship Catalog. Fly a template as it is, or change it in the dock: your first edit makes a copy of your own.  
**Cards (`hangarShips`):** the catalog's own thumbnails (`game/data/ships/*.png` in the game repo, 480 × 270, copied to `public/assets/images/ships/`), the name as an h3, the block count (from the ship's `.vmship.json`) and one line:

- **Dart** (14 blocks): A light, quick fighter: one engine and a laser. The Dart R trades the laser for a railgun and a cloak.
- **Wasp** (45): An armoured fighter with twin cannons. The Wasp S carries lasers and a shield; the Wasp R, railguns and a cloak.
- **Bolt** (57): An all-rounder with lasers, two mining beams and a hold. The Bolt B and Bolt C are its laser and cannon gunships.
- **Hulk** (446): A heavy armoured slab with cannons, lasers and six shield generators. It turns slowly and takes a beating.
- **Miner** (19): A small mining ship: one mining beam and two cargo blocks to carry ore home.
- **Pelican** (100): A hauler built around 36 cargo blocks.
- **Salvager** (24): A salvage beam and two cargo blocks: it cuts blocks off wrecks and carries them home whole.
- **Tug** (27): A small ship built around a harpoon, for towing wrecks and other ships, or mooring to a station.
- **Pilgrim** (385): A big unarmed prospector: three mining beams, a sensor and 21 main engines.

## From the releases
**Eyebrow:** Release notes  
**Title:** From the releases  
**Source:** every picture and clip line in `content/releases/*.md` (docs/integrations/release-notes.md, "Pictures and clips"), grouped under each release's version (linking `/releases/<version>`) and date, newest release first. Each is captioned with its alt text below it.  
**Empty state:** the section is left out while no release carries a picture.  
