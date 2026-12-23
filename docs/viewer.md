# Viewer guide

The viewer is a web page that draws the genre tree. Open it at [genrebranch.com](https://genrebranch.com/).

## Controls

| Action | Result |
| --- | --- |
| Drag | Move the tree |
| Scroll or pinch | Zoom |
| Click a name | Select the genre and show its detail card. The branch does not open or close |
| Click a plus or minus mark | Open or close the branch of that genre. The selection does not change, unless it is in a branch that closes. Then it moves up to that genre |
| Type in the search box | Find a genre. The view zooms out, goes to the genre one level at a time, opens three levels below it and zooms in |
| Tree and Cloud buttons | Change between the tree and the point cloud. The point cloud shows each genre as one dot. A circle holds a genre and its sub-genres, and each large circle is one top genre. Names appear as you zoom in. Click a dot to show its detail card. Add `view=cloud` to the address to open it at the start The name of a top genre runs along the top of its circle. A name shows only when it is large enough to read, so zoom in to see more names |
| Options button | Opens a panel with the theme, font, spacing, motion, Zoom and Reset. On a phone it also holds the five view options |
| Theme menu | In Options. Change the colour theme (light or dark) |
| Text size buttons | In the top bar: smaller and larger. Four sizes: Small, Medium (the start), Large and Extra large. A button is off at its end of the range. The new size is announced. On a phone: the Text size menu in Options |
| Order button | In the top bar. It opens a menu. On a phone: the Order menu in Options. The order of the genres in each level of the tree: Standard (largest families at the top level, then A to Z), A to Z, Z to A, Largest first, Smallest first, or Main genres first. "No parent and no child" stays last |
| Follow button | In the top bar, with the crosshair icon. On at the start. The view moves to each genre that you select. On a phone: the Follow box in Options |
| Zoom slider | In Options. Shows when Follow is on. It sets the zoom for the selected genre: 0.5x to 3x in the tree, 0.8x to 6x in the point cloud |
| Font menu | In Options. Standard, or Atkinson Hyperlegible. The browser asks for the font files only after you pick it |
| Spacing menu | In Options. Standard, or Wide: taller rows in the tree, more line height, more space between letters and words |
| Motion menu | In Options. Match my device, Reduced or Full. Reduced switches off every animation, the search journey too. Full animates even if your device asks for less |
| Focus mode button | In the top bar, with the target icon. On a phone: the Focus mode box in Options. The tree shows only the selected genre, its path from the top and the genres below it. The rest is hidden. With no selection, the whole tree shows |
| Calm mode button | In the top bar, with the moon icon. On a phone: the Calm mode box in Options. One switch for a quiet page: motion is Reduced, the `+N` counts, the count line in the footer and the first-use tip are hidden, and hover effects stop. The detail card keeps its numbers |
| Reset options button | In Options. Resets the five view options and clears the theme, text size, order, font, spacing, motion, focus mode, calm mode and More info choices |
| Show root genres box | In Options, point cloud only. The top genres show as circle names. Tick the box to show their own dots too |
| Path row | Shows the drawn path from "All genres" to the selected genre. Click a step to go to it. The steps use the same type as the site name and show a soft box on hover |
| Footer | The first line shows the counts and the not-affiliated note. The second line is the site navigation in four groups: Explore, Project, Legal and GitHub. On a phone the footer is one row that scrolls sideways: the links first, then the counts and the note |
| Key and help | Shows the meaning of each mark and how to move. It opens and closes, and the page keeps your choice |
| Plus and minus buttons | Zoom in and out |
| Fit | Fit the whole tree in the window |
| Open one more level | Tree only. Open the next level of branches |
| Close all | Tree only. Close every branch |

## Keyboard

The tree is one tab stop. Press Tab to reach it, then use these keys.

| Key | Result |
| --- | --- |
| Arrow Up, Arrow Down | Go to the genre above or below in the same column |
| Arrow Right | Open the genre. If it is open, go to its first sub-genre |
| Arrow Left | Go to the parent. The open levels stay open |
| Home, End | Go to the first or last genre in the column |
| Enter or Space | Select the genre and show its detail card. The branch does not open |
| Escape | Close the Options panel or the search list. In the tree, close the deepest open level. Each press closes one more level. With no open level, clear the selection. At the top level the view zooms to show all |
| Shift+Escape | Close each open genre that does not lead to the selected genre |

## Reading the tree

- **Filled dot:** a main genre. It is a good value for a file's genre tag. The data field is `tag_level`.
- **Hollow dot:** a genre that is not a main genre. It is broader or narrower than a usual file tag.
- **Large dot with a plus sign:** the genre has sub-genres and is closed. The number after the name is the count of genres below it.
- **Large dot with a minus sign:** the genre has sub-genres and is open.
- **Small dot after a name:** the genre is open. A thin line runs from its marker to this dot at the end of the column. One vertical line starts at the dot, and each sub-genre has its own short branch from that line. No two lines overlap.
- **Ring:** the selected genre. The path to it and the genres below it stay in the full text colour. Other names are muted.
- **Solid line:** the parent comes from Wikidata or MusicBrainz. **Dashed line:** the parent comes from Discogs co-occurrence.
- **One place per genre:** the tree shows each genre once, under its most confident parent: Wikidata, then MusicBrainz, then two-step Wikidata, then Discogs. The detail card lists every parent with its confidence.

## Detail card

The card always shows the name, the key and the "Main genre" mark. Below them it shows the links, the two actions and a "More info" drop-down.

The drop-down is closed at the start. Select "More info" to open it. It holds the level, the source of the name, the parents, the genres below and the other names. The viewer remembers the choice. Reset options clears it.

The tree draws each genre once, under its most confident parent. If the genre is also a parent of genres that the tree draws elsewhere, the card lists them in the row "Also parent of". Its links open in a new tab:

- Wikipedia
- Wikidata
- MusicBrainz
- Discogs
- Beatport search

The Beatport link is a search for the genre name. The viewer does not know if Beatport uses that name.

## Themes

| Menu entry | Result |
| --- | --- |
| Theme: Match my device | Light or dark, as your device is set |
| Light theme: Chalk (warm) | Warm off-white |
| Light theme: Frost (cool blue) | Pale blue |
| Dark theme: Slate (grey) | Dark grey |
| Dark theme: Dusk (navy) | Dark navy |
| Light theme: Press (paper and red) | Cream paper, red accent |
| Dark theme: Acid (lime) | Near black, lime accent |
| Dark theme: Cobalt (deep blue) | Deep blue, white text |
| Light theme: Grove (green) | Pale green |
| Dark theme: Orchid (plum) | Dark plum, pink accent |
| Light theme: Mono (black and white) | White, black text |
| High contrast: light | White, black text, thicker lines and focus rings. Every text pair is 7:1 or more |
| High contrast: dark | Black, white text, yellow accent, thicker lines and focus rings. Every text pair is 7:1 or more |
| Colour-safe: light (blue and orange) | Light, with a blue and an orange that people with red-green colour-vision difference can tell apart. Every pair is 4.5:1 or more |

The viewer remembers your choice in the local storage of your browser. The genre pages, the A to Z page and the information pages read the same stored theme, text size, font, spacing, motion and calm choices. The colour values live in `site/index.html`. The build copies them into `site.css`.

## Deep links and genre pages

- **Deep link:** add `?g=<key>` to the viewer address. The viewer opens that genre. Example: `?g=acid-house`.
- **Genre page:** each genre has one static page at `genre/<key>.html`. These pages give search engines one address per genre.
- **Information pages:** `about.html`, `method.html`, `faq.html`, `licence.html`, `privacy.html`, `accessibility.html` and `disclaimer.html`. The viewer footer and the menu on every generated page link to them. `faq.html` answers common questions and links to the page or file that holds the detail.
- **Breadcrumbs:** each generated page, except the 404 page, shows a path under the header. The last item is the current page and is not a link. A genre page shows Home, All genres A to Z, the parents and the genre.
- **Back and next:** an information page ends with two buttons, in menu order. The first page goes back to the tree. The last page goes on to the A to Z page. A genre page has buttons for the genres before and after it in A to Z order, and a link to its letter on the A to Z page.
- **Footer:** the generated pages show the same four link groups as the viewer footer. The list is in `tools/build_site.py`. The build stops if `site/index.html` has other links.

## Privacy

- The viewer sets no cookie.
- The viewer has no tracker.
- The viewer makes no request to another site. The d3 library and the Atkinson Hyperlegible font (SIL Open Font Licence 1.1) are in the repo (`site/vendor/`).
- Links on the detail card go to other sites only when you click them.

## Build the site

Run `python tools/build_site.py` after `python tools/build.py` and `python tools/check.py`. The [data guide](data-guide.md) describes the data that the viewer reads.
