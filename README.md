# Luna Wear — The Everyday Edit, Vol. 03

A fictional, four-page clothing boutique for a first-year high school project. Built with **HTML5, CSS3 and vanilla JavaScript**. No framework, backend, database, account, payment service or build step.

## Open the project

Open **index.html** in a modern browser. All photographs, scripts and styles are local, so the pages work offline.

**For a shared bag and favorites across pages, use a local web server or GitHub Pages.** Browsers handle storage for directly opened `file://` pages differently and may give each page separate storage. The free VS Code Live Server extension is an easy local option: open the project folder, then open `index.html` with Live Server.

If Node.js is already installed, the optional development preview also works:

```text
node .qa/serve.cjs
```

Visit `http://127.0.0.1:4173`. Press Ctrl+C in that terminal to stop the preview. No package installation is needed for this server. It binds only to this computer; it does not publish the project.

## Explore the boutique

| Page            | What it contains                                                                                                                                            |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Home            | Editorial cover, four illustrated category tiles, six new arrivals, featured outfits and a brand introduction.                                             |
| Shop            | 66 products across 35 types, grouped into tops, bottoms, dresses, layers, footwear and headwear. Search, category filters, new arrivals, favorites, maximum price and price/name sorting. |
| Lookbook        | Six curated outfits and an interactive Build an Outfit styling board.                                                                                       |
| About & Contact | Fictional brand story, six FAQ accordions and a simulated contact form.                                                                                     |

All prices are in Moroccan dirhams (MAD). Each product has an AI-generated garment image, description, color label, available sizes, fit/care information, a demonstration size chart and related products. Photographs illustrate imaginary products; no real merchandise is offered.

## Try the shopping features

1. Open Shop. Combine a category, search term and maximum price. Use the active filter chips or **Clear all** to reset them.
2. Open a product, choose a size and add it to the bag. Select **View bag** to see the result.
3. Increase or decrease quantities, remove pieces, and check the total. Each product and size can have at most ten items.
4. Select **Finish demo shopping**. It shows a confirmation but keeps the bag, places no order and takes no payment.
5. Tap a product's heart. The header heart opens the Shop's Favorites view.
6. Open the Lookbook and drag the model to rotate it. Use **Surprise me** or scroll down and choose **Make this look yours**. Select sizes, replace pieces if you like, then add the outfit to your bag.

The studio approximates colors and silhouettes. Neutral basics fill empty slots. Size choices only affect the bag. The confirmation popup shows added pieces and the total for the entire bag.

The outfit builder requires a top and bottoms. Layers, footwear and headwear are optional. Choose EU sizes 36–41 for shoes. The studio starts with M, EU 38 and one-size hats. Swapping pieces keeps your chosen sizes until you start fresh. Before adding an outfit, JavaScript checks the entire selection: if any line would exceed the quantity limit, **nothing is added**.

## Project files

- `index.html`, `shop.html`, `lookbook.html`, `about.html`: the four static pages.
- `data.js`: the catalog and curated looks. Edit these objects to customize products.
- `studio.js` draws the rotatable 3D avatar on the Lookbook canvas using plain JavaScript.
- `script.js`: shared cart, favorites, dialogs, page-specific controls and the outfit builder.
- `style.css`: base palette, typography, cards and responsive styles.
- `boutique.css`: the expanded layouts and refinements for the four-page edition, loaded after the base styles.
- `assets/`: local photos, the custom moon logo and `IMAGE-CREDITS.md`.
- `PRESENTATION.md`: a simple explanation, oral presentation and live demo sequence.
- `.qa/`: optional development tests, preview helpers and validation notes; not required for hosting.

The JavaScript checks which elements exist before setting up page-specific features. Product IDs connect the catalog, saved favorites, bag entries and lookbook outfits. Existing IDs 1–12 remain intact; the expanded catalog adds IDs 13–66.

## Privacy and accessibility

No names, email addresses, addresses, payment information, analytics or trackers are used. Only product IDs, color choices, sizes and quantities are saved in the browser under `luna-cart` and `luna-favorites`. If storage is blocked, the current page still works without persistence.

The contact form accepts **pretend messages only**. It validates the fields, displays a confirmation and clears the message without transmitting or saving it. Product fabric, care and sizing text are explicitly illustrative.

The site includes keyboard-accessible controls, skip links, labeled fields, visible focus, native modal dialogs, Escape-to-close behavior, live feedback, native FAQ disclosures and reduced-motion support. Mobile navigation uses an accessible menu button.

## Customize it

Change an object's `name`, `price`, `color`, `description`, `image`, `sizes`, `fit`, `fabric` or `care` in `data.js`. Set `isNew` to control new-arrival placement. Each look references catalog IDs rather than duplicating prices. Update the photo credits whenever replacing an image.

Shared colors are CSS variables at the top of `style.css`. Page content is ordinary HTML, so it can be edited directly. No generator or package manager is needed to run or customize the website.

## Testing

The development tests use jsdom, which is not a website dependency:

```text
npm install --no-save --package-lock=false jsdom
node .qa/test-v2.cjs
node .qa/check-files.cjs
node --check script.js
node --check data.js
```

See `.qa/VALIDATION.md` for the checks performed and visual-review limits.

## GitHub Pages — only when approved

[Open the live Luna Wear site](https://farouk-alt.github.io/luna-wear/). The ready-to-upload copy is in `github-pages/`, and the same files are packaged in `luna-wear-github-pages.zip`. Extract the ZIP and upload its contents to the repository root. Do not upload the ZIP itself or an extra enclosing folder. The package includes `.nojekyll` and excludes all testing tools and development dependencies.

Follow **[GITHUB-PAGES.md](GITHUB-PAGES.md)** for the exact setup steps, school-device checklist, and troubleshooting. Students can open the public link on any connected device. Each device keeps its own bag and favorites.

Configure GitHub Pages to serve the repository's main branch root. All website links and asset paths are relative, so repository subdirectory hosting is supported. No API keys, secrets, paid services or build commands are needed. The `.qa/responsive.html` file is only a local layout-testing tool; it now uses relative files and works without the optional preview server.

Photograph sources and reuse terms are recorded in `assets/IMAGE-CREDITS.md`. The photographers, models and any depicted brands do not endorse Luna Wear.

## Color choices

Each product offers its original color and three simulated finishes. Tap a swatch to change the preview. JavaScript uses the same color tables for the image filters and studio fabrics. The bag remembers the product, size and color together. Hats come in one size. The 3D views approximate the designs and colors.
