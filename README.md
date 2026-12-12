# Mehdi Gitizadeh

This is a static, single-page portfolio. GitHub Pages serves the root of `main` at [mehdi-giti.github.io](https://mehdi-giti.github.io/). It needs no build step, framework, external scripts or font service.

## Preview and edit

From the repository root, run `python3 -m http.server 8000` and open [localhost:8000](http://localhost:8000/). Use a local server so the browser can preload the fonts.

- `index.html` contains the introduction, experience, biography, services, timeline, interests, contact links and metadata.
- `styles.css` sets the color palette, typography, layouts, scene framing, transitions and reduced-motion rules.
- `script.js` handles navigation, the portrait gallery, section reveals, timeline progress and footer year.
- `motion.js` renders the orbit, helix and wave. The playback section sets the scene duration and transition time in seconds.
- `assets/` contains the mark, original portrait PNGs, optimized WebP copies and three still frames rendered from the particle scenes.
- `assets/fonts/` contains local Latin subsets of DM Sans, Instrument Serif Italic and DM Mono from Fontsource, with the SIL Open Font License and credits in `OFL.txt`.

Changes pushed to the publishing branch trigger the Pages workflow. The homepage uses relative asset paths. If changing a stylesheet or script, update its cache version in the HTML as needed.

## Motion and accessibility

The opening uses WebGL 2 to project a single particle field into three shapes. The renderer limits its resolution and lowers it when frame times increase. Without WebGL, the same compositions dissolve between stills with a light layer drawn in Canvas 2D.

Select a segment to switch scenes, swipe the artwork on mobile or use the round playback control to pause and resume. Animation stops when the hero leaves the viewport or the tab is hidden. Visitors who prefer reduced motion start with a still scene and can opt into playback.

The page includes a skip link, visible keyboard focus and an Escape shortcut for closing the mobile menu. All sections, portraits and contact links remain accessible without JavaScript. Contact uses Telegram and LinkedIn. There are no analytics, forms or tracking cookies in the homepage code.
