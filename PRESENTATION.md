# Luna Wear — School Presentation

## My project

Luna Wear is a fictional clothing boutique with the slogan **“A little more you.”** The website uses lavender, soft pink, cream and charcoal to create a calm, modern fashion identity.

It has four pages: Home, Shop, Lookbook, and About & Contact. It is a school demonstration, so visitors cannot make real purchases and no personal information is collected.

## Objectives

- Structure a complete website using HTML.
- Create an attractive design that adapts to different screen sizes using CSS.
- Add working interactions with JavaScript.
- Organize a product catalog without a database.
- Use photographs responsibly and document their sources.
- Make the website easy to navigate with a mouse, touchscreen or keyboard.

## Features to show

- A custom moon logo and shared navigation with a mobile menu.
- 66 products across 35 types, divided into tops, bottoms, dresses, layers, footwear and headwear.
- Search, combined category and price filters, new arrivals, favorites and sorting.
- Product details, MAD prices, size selection, a demonstration size guide and related pieces.
- A shopping bag with quantity controls, removal and an automatically calculated total.
- Six curated looks and a **Build an Outfit** feature.
- A brand story, expandable FAQs and a simulated contact form.

## How the technologies work

### HTML: the structure

HTML creates the headings, navigation links, images, sections, forms and buttons. The four pages are separate HTML files linked together. Semantic elements such as `header`, `nav`, `main`, `section` and `footer` make the structure easier to understand.

### CSS: the appearance

CSS controls the colors, fonts, spacing and hover effects. Grid arranges the product cards and outfit slots. Flexbox aligns navigation and controls. Media queries adapt the layout to phones, tablets and computers. The site also respects visitors who prefer reduced animation.

The styles are organized into a base stylesheet and a second stylesheet for the expanded boutique layouts. Both are ordinary CSS.

### JavaScript: the interaction

The home page has three slides. JavaScript listens for clicks, arrow keys and swipes, then hides the other two slides. CSS animates the photo and text unless the visitor prefers reduced motion.

The product information is stored in an array in `data.js`. Each product has an ID, name, category, price, image and sizes. The main JavaScript file uses this data to create product cards and respond to clicks, searches and selections.

The `filter()` method decides which products to show. Sorting changes their order. The `reduce()` method adds up prices in the shopping bag. For example, two tees at 149 MAD cost `149 × 2 = 298 MAD`.

### How the outfit builder works

The styling board contains a top, bottoms, an optional layer, shoes and headwear. Each slot remembers a product ID and a size. JavaScript calculates the total from the same product catalog used by the Shop page.

The studio preselects M for clothes, EU 38 for shoes and one size for hats. Visitors can change these sizes. The Add Outfit button works as soon as a top and bottoms are selected. Before adding anything, the code checks every piece against the quantity limit. If one piece would exceed the limit, the complete action is rejected, so the bag never contains half an outfit by mistake.

### How choices are remembered

Browser local storage remembers the bag and favorite product IDs. It does not save messages or personal details. A local web server or GitHub Pages gives all four pages the same website address, allowing them to share these choices. Opening files directly can have different storage behavior depending on the browser.

## Live demonstration (about three minutes)

1. Open Home. Explain the logo, palette and category images.
2. Open Shop and choose Tops. Set a maximum price, then clear the filters.
3. Search for “lavender,” open the knit, and expand the demonstration size guide.
4. Choose size M, add it to the bag, increase its quantity, and show the MAD total.
5. Save a favorite and open the Favorites view using the header heart.
6. Open the Lookbook and choose **Make this look yours** on a curated outfit.
7. Select sizes, optionally replace a piece, then add the outfit to the bag.
8. Open About & Contact, expand a question, and submit a pretend message.
9. Explain that nothing is sold, no payment is taken, and the message is not sent or saved.

Use a local server for the demonstration so the bag and favorites are shared across pages. Keep the project folder as an offline backup.

## Oral presentation (about two minutes)

Hello everyone. Today I am presenting Luna Wear, a fictional clothing website with the slogan “A little more you.”

My goal was to create a modern boutique that is attractive, easy to understand and interactive. I chose lavender, soft pink, cream and charcoal for the visual identity, and a moon symbol for the logo.

The website has four pages. Home introduces the collection. Shop presents sixty-six products. In the Lookbook I can choose clothes, turn a 3D character and see the colors together. A popup shows what I put in the bag. The last page explains the brand idea and contains questions and a demonstration contact form.

I used three technologies. HTML gives the pages their structure. CSS controls the design and makes it adapt to different screen sizes. JavaScript makes the shopping features work.

Visitors can search for clothes, filter by category or price, and save favorites. When they select a product and a size, they can add it to a shopping bag. Changing the quantity updates the total in Moroccan dirhams.

My favorite feature is Build an Outfit. Visitors choose a top, bottoms, an optional layer, shoes and headwear. They select a size for each piece and can add the whole look to the bag. JavaScript checks the complete outfit before adding it.

The project does not need a database. Product information is stored in a JavaScript array, and the browser can remember the bag and favorites. The garment images are AI-generated. The fashion photographs are stored locally, with their sources listed in the credits.

This is only an educational demonstration. No real orders, payments or personal-information submissions are possible. The project helped me understand how design and code work together to create a complete website.

Thank you for listening.

## Questions I may be asked

**Why does the site have four pages?** Each page has a clear purpose, so visitors can move between shopping, inspiration and information.

**Why use vanilla JavaScript?** It keeps the project free of frameworks and makes the main programming ideas easier to explain.

**Where is the database?** There is no database. The catalog is a JavaScript array, and browser storage remembers only shopping choices.

**What makes it responsive?** CSS media queries change layouts, grid columns and navigation at smaller widths.

**Why must a size be selected?** It demonstrates form validation: the code checks required information before changing the bag.

**What happens if one outfit item reaches the limit?** The code checks all pieces first. If any item would exceed ten of the same size, nothing is added.

**Are the measurements and fabric details real?** No. They are clearly labeled examples for the fictional store, not specifications of the photographed clothing.

**What happens to contact messages?** The form prevents normal submission, shows feedback and clears the pretend message. It is never transmitted or stored.

**Is the website online?** It is prepared for free static hosting, but it has not been published. Publication requires the project owner's approval.

## How the 3D studio works

HTML provides a canvas, like a blank drawing board. JavaScript builds a character from rings of points in three dimensions. It connects the points into triangles, turns them when I drag and draws the nearest surfaces. Selecting a garment changes the shapes and colors. The model is a styling illustration. It cannot predict how a real size fits.

For the live demo, open the Lookbook, try **Surprise me**, rotate the model, choose four sizes and a one-size hat and add the outfit. The popup shows the new items and the bag total.

## Color choices

Each product offers its original color and three simulated finishes. Tap a swatch to change the preview. JavaScript uses the same color tables for the image filters and studio fabrics. The bag remembers the product, size and color together. Hats come in one size. The 3D views approximate the designs and colors.
