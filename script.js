/* Luna Wear interaction layer.
   Data lives in data.js. Each page initializes only the features it contains. */
(() => {
  "use strict";
  const { products, looks } = window.LunaData;
  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => [...document.querySelectorAll(selector)];
  // Manual carousel. The reader controls the pace with touch, keys or buttons.
  const campaign = $(".campaign");
  if (campaign) {
    const slides = $$(".edit");
    const markers = $$(".edit-track button");
    let current = 0;
    function showSlide(index) {
      current = (index + slides.length) % slides.length;
      slides.forEach((slide, i) => {
        slide.hidden = current !== i;
        markers[i].setAttribute("aria-pressed", String(current === i));
      });
      const shortcut = $(".studio-link");
      shortcut.href = current === 2 ? "shop.html" : "lookbook.html#studio";
      shortcut.textContent = current === 2 ? "✧  Shop all pieces ↗" : "✧  Try the 3D studio ↗";
      $("#edit-number").textContent = String(current + 1).padStart(2, "0");
    }
    const [prev, next] = $$(".edit-controls > button");
    prev.onclick = () => showSlide(current - 1);
    next.onclick = () => showSlide(current + 1);
    markers.forEach((button, i) => button.onclick = () => showSlide(i));
    campaign.addEventListener("keydown", (event) => {
      if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
      event.preventDefault();
      showSlide(current + (event.key === "ArrowLeft" ? -1 : 1));
      if (event.target.closest(".edit")) slides[current].querySelector("a").focus();
    });
    let start;
    campaign.addEventListener("touchstart", (event) => {
      start = event.touches.length === 1 ? event.touches[0] : null;
    }, { passive: true });
    campaign.addEventListener("touchend", (event) => {
      if (!start) return;
      const end = event.changedTouches[0];
      const dx = end.clientX - start.clientX;
      if (Math.abs(dx) > Math.max(45, Math.abs(end.clientY - start.clientY)))
        showSlide(current + (dx < 0 ? 1 : -1));
      start = null;
    });
  }

  const product = (id) => products.find((p) => p.id === Number(id));
  const money = (value) => `${value.toLocaleString("en-US")} MAD`;
  // Escape text before it is used in an HTML template (including search terms).
  const escape = (value) =>
    String(value).replace(
      /[&<>"']/g,
      (char) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[char],
    );
  const LIMIT = 10;
  let toastTimer;
  let detailOrigin;
  function readSaved(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? fallback;
    } catch {
      return fallback;
    }
  }
  function loadFavorites() {
    const saved = readSaved("luna-favorites", []);
    return new Set(
      Array.isArray(saved)
        ? saved.filter((id) => product(id) && Number.isInteger(id))
        : [],
    );
  }
  function loadCart() {
    const saved = readSaved("luna-cart", []);
    const valid = [];
    if (!Array.isArray(saved)) return valid;
    saved.forEach((item) => {
      if (
        !item ||
        !Number.isInteger(item.id) ||
        !product(item.id)?.sizes.includes(item.size) ||
        !Number.isInteger(item.quantity) ||
        item.quantity < 1
      )
        return;
      const shade =
        Number.isInteger(item.shade) && product(item.id).colors[item.shade]
          ? item.shade
          : 0;
      const existing = valid.find(
        (row) =>
          row.id === item.id && row.size === item.size && row.shade === shade,
      );
      if (existing)
        existing.quantity = Math.min(LIMIT, existing.quantity + item.quantity);
      else
        valid.push({
          id: item.id,
          size: item.size,
          shade,
          quantity: Math.min(LIMIT, item.quantity),
        });
    });
    return valid;
  }
  let favorites = loadFavorites();
  let cart = loadCart();
  function saveState() {
    try {
      localStorage.setItem("luna-favorites", JSON.stringify([...favorites]));
      localStorage.setItem("luna-cart", JSON.stringify(cart));
    } catch {
      /* With storage blocked, the current page still works. */
    }
    updateCounts();
  }
  function updateCounts() {
    const count = cart.reduce((sum, row) => sum + row.quantity, 0);
    $("#cart-count").textContent = count;
    $("#cart-toggle").setAttribute(
      "aria-label",
      `Open shopping bag, ${count} items`,
    );
    $("#favorite-count").textContent = favorites.size;
    $("#favorite-count").parentElement.setAttribute(
      "aria-label",
      "View favorites, " + favorites.size + " saved",
    );
    $$("[data-favorite]").forEach((button) => {
      const p = product(button.dataset.favorite);
      const saved = favorites.has(p.id);
      button.classList.toggle("saved", saved);
      button.setAttribute("aria-pressed", String(saved));
      button.setAttribute(
        "aria-label",
        `${saved ? "Remove" : "Save"} ${p.name} ${saved ? "from" : "to"} favorites`,
      );
      button.textContent = saved ? "♥" : "♡";
    });
  }
  function notify(message) {
    clearTimeout(toastTimer);
    $("#toast").textContent = message;
    $("#toast").classList.add("visible");
    toastTimer = setTimeout(
      () => $("#toast").classList.remove("visible"),
      3000,
    );
  }

  // Validate the complete batch BEFORE modifying the cart. An outfit is all-or-nothing.
  function addItems(items) {
    if (
      !items.length ||
      items.some((item) => !product(item.id)?.sizes.includes(item.size))
    )
      return "Please choose a size for each selected piece.";
    const next = cart.map((row) => ({ ...row }));
    for (const item of items) {
      const shade = item.shade || 0;
      const existing = next.find(
        (row) =>
          row.id === item.id && row.size === item.size && row.shade === shade,
      );
      if (existing?.quantity >= LIMIT)
        return `${product(item.id).name} in ${item.size} has reached the demo limit of ${LIMIT}. Nothing was added.`;
      if (existing) existing.quantity++;
      else next.push({ id: item.id, size: item.size, shade, quantity: 1 });
    }
    cart = next;
    saveState();
    return "";
  }

  // Build a color filter only when a visitor selects that shade.
  const filters = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  filters.setAttribute("width", 0);
  filters.setAttribute("height", 0);
  filters.setAttribute("aria-hidden", "true");
  filters.style.position = "absolute";
  document.body.append(filters);
  function finish(p, index = 0) {
    if (!index) return "";
    const id = "finish-" + p.id + "-" + index;
    if (!document.getElementById(id)) {
      const table = window.LunaData.tintTable(p, index);
      const filter = document.createElementNS(filters.namespaceURI, "filter");
      filter.id = id;
      filter.setAttribute("color-interpolation-filters", "sRGB");
      filter.innerHTML = `<feColorMatrix type="matrix" values=".3 .59 .11 0 0 .3 .59 .11 0 0 .3 .59 .11 0 0 0 0 0 1 0"/><feComponentTransfer>${["R", "G", "B"].map((channel, i) => `<feFunc${channel} type="table" tableValues="${table[i].map((n) => (n / 255).toFixed(3)).join(" ")}"/>`).join("")}</feComponentTransfer>`;
      filters.append(filter);
    }
    return "url(#" + id + ")";
  }
  const chosenColors = new Map();
  const choice = (p) => chosenColors.get(p.id) || 0;
  function swatches(p, index = 0) {
    return `<div class="swatches" role="group" aria-label="Color for ${escape(p.name)}">${p.colors.map((c, i) => `<button type="button" data-shade="${i}" data-item="${p.id}" aria-pressed="${i === index}" title="${escape(c.name)}" aria-label="${escape(c.name)}" style="--shade:#${c.hex}"></button>`).join("")}</div>`;
  }
  function previewLink(p, index) {
    const key = p.category === "Footwear" ? "shoes" : "headwear";
    return (
      "lookbook.html?" +
      key +
      "=" +
      p.id +
      (index ? "&shade=" + index : "") +
      "#studio"
    );
  }
  function changeColor(target) {
    const p = product(target.dataset.item);
    const index = Number(target.dataset.shade);
    const slot = target.closest(".outfit-slot");
    if (slot) {
      const key = slot.querySelector("[data-outfit-product]").dataset
        .outfitProduct;
      if (
        key === "headwear" &&
        $("#shoe-view").getAttribute("aria-pressed") === "true"
      )
        $("#shoe-view").click();
      outfit[key].shade = index;
      renderBuilder();
      $("#outfit-" + key)
        .closest(".outfit-slot")
        .querySelector('[data-shade="' + index + '"]')
        .focus({ preventScroll: true });
      return;
    }
    chosenColors.set(p.id, index);
    const active = Object.values(outfit).find((row) => row.id === p.id);
    if (active) {
      active.shade = index;
      renderBuilder();
    }
    for (const group of $$(".product-card, #product-details")) {
      if (!group.querySelector('[data-item="' + p.id + '"]')) continue;
      group
        .querySelectorAll("[data-shade]")
        .forEach((btn) =>
          btn.setAttribute(
            "aria-pressed",
            String(Number(btn.dataset.shade) === index),
          ),
        );
      const img = group.querySelector("img");
      img.style.filter = finish(p, index);
      img.alt = p.name + " in " + p.colors[index].name;
      group.querySelector(".shade-name").textContent = p.colors[index].name;
      const link = group.querySelector(".try-color");
      if (link) link.href = previewLink(p, index);
    }
  }

  function card(p) {
    const saved = favorites.has(p.id);
    return `<article class="product-card"><div class="product-photo"><button class="photo-link" data-product="${p.id}" aria-label="View ${escape(p.name)}"><img src="${p.image}" style="filter:${finish(p, choice(p))}" alt="${escape(p.name)} in ${escape(p.colors[choice(p)].name)}" width="600" height="800" loading="lazy"></button>${p.isNew ? '<span class="product-badge">NEW</span>' : ""}<button class="favorite-button ${saved ? "saved" : ""}" data-favorite="${p.id}" aria-label="${saved ? "Remove" : "Save"} ${escape(p.name)} ${saved ? "from" : "to"} favorites" aria-pressed="${saved}">${saved ? "♥" : "♡"}</button><button class="quick-view" data-product="${p.id}">Discover this piece</button></div><div class="product-info"><h3 class="product-name"><button data-product="${p.id}">${escape(p.name)}</button></h3><div class="product-meta"><p class="shade-name">${escape(p.colors[choice(p)].name)}</p><span class="price">${money(p.price)}</span></div>${swatches(p, choice(p))}</div></article>`;
  }

  // Shop filters combine; they never silently override each other.
  let category = "All";
  const types = [...new Set(products.map((p) => p.type))].sort();
  function renderProducts() {
    if (!$("#product-grid")) return;
    const query = $("#search").value.trim().toLowerCase();
    const max = Number($("#max-price").value);
    let visible = products.filter(
      (p) =>
        (category === "All" ||
          p.category === category ||
          p.type === category) &&
        (!$("#new-only").checked || p.isNew) &&
        (!$("#favorites-only").checked || favorites.has(p.id)) &&
        p.price <= max &&
        `${p.name} ${p.colors.map((c) => c.name).join(" ")} ${p.category} ${p.type} ${p.category === "Footwear" ? "shoes" : p.category === "Headwear" ? "hats" : ""}`
          .toLowerCase()
          .includes(query),
    );
    // Pick the matching swatch when a visitor searches for a color.
    if (query.length >= 3)
      for (const p of visible) {
        const match = p.colors.findIndex((c) => c.name.toLowerCase() === query);
        if (match >= 0) chosenColors.set(p.id, match);
      }
    const sort = $("#sort").value;
    if (sort === "low") visible.sort((a, b) => a.price - b.price);
    if (sort === "high") visible.sort((a, b) => b.price - a.price);
    if (sort === "name") visible.sort((a, b) => a.name.localeCompare(b.name));
    $("#product-grid").innerHTML = visible.map(card).join("");
    $("#results-count").textContent =
      `${visible.length} ${visible.length === 1 ? "piece" : "pieces"} to make your own`;
    $("#empty-state").hidden = visible.length > 0;
    $("#price-output").textContent = money(max);
    $$("[data-category]").forEach((button) => {
      button.classList.toggle("active", button.dataset.category === category);
      button.setAttribute(
        "aria-pressed",
        String(button.dataset.category === category),
      );
    });
    $("#garment").value = types.includes(category) ? category : "";
    const chips = [];
    if (category !== "All") chips.push(["category", category]);
    if (query) chips.push(["search", `Search: ${$("#search").value.trim()}`]);
    if ($("#new-only").checked) chips.push(["new", "New arrivals"]);
    if ($("#favorites-only").checked) chips.push(["favorites", "Favorites"]);
    if (max < 600) chips.push(["price", `Up to ${money(max)}`]);
    $("#active-filters").innerHTML =
      chips
        .map(
          ([key, label]) =>
            `<button class="filter-chip" data-clear-filter="${key}" aria-label="Remove filter: ${escape(label)}">${escape(label)} ×</button>`,
        )
        .join("") +
      (chips.length
        ? '<button class="text-button" data-reset-filters>Clear all</button>'
        : "");
  }
  function resetFilters() {
    category = "All";
    $("#search").value = "";
    $("#new-only").checked = false;
    $("#favorites-only").checked = false;
    $("#max-price").value = "600";
    $("#sort").value = "featured";
    renderProducts();
    $(".filter").focus({ preventScroll: true });
  }
  if ($("#product-grid")) {
    for (const type of types) $("#garment").add(new Option(type, type));
    $("#garment").addEventListener("change", (event) => {
      category = event.target.value || "All";
      renderProducts();
    });
    const params = new URLSearchParams(location.search);
    if (
      [
        "Tops",
        "Bottoms",
        "Dresses",
        "Layers",
        "Footwear",
        "Headwear",
        ...types,
      ].includes(params.get("category"))
    )
      category = params.get("category");
    $("#new-only").checked = params.get("view") === "new";
    $("#favorites-only").checked = params.get("view") === "favorites";
    ["search", "max-price"].forEach((id) =>
      $(`#${id}`).addEventListener("input", renderProducts),
    );
    ["sort", "new-only", "favorites-only"].forEach((id) =>
      $(`#${id}`).addEventListener("change", renderProducts),
    );
    $("#reset-filters").addEventListener("click", resetFilters);
    renderProducts();
    if (location.hash === "#search") $("#search").focus();
  }
  if ($("#new-grid"))
    $("#new-grid").innerHTML = products
      .filter((p) => p.isNew)
      .slice(0, 6)
      .map(card)
      .join("");

  // One shared confirmation for a single item or a whole outfit.
  const receipt = document.createElement("dialog");
  receipt.id = "bag-receipt";
  receipt.setAttribute("aria-labelledby", "receipt-title");
  document.body.append(receipt);
  function confirmAddition(items) {
    if ($("#product-dialog").open) $("#product-dialog").close();
    const total = cart.reduce(
      (sum, row) => sum + row.quantity * product(row.id).price,
      0,
    );
    receipt.innerHTML = `
      <button class="close-button" data-close="bag-receipt" aria-label="Close confirmation">×</button>
      <div class="receipt-heading"><span aria-hidden="true">✓</span><p class="eyebrow">LUNA WEAR  /  DEMO BAG</p>
      <h2 id="receipt-title">${items.length === 1 ? "Added to your bag" : "Your look is in the bag"}<em>!</em></h2></div>
      <div class="receipt-list">${items
        .map((item) => {
          const p = product(item.id);
          return `<div><img src="${p.image}" style="filter:${finish(p, item.shade)}" alt=""><p>${escape(p.name)}<small>${escape(p.colors[item.shade || 0].name)} · ${item.size}</small></p><strong>${money(p.price)}</strong></div>`;
        })
        .join("")}</div>
      <div class="receipt-total">Bag total <strong>${money(total)}</strong></div>
      <button class="button dark" data-view-bag autofocus>View bag →</button>
      <button class="text-button" data-close="bag-receipt">Keep shopping</button>`;
    openDialog("bag-receipt");
  }
  // Native dialogs provide modal keyboard focus and Escape-to-close behavior.
  function openDialog(id) {
    $$(".header nav.open").forEach((nav) => nav.classList.remove("open"));
    setMenu(false);
    const dialog = $(`#${id}`);
    if (!dialog.open) dialog.showModal();
    document.body.classList.add("modal-open");
  }
  $$("dialog").forEach((dialog) => {
    dialog.addEventListener("close", () => {
      document.body.classList.toggle("modal-open", Boolean($("dialog[open]")));
      if (
        dialog.id === "product-dialog" &&
        !document.querySelector("dialog[open]") &&
        detailOrigin?.isConnected
      )
        detailOrigin.focus({ preventScroll: true });
    });
    dialog.addEventListener("click", (event) => {
      if (event.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      if (
        event.clientX < r.left ||
        event.clientX > r.right ||
        event.clientY < r.top ||
        event.clientY > r.bottom
      )
        dialog.close();
    });
  });
  const measurements = [
    ["XS", "80–84", "62–66", "86–90"],
    ["S", "85–89", "67–71", "91–95"],
    ["M", "90–94", "72–76", "96–100"],
    ["L", "95–101", "77–83", "101–107"],
    ["XL", "102–108", "84–90", "108–114"],
  ];
  function showProduct(id) {
    const p = product(id);
    if (!p) return;
    if (!$("#product-dialog").open) detailOrigin = document.activeElement;
    const footwear = p.category === "Footwear";
    const hat = p.category === "Headwear";
    const related = [
      ...products.filter((x) => x.category === p.category && x.id !== p.id),
      ...products.filter((x) => x.category !== p.category),
    ].slice(0, 3);
    $("#product-details").innerHTML =
      `<div class="detail-image-wrap"><img class="detail-image" src="${p.image}" style="filter:${finish(p, choice(p))}" alt="${escape(p.name)} in ${escape(p.colors[choice(p)].name)}"></div><div class="detail-copy"><p class="eyebrow">LUNA WEAR / ${p.type.toUpperCase()}</p><h2 id="detail-title">${escape(p.name)}</h2><p class="detail-price">${money(p.price)}</p><p class="detail-description">${escape(p.description)}</p><p class="detail-color">Color · <span class="shade-name" aria-live="polite">${escape(p.colors[choice(p)].name)}</span></p>${swatches(p, choice(p))}<form id="add-form"><fieldset class="sizes"><legend>Choose your ${footwear ? "EU shoe " : ""}size</legend>${p.sizes.map((size) => `<label class="size-option"><input type="radio" name="size" value="${size}" ${hat ? "checked" : ""} required><span>${size}</span></label>`).join("")}</fieldset><button class="button dark" type="submit">Add to bag</button></form><div id="add-status" class="detail-status" role="status"></div>${footwear || hat ? `<a class="text-link try-color" href="${previewLink(p, choice(p))}">Preview ${hat ? "this hat" : "this pair"} in 3D ↗</a>` : ""}<div class="product-facts">${
        hat
          ? "<details><summary>One size</summary><p>One size for the demo model.</p></details>"
          : footwear
            ? "<details><summary>Size guide · EU 36–41</summary><p>Choose your usual European shoe size. Sizes are illustrative for this school project.</p></details>"
            : `<details><summary>Size guide · XS–XL</summary><p>Illustrative body measurements in centimeters, not measurements of the photographed garments.</p><table class="size-table"><caption class="fine-print">Demonstration size chart (cm)</caption><thead><tr><th scope="col">Size</th><th scope="col">Chest</th><th scope="col">Waist</th><th scope="col">Hips</th></tr></thead><tbody>${measurements
                .map(
                  (row) =>
                    `<tr><th scope="row">${row[0]}</th>${row
                      .slice(1)
                      .map((n) => `<td>${n}</td>`)
                      .join("")}</tr>`,
                )
                .join("")}</tbody></table></details>`
      }<details><summary>Fit, material & care</summary><p>${escape(p.fit)}</p><p>Illustrative material: ${escape(p.fabric)}.</p><p>${escape(p.care)}</p></details></div><p class="detail-note">Imaginary product · AI-generated product image · No real orders.</p><div class="related-products"><h3>A few more you might love</h3><div class="related-list">${related.map((x) => `<button data-product="${x.id}"><img src="${x.image}" alt="${escape(x.name)}" loading="lazy">${escape(x.name)}</button>`).join("")}</div></div></div>`;
    $("#add-form").addEventListener("submit", (event) => {
      event.preventDefault();
      const size = new FormData(event.currentTarget).get("size");
      const error = addItems([{ id: p.id, size, shade: choice(p) }]);
      if (error) {
        $("#add-status").textContent = error;
        return;
      }
      confirmAddition([{ id: p.id, size, shade: choice(p) }]);
    });
    openDialog("product-dialog");
    $("#product-dialog").scrollTop = 0;
    $("#product-dialog>.close-button").focus({ preventScroll: true });
  }
  function openCart() {
    if (receipt.open) receipt.close();
    if ($("#product-dialog").open) $("#product-dialog").close();
    renderCart();
    openDialog("cart-dialog");
  }
  function renderCart() {
    if (!cart.length) {
      $("#cart-items").innerHTML =
        '<div class="cart-empty"><span>♡</span><h3>Your next favorite is waiting.</h3><p>Your shopping bag is empty.</p><a class="button dark" href="shop.html">Explore the collection</a></div>';
      $("#cart-summary").innerHTML = "";
      return;
    }
    $("#cart-items").innerHTML = cart
      .map((item, index) => {
        const p = product(item.id);
        return `<article class="cart-item"><img style="filter:${finish(p, item.shade)}" src="${p.image}" alt="${escape(p.name)}"><div><h3>${escape(p.name)}</h3><p>${escape(p.colors[item.shade || 0].name)} · ${item.size} · ${money(p.price)}</p><div class="cart-controls"><button class="quantity-button" data-quantity="${index}" data-change="-1" aria-label="Decrease ${escape(p.name)}, size ${item.size}" ${item.quantity === 1 ? "disabled" : ""}>−</button><span aria-label="Quantity">${item.quantity}</span><button class="quantity-button" data-quantity="${index}" data-change="1" aria-label="Increase ${escape(p.name)}, size ${item.size}" ${item.quantity === LIMIT ? "disabled" : ""}>+</button><button class="remove-item" data-remove="${index}" aria-label="Remove ${escape(p.name)}, size ${item.size}">Remove</button></div></div></article>`;
      })
      .join("");
    const total = cart.reduce(
      (sum, row) => sum + product(row.id).price * row.quantity,
      0,
    );
    $("#cart-summary").innerHTML =
      `<div class="cart-total"><span>Total</span><strong>${money(total)}</strong></div><p class="cart-demo-note">Just an imaginary shopping trip. No shipping, payments, or personal details. Maximum 10 pieces per size.</p><button class="button dark" id="demo-checkout">Finish demo shopping</button><p id="checkout-status" class="cart-demo-note" role="status"></p>`;
    $("#demo-checkout").onclick = () => {
      $("#checkout-status").textContent =
        "Your demo is complete! No order was placed and no payment was taken. Your bag is kept so you can keep exploring.";
    };
  }
  $("#cart-toggle").addEventListener("click", openCart);

  // Curated looks reference the same catalog; prices never need to be duplicated.
  function lookCard(look, full = false) {
    const url = `lookbook.html?look=${look.id}#builder`;
    return `<article class="look-card"><a class="look-photo" href="${url}" ${full ? `data-look="${look.id}"` : ""} aria-label="Style ${escape(look.name)}"><img src="${look.photo}" alt="${escape(look.name)} outfit inspiration" width="600" height="800" loading="lazy"><span>${look.items.length} pieces · ${money(look.items.reduce((sum, id) => sum + product(id).price, 0))}</span></a><h3>${escape(look.name)}</h3><p class="look-mood">${escape(look.mood)}</p>${full ? `<p>${escape(look.note)}</p><div class="look-items">${look.items.map((id) => `<button data-product="${id}" aria-label="View ${escape(product(id).name)}"><img src="${product(id).image}" alt="${escape(product(id).name)}" loading="lazy"></button>`).join("")}</div>` : ""}<a class="text-link" href="${url}" ${full ? `data-look="${look.id}"` : ""}>Make this look yours</a></article>`;
  }
  if ($("#featured-looks"))
    $("#featured-looks").innerHTML = looks
      .slice(0, 3)
      .map((look) => lookCard(look))
      .join("");
  if ($("#all-looks"))
    $("#all-looks").innerHTML = looks
      .map((look) => lookCard(look, true))
      .join("");
  const slots = [
    { key: "top", label: "The top", category: "Tops" },
    { key: "bottom", label: "The bottoms", category: "Bottoms" },
    { key: "layer", label: "The layer", category: "Layers", optional: true },
    { key: "shoes", label: "The shoes", category: "Footwear", optional: true },
    {
      key: "headwear",
      label: "Headwear",
      category: "Headwear",
      optional: true,
    },
  ];
  let outfit = {
    top: { id: null, size: "" },
    bottom: { id: null, size: "" },
    layer: { id: null, size: "" },
    shoes: { id: null, size: "" },
    headwear: { id: null, size: "" },
  };
  function outfitMessage(message) {
    $("#outfit-status").textContent = message;
  }
  // Each slot remembers its last size during this visit, including after a swap.
  const demoSizes = { top: "M", bottom: "M", layer: "M", shoes: "38", headwear: "One size" };
  const sizes = { ...demoSizes };
  function renderBuilder() {
    if (!$("#outfit-builder")) return;
    $("#outfit-builder").innerHTML = slots
      .map((slot) => {
        const selected = outfit[slot.key],
          p = product(selected.id);
        if (p) {
          selected.size = p.sizes.includes(sizes[slot.key]) ? sizes[slot.key] : p.sizes[0];
        }
        return `<article class="outfit-slot"><div class="slot-heading"><h3>${slot.label}</h3><span>${slot.optional ? "Optional finishing touch" : "Your essential piece"}</span></div><div class="slot-preview">${p ? `<img src="${p.image}" style="filter:${finish(p, selected.shade)}" alt="${escape(p.name)}"><span class="slot-price">${money(p.price)}</span>` : `<div class="slot-placeholder"><span>✧</span>${slot.optional ? "A little extra lovely" : "Your next favorite goes here"}</div>`}</div><label for="outfit-${slot.key}">Choose ${slot.key === "headwear" ? "a hat" : slot.key === "shoes" ? "shoes" : slot.key === "bottom" ? "bottoms" : `a ${slot.key}`}</label><select id="outfit-${slot.key}" data-outfit-product="${slot.key}"><option value="">${slot.optional ? "No " + slot.key + " for now" : "Choose a piece"}</option>${products
          .filter((x) => x.category === slot.category)
          .map(
            (x) =>
              `<option value="${x.id}" ${p?.id === x.id ? "selected" : ""}>${escape(x.name)} · ${money(x.price)}</option>`,
          )
          .join(
            "",
          )}</select><label for="size-${slot.key}">Size${slot.key === "shoes" ? " (EU)" : ""}</label><select id="size-${slot.key}" data-outfit-size="${slot.key}" ${!p ? "disabled" : ""}>${p ? "" : '<option value="">—</option>'}${(p?.sizes || []).map((size) => `<option ${selected.size === size ? "selected" : ""}>${size}</option>`).join("")}</select>${p ? `<div class="slot-color">${swatches(p, selected.shade || 0)}<small>${escape(p.colors[selected.shade || 0].name)}</small></div>` : ""}<div class="slot-tools">${p ? `<button class="text-button" data-product="${p.id}">Details & size guide</button>${slot.optional ? `<button class="text-button" data-remove-${slot.key}>Remove ${slot.key}</button>` : ""}` : ""}</div></article>`;
      })
      .join("");
    updateBuilder();
  }
  function updateBuilder() {
    window.previewOutfit?.(outfit);
    const selected = Object.values(outfit).filter((row) => row.id);
    const total = selected.reduce((sum, row) => sum + product(row.id).price, 0);
    $("#outfit-total").textContent = money(total);
    const ready =
      outfit.top.id &&
      outfit.bottom.id &&
      selected.every((row) => product(row.id).sizes.includes(row.size));
    $("#add-outfit").disabled = !ready;
    const summary = slots.filter(s => outfit[s.key].id).map(s =>
      (s.key === "shoes" ? "Shoes EU" : s.label.replace("The ", "")) + " " + outfit[s.key].size
    ).join(" · ");
    outfitMessage(
      ready
        ? `Your look is ready. Sizes · ${summary}`
        : !outfit.top.id || !outfit.bottom.id
          ? "Choose a top and bottoms to get started."
          : "Choose a size for each selected piece.",
    );
  }
  function loadLook(id, focus = false) {
    const look = looks.find((x) => x.id === id);
    if (!look) return;
    outfit = {
      top: { id: null, size: "" },
      bottom: { id: null, size: "" },
      layer: { id: null, size: "" },
      shoes: { id: null, size: "" },
      headwear: { id: null, size: "" },
    };
    look.items.forEach((id) => {
      const slot = slots.find((s) => s.category === product(id).category);
      if (slot) outfit[slot.key].id = id;
    });
    renderBuilder();
    if (focus) {
      $(".studio-layout").scrollIntoView();
      $("#outfit-top").focus({ preventScroll: true });
    }
  }
  if ($("#outfit-builder")) {
    renderBuilder();
    const initialLook = new URLSearchParams(location.search).get("look");
    loadLook(initialLook || "city-stroll");
    // Product links can open a specific pair in the studio.
    const params = new URLSearchParams(location.search);
    const pair = product(params.get("shoes"));
    const hat = product(params.get("headwear"));
    const shade = [1, 2, 3].includes(Number(params.get("shade")))
      ? Number(params.get("shade"))
      : 0;
    if (pair?.category === "Footwear") {
      outfit.shoes = { id: pair.id, size: "", shade };
      renderBuilder();
      $("#shoe-view").click();
    }
    if (hat?.category === "Headwear") {
      outfit.headwear = { id: hat.id, size: "One size", shade };
      renderBuilder();
      $("#hat-view").click();
    }
    $("#outfit-builder").addEventListener("change", (event) => {
      const key = event.target.dataset.outfitProduct;
      const sizeKey = event.target.dataset.outfitSize;
      if (key) {
        outfit[key] = {
          id: Number(event.target.value) || null,
          size: "",
        };
        renderBuilder();
        $(`#outfit-${key}`).focus({ preventScroll: true });
      }
      if (sizeKey) {
        sizes[sizeKey] = event.target.value;
        outfit[sizeKey].size = sizes[sizeKey];
        updateBuilder();
      }
    });
    $("#shuffle").onclick = () => {
      for (const slot of slots) {
        const options = products.filter(
          (p) => p.category === slot.category && p.id !== outfit[slot.key].id,
        );
        const chosen = options[Math.floor(Math.random() * options.length)];
        outfit[slot.key] = {
          id: chosen.id,
          size: "",
        };
      }
      renderBuilder();
    };
    $("#reset-outfit").onclick = () => {
      Object.assign(sizes, demoSizes);
      outfit = {
        top: { id: null, size: "" },
        bottom: { id: null, size: "" },
        layer: { id: null, size: "" },
        shoes: { id: null, size: "" },
        headwear: { id: null, size: "" },
      };
      renderBuilder();
      $("#outfit-top").focus({ preventScroll: true });
    };
    $("#add-outfit").onclick = () => {
      if (!outfit.top.id || !outfit.bottom.id) return;
      const items = Object.values(outfit).filter((row) => row.id);
      const error = addItems(items);
      if (error) outfitMessage(error);
      else {
        updateBuilder();
        confirmAddition(items);
      }
    };
  }

  // One delegated click listener also works for cards created after filtering.
  document.addEventListener("click", (event) => {
    const target = event.target.closest("button,a");
    if (!target) return;
    if (target.hasAttribute("data-shade")) {
      changeColor(target);
      return;
    }
    if (target.dataset.product) {
      const slot = target.closest(".outfit-slot");
      if (slot)
        chosenColors.set(
          Number(target.dataset.product),
          outfit[
            slot.querySelector("[data-outfit-product]").dataset.outfitProduct
          ].shade || 0,
        );
      showProduct(target.dataset.product);
    }
    if (target.hasAttribute("data-remove-headwear")) {
      outfit.headwear = { id: null, size: "" };
      renderBuilder();
      $("#outfit-headwear").focus({ preventScroll: true });
    }
    if (target.dataset.favorite) {
      const id = Number(target.dataset.favorite);
      favorites.has(id) ? favorites.delete(id) : favorites.add(id);
      saveState();
      if ($("#favorites-only")?.checked) {
        renderProducts();
        const replacement = $(`[data-favorite="${id}"]`);
        (replacement || $("#favorites-only")).focus({ preventScroll: true });
      }
      notify(
        favorites.has(id)
          ? "Saved to your favorites."
          : "Removed from favorites.",
      );
    }
    if (target.dataset.category) {
      category = target.dataset.category;
      renderProducts();
    }
    if (target.hasAttribute("data-reset-filters")) resetFilters();
    if (target.dataset.clearFilter) {
      const key = target.dataset.clearFilter;
      if (key === "category") category = "All";
      if (key === "search") $("#search").value = "";
      if (key === "new") $("#new-only").checked = false;
      if (key === "favorites") $("#favorites-only").checked = false;
      if (key === "price") $("#max-price").value = "600";
      renderProducts();
      $(".filter").focus({ preventScroll: true });
    }
    if (target.dataset.close) $(`#${target.dataset.close}`).close();
    if (target.hasAttribute("data-view-bag")) openCart();
    if (
      target.hasAttribute("data-quantity") ||
      target.hasAttribute("data-remove")
    ) {
      const index = Number(target.dataset.quantity ?? target.dataset.remove);
      if (target.hasAttribute("data-remove")) cart.splice(index, 1);
      else
        cart[index].quantity = Math.max(
          1,
          Math.min(LIMIT, cart[index].quantity + Number(target.dataset.change)),
        );
      saveState();
      renderCart();
      const next = target.hasAttribute("data-quantity")
        ? $(
            `[data-quantity="${index}"][data-change="${target.dataset.change}"]`,
          )
        : null;
      (next && !next.disabled ? next : $("#cart-dialog .close-button")).focus({
        preventScroll: true,
      });
    }
    if (target.dataset.look) {
      event.preventDefault();
      loadLook(target.dataset.look, true);
    }
    if (target.hasAttribute("data-remove-shoes")) {
      outfit.shoes = { id: null, size: "" };
      renderBuilder();
      $("#outfit-shoes").focus({ preventScroll: true });
    }
    if (target.hasAttribute("data-remove-layer")) {
      outfit.layer = { id: null, size: "" };
      renderBuilder();
      $("#outfit-layer").focus({ preventScroll: true });
    }
  });

  function setMenu(open) {
    $(".menu-toggle").setAttribute("aria-expanded", String(open));
    $(".menu-toggle").setAttribute(
      "aria-label",
      open ? "Close navigation" : "Open navigation",
    );
    $("#main-nav").classList.toggle("open", open);
  }
  $(".menu-toggle").onclick = () =>
    setMenu($(".menu-toggle").getAttribute("aria-expanded") !== "true");
  document.addEventListener("keydown", (event) => {
    if (
      event.key === "Escape" &&
      $(".menu-toggle").getAttribute("aria-expanded") === "true"
    ) {
      setMenu(false);
      $(".menu-toggle").focus();
    }
  });
  document.addEventListener("click", (event) => {
    if (!event.target.closest(".header")) setMenu(false);
  });
  $("#main-nav").addEventListener("click", (event) => {
    if (event.target.closest("a")) setMenu(false);
  });
  if ($("#contact-form")) {
    $("#contact-form").addEventListener("submit", (event) => {
      event.preventDefault();
      if (!$("#message").value.trim()) {
        $("#message").setCustomValidity("Please enter a pretend message.");
        $("#message").reportValidity();
        return;
      }
      if (!event.currentTarget.reportValidity()) return;
      event.currentTarget.reset();
      $("#form-status").textContent =
        "Thanks for trying it! Your demo message was cleared. Nothing was sent or saved.";
    });
    $("#message").addEventListener("input", () =>
      $("#message").setCustomValidity(""),
    );
  }
  // Refresh when returning with browser Back, or when another tab changes the bag.
  function syncSaved() {
    cart = loadCart();
    favorites = loadFavorites();
    updateCounts();
    renderProducts();
    if ($("#cart-dialog").open) renderCart();
  }
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) syncSaved();
  });
  window.addEventListener("storage", (event) => {
    if (!event.key || ["luna-cart", "luna-favorites"].includes(event.key))
      syncSaved();
  });
  updateCounts();
})();
