# VoidMech Gallery Content Pack

## Gallery page content (`/gallery`)

Linked from the header nav, after Roadmap. In the sitemap.

**Eyebrow:** Media  
**Title (h1):** Gallery  
**Intro:** Gameplay clips and screenshots from the VoidMech alpha, and every picture from a release's notes, newest release first.  
**Meta description:** Gameplay videos, screenshots and release-note pictures from VoidMech, the ship-building space-combat sandbox in alpha.  

## Videos
**Eyebrow:** Gameplay  
**Title:** Videos  
**Source:** the home hero clips (`homeHeroVideo.clips`), each over the hero poster, captioned with the clip's caption. A clip plays muted and looping while on screen (not for reduced motion); a click opens it with controls.  

## Screenshots
**Eyebrow:** In game  
**Title:** Screenshots  
**Source:** every screenshot the site ships (`siteImages`), captioned; a click opens it full size.  

## From the releases
**Eyebrow:** Release notes  
**Title:** From the releases  
**Source:** every picture and clip line in `content/releases/*.md` (docs/integrations/release-notes.md, "Pictures and clips"), grouped under each release's version (linking `/releases/<version>`) and date, newest release first. Each is captioned with its alt text below it.  
**Empty state:** the section is left out while no release carries a picture.  
