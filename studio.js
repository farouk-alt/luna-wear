/* Luna's miniature 3D studio. Each shape is a stack of oval rings.
   We turn the points, light the surface, and draw only the nearest
   triangles. No camera, internet connection or 3D library is needed. */
(() => {
  const canvas = document.querySelector("#model");
  if (!canvas || !window.CanvasRenderingContext2D) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const { sin, cos, PI } = Math;
  let { width: w, height: h } = canvas;
  let frame = ctx.createImageData(w, h);
  let depth = new Float32Array(w * h);
  let angle = -0.12,
    tone = 1,
    selection = {},
    pending = false;
  const skinTones = [0xffd4b9, 0xd99673, 0x895037];
  // Colors follow product IDs. The neutral base is visible in empty slots.
  const colors = [
    0, 0xe2c8a7, 0xfffaf2, 0xfafafa, 0x38363b, 0x7591af, 0xdfc6a4, 0, 0,
    0xbf593d, 0x80a6ce, 0x292734, 0x24222a, 0xfffafa, 0xfffdf8, 0xc4a3e2,
    0xe6d4be, 0x754832, 0xb1cbe2, 0xaa9686, 0x35476b, 0, 0, 0xd6bd9e, 0xb87b47,
    0x98bcef, 0xf29eae, 0x9aae94, 0x24232c, 0xf5b5c1, 0xbab9c0, 0x7396bf,
    0xc61d39, 0x8eaccb, 0xeee0c8, 0x65704a, 0x272731, 0xeaa1b4, 0x3a527b,
    0xfafafa, 0xbd99eb, 0x9aaf90, 0x293353, 0xf4a3b4, 0x644338, 0x232e4d,
    0xf1b8bc, 0xffefcf, 0xc19be8,
  ];
  // Read the same local image used by the shop. Each row records the
  // first and last fabric pixel, leaving out the white studio background.
  const fabrics = new Map();
  const variantColor = {},
    tint = {};
  function applyColors(outfit) {
    for (const row of Object.values(outfit)) {
      if (!row.id) continue;
      const p = window.LunaData.products.find((p) => p.id === row.id);
      const index = row.shade || 0;
      variantColor[p.id] = parseInt(p.colors[index].hex, 16);
      tint[p.id] = index ? window.LunaData.tintTable(p, index) : null;
    }
  }
  function loadFabric(id) {
    if (!id || id > 48 || fabrics.has(id) || !window.Image) return;
    fabrics.set(id, null);
    const image = new Image();
    image.onload = () => {
      const sample = document.createElement("canvas");
      sample.width = sample.height = 256;
      const brush = sample.getContext("2d");
      brush.drawImage(image, 0, 0, 256, 256);
      try {
        const pixels = brush.getImageData(0, 0, 256, 256).data;
        const rows = [];
        for (let y = 0; y < 256; y++) {
          let first = 256,
            last = 0;
          for (let x = 0; x < 256; x++) {
            const i = 4 * (256 * y + x);
            if (Math.min(pixels[i], pixels[i + 1], pixels[i + 2]) < 238) {
              first = Math.min(x, first);
              last = x;
            }
          }
          if (last - first > 15) rows.push({ y, first, last });
        }
        if (rows.length > 30) {
          // Sample a typical fabric color for the back. Stretching a strip
          // of the front photo would repeat its pockets and fasteners.
          const samples = [];
          for (let y = 70; y < 180; y += 3) {
            for (let x = 92; x < 164; x += 3) {
              const i = 4 * (256 * y + x);
              const r = pixels[i],
                g = pixels[i + 1],
                b = pixels[i + 2];
              if (Math.min(r, g, b) < 238)
                samples.push({
                  color: (r << 16) | (g << 8) | b,
                  light: r + g + b,
                });
            }
          }
          samples.sort((a, b) => a.light - b.light);
          const back = samples[Math.floor(samples.length / 2)]?.color;
          fabrics.set(id, { pixels, rows, back });
        }
        refresh();
      } catch {
        // Some browsers restrict pixel access when opened from a file.
        // The color and shape model still works without fabric sampling.
      }
    };
    image.src = window.LunaData.products.find((p) => p.id === id).image;
  }
  let surface = null;
  function fabricFor(color) {
    for (const key of ["top", "layer", "bottom"]) {
      const id = selection[key];
      if (!id || colors[id] !== color || !fabrics.get(id)) continue;
      const hem = {
        1: 302,
        9: 253,
        10: 233,
        11: 337,
        12: 238,
        23: 290,
        24: 442,
        33: 321,
        34: 321,
        37: 484,
        38: 371,
        39: 337,
        40: 306,
        45: 290,
        46: 442,
      };
      const start = key === "bottom" ? 225 : 122;
      const end =
        hem[id] || (key === "bottom" ? 542 : key === "layer" ? 253 : 235);
      return { ...fabrics.get(id), id, key, start, end };
    }
    return null;
  }
  // Map a model point to its position across the garment. Prints face forward.
  function fabricPixel(x, y, z, base) {
    const { pixels, rows, id, key, start, end } = surface;
    if (z < 0 && key === "layer" && id !== 1 && !surface.sleeve) {
      const cloth = tint[id] ? base : (surface.back ?? base);
      const folds =
        0.96 + 0.025 * cos(x * 0.22 + y * 0.02) + 0.015 * sin(y * 1.7);
      return darken(cloth, folds);
    }
    let height = (y - start) / (end - start);
    if (height < 0 || height > 1) return base;
    if (surface.sleeve)
      height =
        0.15 + height * (end < 200 ? 0.21 : [24, 46].includes(id) ? 0.43 : 0.8);
    else if (id === 24 || id === 46)
      height = height < 0.29 ? height * 1.18 : 0.3422 + (height - 0.29) * 0.92;
    else if (id === 1) height = 0.08 + height * 0.55;
    else if (key === "layer" && ![23, 24, 45, 46].includes(id)) height *= 0.84;
    const line = rows[Math.floor(height * (rows.length - 1))];
    let fraction;
    if (surface.sleeve) {
      fraction =
        Math.sign(x) *
        (0.86 + 0.09 * Math.sin((Math.abs(x) - 52 - height * 20) * 0.09));
    } else if (key === "bottom") {
      const skirt = [11, 37, 38, 39].includes(id);
      const radius = skirt ? 38 + height * 25 : 44 + height * 12;
      fraction = x / radius;
    } else if (key === "layer") {
      // Use the center of the photograph for fastenings, away from sleeve gaps.
      const width = id === 1 ? 124 : [43, 44].includes(id) ? 54 : 84;
      fraction = x / width;
      if (id === 24 || id === 46)
        fraction = Math.max(-0.43, Math.min(0.43, x / 115));
    } else {
      const width = [17, 28].includes(id) ? 41 : height < 0.48 ? 68 : 51;
      fraction = x / width;
    }
    // Rear surfaces use fabric from the side so front prints never repeat.
    if (z < 0 && !surface.sleeve && id !== 1)
      fraction = 0.58 + 0.035 * cos(x * 0.18);
    const pos = Math.round(
      line.first +
        (line.last - line.first) *
          (0.5 + 0.47 * Math.max(-1, Math.min(1, fraction))),
    );
    let i = (256 * line.y + pos) * 4;
    // Ignore white space between the cuff and the hem.
    if (
      Math.min(pixels[i], pixels[i + 1], pixels[i + 2]) > 243 &&
      (key === "layer" || surface.sleeve)
    ) {
      i = (256 * line.y + (x < 0 ? line.first + 5 : line.last - 5)) * 4;
    }
    const r = pixels[i],
      g = pixels[i + 1],
      b = pixels[i + 2];
    if (Math.min(r, g, b) > 244) return base;
    if (tint[id]) {
      const [red, green, blue] = tint[id],
        l = Math.round(0.3 * r + 0.59 * g + 0.11 * b);
      return (red[l] << 16) | (green[l] << 8) | blue[l];
    }
    return (r << 16) | (g << 8) | b;
  }
  let shoeZoom = false,
    hatZoom = false;
  const hatButton = document.getElementById?.("hat-view");
  if (hatButton)
    hatButton.onclick = () => {
      if (shoeZoom) zoomButton.onclick();
      hatZoom = !hatZoom;
      hatButton.textContent = hatZoom ? "Full look" : "Hat";
      hatButton.setAttribute("aria-pressed", String(hatZoom));
      hatButton.setAttribute(
        "aria-label",
        hatZoom ? "Show full look" : "Zoom in on headwear",
      );
      angle = hatZoom ? -0.46 : -0.12;
      refresh();
    };
  const zoomButton = document.querySelector("#shoe-view");
  zoomButton.onclick = () => {
    if (hatZoom) hatButton.onclick();
    shoeZoom = !shoeZoom;
    zoomButton.textContent = shoeZoom ? "Full look" : "Shoes";
    zoomButton.setAttribute("aria-pressed", String(shoeZoom));
    zoomButton.setAttribute(
      "aria-label",
      shoeZoom ? "Show full look" : "Zoom in on shoes",
    );
    if (shoeZoom) angle = -0.72;
    else angle = -0.12;
    refresh();
  };
  // On tall screens extend the view up the legs instead of leaving a gap.
  function fitCamera() {
    const width = shoeZoom || hatZoom ? 1000 : 480;
    const ratio = canvas.clientWidth
      ? canvas.clientHeight / canvas.clientWidth
      : 1.2;
    const height =
      shoeZoom || hatZoom
        ? Math.min(2100, Math.max(1200, Math.ceil(width * ratio)))
        : 1200;
    if (width === w && height === h) return;
    w = canvas.width = width;
    h = canvas.height = height;
    frame = ctx.createImageData(w, h);
    depth = new Float32Array(w * h);
  }
  if (window.ResizeObserver) new ResizeObserver(refresh).observe(canvas);

  // A depth buffer lets the front sleeve hide the torso when viewed sideways.
  function triangle(a, b, c, color) {
    const x1 = b[0] - a[0],
      y1 = b[1] - a[1],
      x2 = c[0] - a[0],
      y2 = c[1] - a[1];
    const area = x1 * y2 - x2 * y1;
    if (Math.abs(area) < 0.001) return;
    const left = Math.max(0, Math.ceil(Math.min(a[0], b[0], c[0])));
    const right = Math.min(w - 1, Math.max(a[0], b[0], c[0]));
    const bottom = Math.min(h - 1, Math.max(a[1], b[1], c[1]));
    for (
      let y = Math.max(0, Math.ceil(Math.min(a[1], b[1], c[1])));
      y <= bottom;
      y++
    ) {
      for (let x = left; x <= right; x++) {
        const u = ((x - a[0]) * y2 - (y - a[1]) * x2) / area;
        const v = ((y - a[1]) * x1 - (x - a[0]) * y1) / area;
        if (u < -0.0001 || v < -0.0001 || u + v > 1.0001) continue;
        const z = a[2] + u * (b[2] - a[2]) + v * (c[2] - a[2]);
        const index = y * w + x;
        if (depth[index] >= z) continue;
        depth[index] = z;
        const light = a[3] + u * (b[3] - a[3]) + v * (c[3] - a[3]);
        const paint = surface
          ? fabricPixel(
              a[4] + u * (b[4] - a[4]) + v * (c[4] - a[4]),
              a[5] + u * (b[5] - a[5]) + v * (c[5] - a[5]),
              a[6] + u * (b[6] - a[6]) + v * (c[6] - a[6]),
              color,
            )
          : color;
        const i = index * 4;
        const shine =
          a[7] === undefined ? 0 : a[7] + u * (b[7] - a[7]) + v * (c[7] - a[7]);
        frame.data[i] = (paint >> 16) * light + shine;
        frame.data[i + 1] = ((paint >> 8) & 255) * light + shine;
        frame.data[i + 2] = (paint & 255) * light + shine;
        frame.data[i + 3] = 255;
      }
    }
  }
  // Ring format: height from top, half-width, depth radius, center X and Z.
  function shape(color, rows, gap = 0, pleats = 0, sleeve = false) {
    if (hatZoom && rows.every((row) => row[0] > 420)) return;
    if (shoeZoom && rows.every((row) => row[0] < 245)) return;
    surface = fabricFor(color);
    for (const key of ["top", "bottom", "layer"]) {
      const id = selection[key];
      if (id && colors[id] === color && tint[id]) {
        color = variantColor[id];
        break;
      }
    }
    if (surface && sleeve) {
      surface.sleeve = true;
      surface.start = rows[0][0];
      surface.end = rows[rows.length - 1][0];
    }
    const steps = pleats ? 128 : 48;
    let previous;
    rows.forEach(([y, rx, rz, cx = 0, cz = 0, drop = 0], j) => {
      const opening = Array.isArray(gap) ? gap[j] || 0 : gap;
      const ring = [];
      const up = rows[j - 1] || rows[j],
        down = rows[j + 1] || rows[j];
      const slope = Math.atan2(down[1] - up[1], down[0] - up[0]);
      for (let i = 0; i <= steps; i++) {
        const t = opening + ((2 * PI - 2 * opening) * i) / steps;
        const fold =
          pleats * cos((selection.headwear === 62 && y < 70 ? 40 : 16) * t);
        const x = cx + (rx + fold) * sin(t),
          z = cz + (rz + fold) * cos(t);
        const nx = sin(t + angle),
          nz = cos(t + angle);
        const light =
          0.76 +
          0.32 * ((-0.55 * nx + 0.8 * nz) * cos(slope) + 0.63 * sin(slope)) +
          0.08 * fold;
        const p = project(x, y + drop * (1 - Math.abs(sin(t))), z, light);
        ring.push(p);
        if (i && previous) {
          triangle(previous[i - 1], previous[i], p, color);
          triangle(previous[i - 1], ring[i - 1], p, color);
        }
      }
      previous = ring;
    });
  }
  function oval(color, x, y, z, rx, ry, rz) {
    const rows = [];
    for (let i = 0; i <= 12; i++) {
      const a = (i * PI) / 12;
      rows.push([y - ry * cos(a), rx * sin(a), rz * sin(a), x, z]);
    }
    shape(color, rows);
  }
  // The shoe camera looks down slightly to show the instep and toe box.
  function project(x, y, z, light) {
    // Offset the stance from the knees down so both feet remain legible in profile.
    z += Math.sign(x) * Math.min(1, Math.max(0, (y - 395) / 125)) * 7;
    const across = x * cos(angle) + z * sin(angle);
    const forward = z * cos(angle) - x * sin(angle);
    if (hatZoom)
      return [
        w / 2 + across * 5.55,
        (y + 32 + forward * 0.09) * 5.55,
        forward,
        light,
        x,
        y,
        z,
      ];
    const scale = shoeZoom ? 6.3 : h / 600;
    return [
      w / 2 + across * scale,
      shoeZoom
        ? (y - 423 + forward * 0.42) * scale + (h - 1200) * 0.86
        : y * scale,
      forward,
      light,
      x,
      y,
      z,
    ];
  }

  // A shoe is built in local coordinates. Positive X always means the
  // outside of this foot. Mirror it for the other foot and turn it out a little.
  function footwear(center, side, skin, id) {
    surface = null;
    const leather = variantColor[id] || 0xfff9ed;
    const open = [49, 50, 59, 60].includes(id);
    const trainer = !id || id === 51 || id === 52;
    const boot = id === 53 || id === 54;
    const high = id === 54;
    const foam = id === 59,
      wedge = id === 58;
    const gold = 0xf2c57d;
    const floor = 580;
    const bed = open
      ? id === 49 || id === 60
        ? 575
        : 571
      : wedge
        ? 565
        : trainer
          ? 572
          : 576;
    const tilt = id === 57 ? 0.04 : 0.105;
    const world = (x, y, z) => [
      center + side * (x * cos(tilt) + z * sin(tilt)),
      y,
      z * cos(tilt) - x * sin(tilt),
    ];
    // Connect adjacent profiles. Lighting follows the surface normals so
    // curved leather, toes and the rolled edges of soles shade smoothly.
    function mesh(color, rows, steps, sample) {
      const grid = [];
      for (let j = 0; j <= rows; j++) {
        const row = [];
        for (let i = 0; i <= steps; i++)
          row.push(world(...sample(j, i / steps)));
        grid.push(row);
      }
      let last;
      for (let j = 0; j <= rows; j++) {
        const row = [];
        for (let i = 0; i <= steps; i++) {
          const p = grid[j][i];
          const a = grid[j][Math.max(0, i - 1)],
            b = grid[j][Math.min(steps, i + 1)];
          const c = grid[Math.max(0, j - 1)][i],
            d = grid[Math.min(rows, j + 1)][i];
          const ax = b[0] - a[0],
            ay = b[1] - a[1],
            az = b[2] - a[2];
          const bx = d[0] - c[0],
            by = d[1] - c[1],
            bz = d[2] - c[2];
          const nx = ay * bz - az * by,
            ny = az * bx - ax * bz,
            nz = ax * by - ay * bx;
          const length = Math.hypot(nx, ny, nz) || 1;
          const facing =
            nz * cos(angle) - nx * sin(angle) - (shoeZoom ? 0.42 : 0) * ny;
          const diffuse =
            ((-0.42 * (nx * cos(angle) + nz * sin(angle)) -
              0.75 * ny +
              0.5 * (nz * cos(angle) - nx * sin(angle))) *
              Math.sign(facing)) /
            length;
          const light = 0.77 + 0.34 * diffuse;
          const vertex = project(...p, light);
          if ((id === 57 || id === 55) && color === leather) {
            const shine =
              ((-0.33 * (nx * cos(angle) + nz * sin(angle)) -
                0.51 * ny +
                0.794 * (nz * cos(angle) - nx * sin(angle))) *
                Math.sign(facing)) /
              length;
            vertex[7] = Math.pow(Math.max(0, shine), 28) * 117;
          }
          row.push(vertex);
          if (i && last) {
            triangle(last[i - 1], last[i], row[i], color);
            triangle(last[i - 1], row[i - 1], row[i], color);
          }
        }
        last = row;
      }
    }
    // Each section runs from heel to toe: depth, half width, top, bottom,
    // lateral offset. Rounded rectangles give a flat base and a soft edge.
    function loft(color, sections, power = 0.8) {
      const curve = (n) => Math.sign(n) * Math.pow(Math.abs(n), power);
      mesh(color, sections.length - 1, 32, (j, u) => {
        const [z, r, top, bottom, offset = 0] = sections[j];
        return [
          offset + r * curve(sin(2 * PI * u)),
          (top + bottom) / 2 - (curve(cos(2 * PI * u)) * (bottom - top)) / 2,
          z,
        ];
      });
    }
    function detail(color, x, y, z, rx, ry, rz) {
      oval(color, ...world(x, y, z), rx, ry, rz);
    }
    function cuff(color, y, r, d, height) {
      shape(color, [
        [y, r - 0.5, d - 0.5, center],
        [y + 0.6, r, d, center],
        [y + height, r, d, center],
        [y + height + 0.4, r - 0.4, d - 0.4, center],
      ]);
    }
    // The pump uses one shared curved profile for the red upper, lining
    // and outsole. Heights are measured down from the top of the canvas.
    if (id === 57) {
      // depth, half-width, sole height, opening, instep, sideways shift
      const profile = [
        [-14, 0, 547, 535, 535, 0],
        [-13, 4.2, 548, 532, 532, 0],
        [-10, 8.3, 549, 531, 531, 0],
        [-6, 10, 550, 532, 531, 0],
        [0, 10.7, 551, 538, 529, 0],
        [5, 10.6, 553, 544, 531, 0],
        [10, 10.5, 558, 551, 537, 0],
        [15, 11, 565, 558, 546, 0],
        [20, 12, 571, 563, 553, 0],
        [25, 13.4, 576, 565, 559, 0],
        [30, 13.8, 578, 565, 564, -0.3],
        [34, 12.4, 578, 565, 566, -0.8],
        [39, 9.3, 577.5, 567, 569, -1.4],
        [44, 5.6, 577, 569, 572, -2.2],
        [49, 2.2, 576, 572, 574, -2.9],
        [51, 0.1, 575, 574, 575, -3.2],
      ];
      // Smoothly interpolate between neighboring cross sections.
      function section(j, field) {
        const i = Math.min(profile.length - 2, Math.floor(j / 4)),
          t = j / 4 - i;
        const read = (k) =>
          profile[Math.max(0, Math.min(k, profile.length - 1))][field];
        const a = read(i),
          b = read(i + 1),
          m = (b - read(i - 1)) / 2,
          n = (read(i + 2) - a) / 2;
        return (
          a +
          t * (m + t * (3 * (b - a) - 2 * m - n + t * (2 * (a - b) + m + n)))
        );
      }
      const count = (profile.length - 1) * 4;
      const sections = Array.from({ length: count + 1 }, (_, j) =>
        profile[0].map((_, k) => section(j, k)),
      );
      loft(
        0x391f27,
        sections.map(([z, r, y, , , x]) => [z, r * 0.98, y - 0.4, y + 1.9, x]),
        0.4,
      );
      loft(
        leather,
        sections.map(([z, r, y, upper, , x]) => [z, r, upper, y + 0.35, x]),
        0.64,
      );
      // The ankle narrows into the opening. The instep stops inside the toe box.
      loft(
        skin,
        sections
          .slice(7, 43)
          .map(([z, r, y, edge, top, x]) => [
            z,
            r *
              0.84 *
              (z > 20
                ? Math.max(
                    0.1,
                    Math.sqrt(Math.max(0, 1 - ((z - 20) / 10) ** 2)),
                  )
                : 1),
            Math.min(y - 2, top),
            y - 1.6,
            x,
          ]),
        0.88,
      );
      shape(skin, [
        [510, 9, 11, center],
        [520, 8.2, 9.5, center],
        [530, 8.3, 9, center],
        [538, 8.7, 9.3, center, 1],
        [545, 8.8, 9, center, 2],
      ]);
      // Flared heel seat tapering to a narrow rubber tip.
      shape(leather, [
        [546, 7.5, 7.5, center, -5],
        [551, 8, 7.4, center, -5.2],
        [553, 5.6, 5.2, center, -6.3],
        [556, 3.4, 3.2, center, -7.5],
        [561, 2.2, 2.2, center, -8.1],
        [572, 1.45, 1.5, center, -8.5],
        [578.5, 1.45, 1.5, center, -8.5],
      ]);
      shape(0x34212a, [
        [578, 1.55, 1.6, center, -8.5],
        [580, 1.6, 1.65, center, -8.5],
      ]);
      return;
    }

    const outline = [
      [-15, 0, 0],
      [-14.7, 2.8, 0],
      [-14, 5, 0],
      [-11, 9, 0],
      [-6, 11, 0],
      [1, 11, 0],
      [9, 10.6, 1],
      [16, 12.8, 1],
      [23, 15.1, 0.6],
      [29, 15.8, 0],
      [35, 15, -0.6],
      [40, 13, -2],
      [43, 10, -3.3],
      [45, 6, -4.2],
      [45.8, 3, -4.6],
      [46, 0, -4.7],
    ];
    if (high)
      outline.splice(
        9,
        7,
        [35, 13, -1],
        [40, 9, -2],
        [44, 5, -3],
        [46, 2, -4],
        [47, 0, -4],
      );
    const lift = (z) =>
      high
        ? Math.max(0, Math.min(21, (26 - z) * 0.82))
        : wedge
          ? Math.max(0, (25 - z) * 0.29)
          : 0;
    function sole(color, top, bottom, inset = 0) {
      loft(
        color,
        outline.map(([z, r, x]) => {
          const tip = Math.max(0, z - 35) * 0.14;
          return [
            z,
            Math.max(0.05, r - inset),
            top - lift(z) - tip,
            bottom - (wedge ? 0 : lift(z)) - tip,
            x,
          ];
        }),
        0.38,
      );
    }
    const rubber = trainer
      ? id === 52
        ? 0xb7804a
        : 0xdcd8df
      : foam
        ? darken(leather, 0.76)
        : id === 49 || id === 60
          ? 0x844122
          : 0x2e2224;
    sole(rubber, high ? bed + 1 : floor - 1.4, floor, 0.3);
    sole(
      wedge
        ? 0xd9ad78
        : trainer
          ? 0xfffaf2
          : foam
            ? leather
            : id === 50
              ? 0xaf8254
              : open
                ? 0xb66c36
                : rubber,
      bed,
      high ? bed + 1.6 : floor - 0.9,
    );
    sole(
      open ? (foam ? leather : 0xe0aa71) : leather,
      bed - 0.7,
      bed + 0.3,
      0.55,
    );
    if (high) {
      const r = 8;
      shape(leather, [
        [553, 10, 10, center, -4],
        [558, r + 1, r + 1, center, -6],
        [578, r, r, center, -7],
      ]);
      shape(rubber, [
        [578, r, r, center, -7],
        [580, r, r, center, -7],
      ]);
    }
    if (boot) {
      const y = id === 54 ? 399 : 492;
      shape(leather, [
        [y, 20, 23, center],
        [y + 8, 20, 23, center],
        [y + 28, 19, 22, center],
        [526, 14, 16, center],
        [539, 14, 15, center],
        [high ? 553 : 568, 13, 15, center],
      ]);
      cuff(
        id === 54 ? darken(leather, 0.85) : darken(leather, 0.64),
        y,
        20.5,
        23.5,
        2,
      );
      if (id === 53) {
        // Elastic side gussets and a pull tab on the Chelsea boots.
        for (const s of [-1, 1])
          detail(darken(leather, 0.59), s * 15, 514, -2, 4, 19, 10);
        detail(darken(leather, 0.74), 0, 491, -21, 4, 8, 2);
      } else {
        for (const y of [519, 526, 532])
          cuff(darken(leather, 0.92), y, 15.2, 17.3, 1.6);
      }
    } else {
      shape(skin, [
        [529, 8.45, 10, center],
        [540, 8.6, 10, center],
        [bed - 20 - lift(0) * 0.62, 8.9, 10.8, center, 0.5],
        [bed - 11 - lift(0), 8.4, 9, center, 1],
      ]);
    }
    const footProfile = [
      [-12, 0.1, bed - 11, bed - 10],
      [-10, 6, bed - 18, bed - 1],
      [-5, 9, bed - 21, bed],
      [1, 9.6, bed - 23, bed],
      [8, 9.4, bed - 21, bed - 1, 1],
      [15, 10.8, bed - 17, bed - 1.5, 1],
      [22, 13, bed - 13, bed, 0.5],
      [27, 13.4, bed - 10, bed],
      [31, 12.9, bed - 8.5, bed - 0.2, -0.4],
      [33, 11.7, bed - 7.2, bed - 0.5, -1.55],
      [35, 9, bed - 6.1, bed - 0.8, -4],
      [36.5, 5, bed - 5.5, bed - 1.2, -7],
      [37, 0.1, bed - 4, bed - 3, -8],
    ];
    // A curved band goes up and over the foot, with its ends set into the sole.
    function band(color, z, width, slant = 0) {
      mesh(color, 6, 28, (j, u) => {
        const a = PI * (u - 0.5),
          across = sin(a);
        const depth = z + slant * across + (j / 6 - 0.5) * width;
        const edge = j === 0 || j === 6 ? 0 : 0.42;
        // Follow the instep down to the sides before joining the footbed.
        let index = 1;
        while (index < footProfile.length - 1 && footProfile[index][0] < depth)
          index++;
        const left = footProfile[index - 1],
          right = footProfile[index];
        const mix = (depth - left[0]) / (right[0] - left[0]);
        const at = (k) => (left[k] || 0) * (1 - mix) + (right[k] || 0) * mix;
        const margin = 0.85 + edge + (slant > 2 ? 0.48 : 0);
        const t = Math.sin(Math.max(-PI / 2, Math.min(PI / 2, a * 1.25)));
        const arc = Math.sign(t) * Math.abs(t) ** 0.8;
        const height = Math.max(0, cos(a * 1.25)) ** 0.8;
        const sidewall = Math.max(0, (Math.abs(u - 0.5) - 0.4) * 10);
        const radius = at(1) + margin;
        const y = (at(2) + at(3)) / 2 - height * ((at(3) - at(2)) / 2 + margin);
        return [at(4) + radius * arc, y + (bed - y) * sidewall, depth];
      });
    }
    if (open) {
      // The arch clears the insole. The forefoot ends behind the toes.
      loft(skin, footProfile);
      // Inner big toe first. Each toe tapers and has its own nail and knuckle.
      const toes = [
        [-9.15, 3.68, 42.6, 6.25],
        [-2.65, 2.72, 41.6, 5.6],
        [2.55, 2.36, 39.8, 5.1],
        [7, 2.02, 37.8, 4.85],
        [10.8, 1.74, 35.6, 4.5],
      ];
      for (const [x, r, end, height] of toes) {
        const start = 27 - Math.max(0, x) * 0.18;
        loft(
          skin,
          [
            [start, 0.6 * r, bed - 6, bed - 1, x * 0.91],
            [start + 3, r, bed - height, bed - 0.45, x * 0.95],
            [end - 4.9, r * 0.96, bed - height + 0.25, bed - 0.55, x],
            [end - 3, r, bed - height, bed - 0.65, x],
            [end - 1.5, r * 0.9, bed - height + 0.3, bed - 1, x],
            [end - 0.55, r * 0.65, bed - height + 1, bed - 1.45, x],
            [end, 0.02, bed - height * 0.57, bed - height * 0.52, x],
          ],
          1,
        );
        detail(
          [0xffdfd5, 0xe7a48e, 0xc18a78][tone],
          x,
          bed - height + 0.42,
          end - 2.8,
          r * 0.62,
          0.53,
          r * 0.65,
        );
      }
      if (id === 49) {
        band(leather, 28, 5.7, 1);
        band(leather, 17, 4, -7);
        band(leather, 17, 4, 7);
        cuff(leather, bed - 29, 10, 11.6, 4);
        for (const s of [-1, 1])
          detail(leather, s * 9.6, bed - 14, -4, 1.55, 14.7, 2.6);
        // Rectangular buckle with a visible leather center.
        for (const sign of [-1, 1]) {
          detail(gold, 10.2, bed - 27 + sign * 2.6, 2, 0.75, 0.6, 4.5);
          detail(gold, 10.2, bed - 27, 2 + sign * 3.8, 0.75, 3.1, 0.68);
        }
        detail(gold, 10.55, bed - 27, 3.6, 0.62, 0.55, 2.3);
      } else if (id === 50) {
        for (const z of [12, 24]) {
          band(leather, z, 9, 1);
          const y = bed - (z === 12 ? 17 : 11);
          for (const s of [-1, 1]) {
            detail(gold, 10, y + s * 3.2, z, 1, 0.85, 5.4);
            detail(gold, 10, y, z + s * 4.7, 0.85, 3.8, 0.78);
          }
          detail(gold, 10.4, y, z, 1, 3.4, 0.54);
        }
      } else if (foam) {
        band(leather, 21, 17);
        band(darken(leather, 0.88), 29, 1.4);
      } else {
        for (const s of [-1, 1]) {
          mesh(leather, 20, 12, (j, u) => {
            const t = j / 20,
              a = u * 2 * PI;
            return [
              s * (12.6 - 2 * t) - 5.6 * t - s * 10.6 * t ** 2 + 1.6 * cos(a),
              bed - 1 - 9 * t - 15 * sin(PI * t) ** 0.53 + 1.3 * sin(a),
              11 + 23 * t,
            ];
          });
        }
        detail(leather, -5.6, bed - 6, 34, 1.3, 6, 1.4);
      }
      return;
    }
    // Closed uppers follow the raised heel and narrow toward the toe.
    const point = id === 54;
    const upper = [
      [-14, 0, 9],
      [-13, 5, trainer ? 23 : 14],
      [-12, 7, trainer ? 28 : 19],
      [-7, 11, trainer || boot ? 31 : 21],
      [0, 11, trainer || boot ? 32 : 18],
      [9, 11.5, trainer || boot ? 27 : 14],
      [17, 13, trainer ? 21 : 13],
      [25, 14.6, trainer ? 16 : 12],
      [33, 14, trainer ? 13 : 10, -0.7],
      [38, point ? 9 : 12.6, 10, -2],
      [41, point ? 6 : 10.7, 9, -3],
      [43, point ? 4 : 8, 7, -3.5],
      [44.5, point ? 2 : 5, 5, -4],
      [45.2, point ? 1 : 3, 3, -4],
      [point ? 46 : 45.6, 0, 1, -4],
    ];
    if (!trainer && !boot && id !== 55) {
      loft(skin, [
        [0, 9, bed - 21 - lift(0), bed - lift(0)],
        [9, 9.6, bed - 19 - lift(9), bed - lift(9)],
        [18, 11, bed - 14 - lift(18), bed - lift(18)],
        [26, 12, bed - 8, bed],
      ]);
    }
    // Use the very same surface for the panels, stripes and laces.
    function upperPoint(z, t, extra = 0) {
      let j = 1;
      while (j < upper.length - 1 && z > upper[j][0]) j++;
      const prev = upper[j - 1],
        next = upper[j];
      const mix = (z - prev[0]) / (next[0] - prev[0]);
      const value = (k) => (prev[k] || 0) * (1 - mix) + (next[k] || 0) * mix;
      const rise = value(2);
      const curve = (n) => Math.sign(n) * Math.abs(n) ** 0.78;
      return [
        value(3) + (value(1) + extra) * curve(sin(t)),
        bed - lift(z) - rise / 2 - (rise / 2 + extra) * curve(cos(t)),
        z,
      ];
    }
    mesh(leather, upper.length - 1, 36, (j, u) =>
      upperPoint(upper[j][0], u * PI * 2),
    );
    if (trainer) {
      const trim = id === 52 ? 0xffe9cc : tint[id] ? 0xf1ebed : 0xbea6dc;
      // Layered toe panel, tongue and crossed laces.
      const panel = darken(leather, id === 52 ? 0.89 : 0.96);
      mesh(panel, 12, 28, (j, u) =>
        upperPoint(34 + (10 * j) / 12, (u - 0.5) * 4, 0.58),
      );
      mesh(darken(leather, 0.85), 16, 20, (j, u) =>
        upperPoint(6 + j * 1.6, (u - 0.5) * 1.28, 0.6),
      );
      for (let j = 0; j < 4; j++)
        for (const sign of [-1, 1]) {
          mesh(0xfffaf2, 3, 18, (k, u) =>
            upperPoint(
              7 + j * 4.9 + k * 0.56 + 4 * u,
              sign * (u - 0.5) * 1.42,
              1.55 + sign * 0.23,
            ),
          );
        }
      for (const s of [-1, 1])
        for (const z of [-3, 3]) {
          mesh(trim, 5, 16, (j, u) =>
            upperPoint(z + u * 10 + j * 0.61, s * (0.8 + u * 1.53), 0.7),
          );
        }
      mesh(trim, 5, 32, (j, u) =>
        upperPoint(-13 + j * 1.05, (u - 0.5) * 3, 0.8),
      );
    }
    if (id === 55) {
      // Penny strap, cut-out and raised apron seam.
      mesh(darken(leather, 0.82), 8, 30, (j, u) =>
        upperPoint(15 + j, (u - 0.5) * 3.7, 1.45),
      );
      mesh(darken(leather, 0.44), 3, 16, (j, u) =>
        upperPoint(18 + j * 0.6, (u - 0.5) * 0.88, 1.9),
      );
      for (const sign of [-1, 1])
        mesh(darken(leather, 0.69), 4, 30, (j, u) =>
          upperPoint(
            17 + 24 * u,
            sign * (0.91 + 0.025 * j) * (1 - u ** 6),
            0.84,
          ),
        );
    }
    if (id === 56) {
      // Satin bow with two hollow loops and gold-tipped tails.
      for (const sign of [-1, 1]) {
        mesh(darken(leather, 0.83), 24, 10, (j, u) => {
          const a = (j * PI) / 12;
          return [
            sign * (4 + 4 * cos(a)) + 0.66 * sin(2 * PI * u),
            bed - 12.2 - 1.2 * cos(a) + 0.68 * cos(2 * PI * u),
            29 + 3 * sin(a),
          ];
        });
        mesh(leather, 12, 10, (j, u) => [
          sign * j * 0.53 + 0.55 * cos(2 * PI * u),
          bed - 12 + j * 0.23 + 0.58 * sin(2 * PI * u),
          29 + j * 0.65,
        ]);
        detail(gold, sign * 6.3, bed - 9.4, 37, 0.85, 0.85, 1.4);
      }
      detail(darken(leather, 0.8), 0, bed - 12.4, 29, 1.7, 1.7, 2);
    }
    if (wedge) {
      for (let j = 1; j <= 5; j++)
        sole(
          j % 2 ? 0xc49361 : 0xe6bc84,
          bed + 2.45 * j,
          bed + 2.45 * j + 0.76,
          -0.28,
        );
      cuff(leather, 535, 11, 13, 4);
      detail(gold, 11, 537, 2, 1.6, 3, 4);
      for (const s of [-1, 1]) detail(leather, s * 9.5, 547, -5, 2, 12, 4);
    }
  }

  // Project a soft contact shadow onto the floor under each rotating sole.
  function groundShadow(side) {
    const scale = shoeZoom ? 6.3 : h / 600;
    const [cx, cy] = project(side * 32.5, 580, 14, 1);
    const turn = angle + side * 0.105;
    const radius = shoeZoom ? 40 : 20 + 17 * Math.abs(sin(turn));
    const height = shoeZoom ? 18 : 4;
    for (
      let y = Math.max(0, Math.floor(cy - height * scale));
      y < Math.min(h, cy + height * scale);
      y++
    ) {
      for (
        let x = Math.max(0, Math.floor(cx - radius * scale));
        x < Math.min(w, cx + radius * scale);
        x++
      ) {
        const dx = (x - cx) / scale;
        const dz = (y - cy) / scale / 0.42;
        const distance = shoeZoom
          ? ((dx * cos(turn) - dz * sin(turn)) / 21) ** 2 +
            ((dx * sin(turn) + dz * cos(turn)) / 40) ** 2
          : (dx / radius) ** 2 + ((y - cy) / scale / height) ** 2;
        if (distance >= 1) continue;
        const i = (y * w + x) * 4;
        frame.data[i] = 61;
        frame.data[i + 1] = 31;
        frame.data[i + 2] = 60;
        frame.data[i + 3] = Math.max(
          frame.data[i + 3],
          94 * (1 - distance) ** 2,
        );
      }
    }
  }
  // Each style has a different crown, brim and trim. Remove the bun when
  // wearing a hat so the hair stays inside the crown during rotation.
  function drawHat(id) {
    const fabric = variantColor[id];
    if (!fabric) return;
    const seam = darken(fabric, 0.82);
    if (id === 61) {
      shape(fabric, [
        [17, 0, 0],
        [20, 20, 21],
        [26, 31, 32],
        [37, 39, 41],
        [53, 43, 44],
        [60, 43, 45],
      ]);
      // Top button and panel seams.
      for (const direction of [-1, 1]) {
        shape(seam, [
          [17, 0.5, 0.6],
          [20, 0.5, 0.6, direction * 11, 18],
          [26, 0.5, 0.6, direction * 17, 27],
          [37, 0.5, 0.6, direction * 21.5, 34.5],
          [53, 0.5, 0.6, direction * 24, 36.8],
          [60, 0.5, 0.6, direction * 24, 37.6],
        ]);
      }
      oval(fabric, 0, 16, 0, 5, 3, 5);
      oval(seam, 0, 61, 37, 40, 3, 28);
      oval(fabric, 0, 59, 37, 40, 3, 28);
      for (const side of [-1, 1]) oval(seam, side * 23, 34, 30, 2, 2, 2);
    } else if (id === 62) {
      shape(
        fabric,
        [
          [7, 0, 0],
          [10, 19, 20],
          [19, 32, 33],
          [32, 41, 41],
          [47, 44, 45],
          [60, 43, 45],
        ],
        0,
        0.52,
      );
      shape(
        seam,
        [
          [42, 43, 45],
          [46, 46, 47],
          [61, 46, 47],
          [64, 44, 45],
        ],
        0,
        0.58,
      );
    } else if (id === 63) {
      shape(fabric, [
        [21, 0, 0],
        [21, 35, 36],
        [24, 37, 38],
        [50, 43, 45],
        [53, 45, 47],
        [67, 57, 60],
        [69, 56, 59],
      ]);
      for (const y of [53, 59, 64, 67]) {
        const r = 45 + (y - 53) * 0.86;
        shape(seam, [
          [y, r + 1, r + 3],
          [y + 0.7, r + 1.5, r + 3.5],
        ]);
      }
    } else if (id === 64) {
      shape(fabric, [
        [14, 0, 0, 0],
        [19, 28, 29, -4],
        [28, 44, 40, -8],
        [37, 49, 46, -8],
        [49, 45, 45, -5],
        [58, 42, 44],
      ]);
      shape(seam, [
        [55, 44, 45],
        [60, 42, 44],
      ]);
      oval(fabric, -1, 13, 0, 3, 6, 3);
    } else {
      const sun = id === 65;
      shape(
        fabric,
        sun
          ? [
              [9, 0, 0],
              [14, 22, 24],
              [23, 34, 36],
              [39, 41, 42],
              [53, 44, 45],
              [56, 60, 62],
              [64, 78, 80],
              [66, 78, 80],
            ]
          : [
              [22, 0, 0],
              [14, 26, 28],
              [16, 33, 35],
              [29, 38, 39],
              [52, 43, 45],
              [55, 62, 67],
              [58, 65, 68],
              [59, 64, 67],
            ],
      );
      if (sun) {
        for (let y = 57; y < 65; y += 1.7) {
          const r = 60 + (y - 56) * 2.25;
          shape(seam, [
            [y - 0.24, r, r + 2],
            [y + 0.12, r + 1.1, r + 3.1],
          ]);
        }
      }
      const trim = sun ? 0x29252c : 0x432726;
      shape(trim, [
        [41, 42, 44],
        [53, 45, 47],
      ]);
      if (sun) {
        for (const x of [-1, 1]) oval(trim, 32 + x * 8, 47, 34, 10, 7, 6);
        oval(trim, 32, 47, 39, 5, 6, 4);
      }
    }
  }
  function darken(hex, k) {
    return (
      (Math.round((hex >> 16) * k) << 16) |
      (Math.round(((hex >> 8) & 255) * k) << 8) |
      Math.round((hex & 255) * k)
    );
  }

  // Only tailored lapels reveal a little of the shirt. All other fronts
  // are continuous, just like the buttoned and zipped catalog photos.
  function outerwear(id, coat, shirt) {
    const fabric = variantColor[id] || coat;
    const trim = darken(fabric, 0.79);
    if (id === 1) {
      // The last rings drop toward the front and back points of the poncho.
      shape(
        coat,
        [
          [114, 16, 16],
          [121, 22, 21],
          [135, 53, 31],
          [149, 66, 36],
          [184, 79, 42],
          [215, 90, 46],
          [233, 96, 48, 0, 0, 69],
        ],
        0,
        1.25,
      );
      shape(
        trim,
        [
          [114, 17, 17],
          [119, 19, 19],
          [123, 25, 22],
        ],
        0,
        0.45,
      );
      for (let i = 0; i < 112; i++) {
        const a = (i * PI) / 56;
        const x = 96 * sin(a),
          z = 48 * cos(a);
        const y = 232 + 69 * (1 - Math.abs(sin(a)));
        shape(i % 2 ? trim : fabric, [
          [y - 2, 1.45, 1.45, x, z],
          [y + 14 + (i % 3), 0.8, 0.8, x * 1.012, z * 1.012],
        ]);
      }
      return;
    }
    const blazer = id === 23 || id === 45;
    const trench = id === 24 || id === 46;
    const vest = id === 43 || id === 44;
    const cardigan = id === 31 || id === 32;
    const end = trench
      ? 442
      : blazer
        ? 290
        : id === 12
          ? 238
          : id === 10
            ? 233
            : 253;
    const rows = [
      [120, 18, 18],
      [134, vest ? 46 : 54, 29],
      [158, vest ? 49 : 53, 37],
      [183, 49, 37],
      [207, 45, 35],
    ];
    if (trench || blazer) {
      rows.push([246, 55, 41], [290, 60, 44]);
      if (trench) rows.push([360, 72, 51], [end, 79, 55]);
      // Keep the inset inside the neckline, even for a bulky hoodie.
      shape(shirt, [
        [121, 16, 16],
        [134, 34, 26],
        [158, 38, 33],
        [207, 34, 31],
      ]);
    } else if (id === 9) {
      rows.push([234, 55, 40], [243, 49, 36], [end, 49, 36]);
    } else rows.push([end, end < 240 ? 47 : 53, 38]);
    if (id === 44) {
      rows.splice(2, 3);
      for (let y = 144; y < 245; y += 26)
        rows.push([y, 49, 36], [y + 10, 53, 41], [y + 17, 53, 41]);
      rows.sort((a, b) => a[0] - b[0]);
    }
    shape(coat, rows, blazer || trench ? [0.82, 0.47, 0.33, 0.16] : 0);
    if (blazer || trench || id === 12) {
      for (const side of [-1, 1])
        shape(coat, [
          [122, 5, 5, side * 16, 14],
          [139, 13, 6, side * 27, 28],
          [150, 8, 5, side * 24, 31],
          [154, 12, 5, side * 26, 30],
          [181, 7, 4, side * 13, 36],
          [207, 1, 1, side * 2, 36],
        ]);
    }
    if (vest || id === 9)
      shape(trim, [
        [vest ? 110 : 116, 17, 17],
        [122, 22, 21],
        [126, 29, 23],
      ]);
    if (id === 9 || vest || cardigan || id === 10) {
      // Center the closure on the actual contour, including puffer channels.
      const seam = rows.map(([y, , depth]) => [
        y,
        cardigan ? 2 : 1.1,
        1,
        0,
        depth,
      ]);
      if (!fabrics.get(id) || vest || id === 9) shape(trim, seam);
      if (id === 9 || vest) {
        shape(
          0xd9ba92,
          seam.map(([y, , , , z]) => [y, 0.65, 0.7, 0, z + 1]),
        );
        oval(0xc79e6d, 0, 132, 29, 1.6, 4, 1.5);
      }
    }
    if ((id === 24 || id === 46) && !fabrics.get(id)) {
      shape(trim, [
        [210, 47, 37],
        [225, 51, 39],
      ]);
      if (id === 24) {
        oval(trim, 8, 217, 39, 9, 7, 6);
        for (const side of [-1, 1])
          shape(trim, [
            [218, 5, 3, 8, 41],
            [281 + side * 9, 6, 3, 10 + side * 11, 46],
          ]);
      }
    }
  }

  function draw() {
    pending = false;
    fitCamera();
    depth.fill(-Infinity);
    frame.data.fill(0);
    if (!hatZoom) {
      groundShadow(-1);
      groundShadow(1);
    }
    const { top, bottom, layer, headwear } = selection;
    const skin = skinTones[tone],
      hair = 0x392332,
      gold = 0xffce75,
      shoe = 0xfff8ed;
    const shirt = colors[top] || 0xf6edff,
      pants = colors[bottom] || 0x565067,
      coat = colors[layer];
    const skirt = [11, 37, 38, 39].includes(bottom),
      shorts = [33, 34, 40].includes(bottom);
    const sleeveless = [17, 28].includes(top),
      vest = [43, 44].includes(layer);
    const long = [15, 16, 25, 26, 27, 29, 30, 41, 42, 48].includes(top);
    const hoodie = [29, 30, 48].includes(top);
    // Head, swept hair, high bun and gold earrings.
    oval(hair, 0, 74, -11, 40, headwear ? 37 : 48, headwear ? 33 : 36);
    if (headwear) drawHat(headwear);
    else {
      oval(hair, 0, 34, -24, 28, 25, 27);
      oval(gold, 0, 46, -22, 25, 4, 26);
    }
    shape(skin, [
      [36, 0, 0],
      [42, 24, 23],
      [59, 34, 31],
      [79, 34, 33],
      [95, 29, 29],
      [109, 16, 21, 0, 5],
      [114, 6, 10, 0, 10],
      [115, 0, 0, 0, 11],
    ]);
    shape(skin, [
      [93, 14, 14],
      [119, 12, 13],
      [137, 27, 19],
    ]);
    if (!headwear) {
      oval(hair, -15, 49, 11, 25, 18, 23);
      oval(hair, 16, 50, 10, 23, 19, 22);
    }
    oval(hair, -32, 65, 5, 8, headwear ? 12 : 22, 19);
    oval(hair, 32, 65, 5, 8, headwear ? 12 : 22, 19);
    for (const side of [-1, 1]) {
      oval(skin, side * 33, 85, 1, 5, 9, 6);
      oval(gold, side * 36, 94, 4, 3.4, 5, 3.4);
      oval(hair, side * 14, 72, 30, 7, 1.6, 1.8);
      oval(0x382332, side * 14, 81, 29, 3.6, 5.6, 3.6);
      oval(0xffffff, side * 14 - 1, 79, 32.4, 1.1, 1.2, 1);
      oval(0x482432, side * 16, 78, 29.5, 5, 1.1, 1.4);
    }
    oval(skin, 0, 89, 31, 3, 4, 3.5);
    oval(0xaf4358, 0, 99, 28.2, 6, 2.3, 2.1);
    // Legs, footwear, hands and sleeves.
    for (const side of [-1, 1]) {
      const x = side * 21,
        foot = side * 31;
      if (skirt || shorts)
        shape(skin, [
          [skirt ? 284 : 242, 17, 18, x],
          [294, 22, 21, x],
          [393, 13, 13, x],
          [438, 15, 16, x + side * 3, -3],
          [525, 8, 10, foot],
          [535, 8.55, 10, foot],
        ]);
      if (!skirt) {
        const wide = [5, 6, 19, 35, 36].includes(bottom);
        const hem =
          selection.shoes === 54 ? 11 : wide ? 28 : bottom === 20 ? 32 : 17;
        const rows = [
          [241, 17, 15, x],
          [261, 22, 25, x],
          [281, 24, 29, x],
        ];
        if (shorts) rows.push([bottom === 40 ? 306 : 321, 26, 26, x]);
        else
          rows.push(
            [342, wide ? 24 : 20, wide ? 25 : 21, x],
            [393, wide ? 23 : 16, wide ? 24 : 17, x + side * 3],
            [505, hem - 3, hem - 1, foot],
            [542, hem, hem, foot],
          );
        if (selection.shoes === 57 && !shorts) {
          rows.splice(
            -2,
            2,
            [490, wide ? 24 : 15, wide ? 23 : 16, foot],
            [521, wide ? 25 : 16, wide ? 24 : 17, foot],
          );
        }
        if (selection.shoes === 54 && !shorts)
          rows.splice(-2, 2, [404, 17, 17, foot]);
        shape(pants, rows);
        if ([35, 36].includes(bottom))
          shape(pants, [
            [310, 5, 14, side * 44],
            [315, 7, 16, side * 44],
            [344, 6, 15, side * 44],
            [346, 3, 10, side * 44],
          ]);
        if (bottom === 5 && !fabrics.get(bottom))
          shape(side === 1 ? 0x516d95 : 0x93aec7, [
            [336, 24, 26, x],
            [378, 23, 24, x],
          ]);
      }
      if (!hatZoom) footwear(foot, side, skin, selection.shoes);
      const arm = side * 54,
        wrist = side * 71;
      // The poncho covers the upper arm. Only draw the exposed forearm.
      if (layer === 1)
        shape(skin, [
          [213, 10, 11, side * 64],
          [288, 7, 8, wrist],
        ]);
      else
        shape(skin, [
          [127, 3, 5, side * 25],
          [135, 13, 14, side * 43],
          [142, 14, 15, side * 51],
          [153, 14, 14, arm],
          [218, 10, 11, side * 65],
          [288, 7, 8, wrist],
        ]);
      oval(skin, wrist, 298, 1, 8, 18, 9);
      oval(skin, wrist - side * 6, 295, 7, 4, 9, 5);
      shape(gold, [
        [282, 8, 9, wrist],
        [286, 8, 9, wrist],
      ]);
      const jacket = layer && !vest && layer !== 1;
      if (jacket || !sleeveless) {
        const fabric = jacket ? coat : shirt;
        const puff = top === 2 && !jacket;
        const r = puff ? 23 : hoodie && !jacket ? 21 : 17;
        const sleeve = [
          [129, 3, 4, side * 40],
          [131, 10, 11, side * 44],
          [139, 16, 17, side * 49],
          [154, r, r, arm],
        ];
        if (long || jacket)
          sleeve.push(
            [220, r - 2, r, side * 65],
            [268, r, r, side * 70],
            [274, 11, 12, wrist],
            [281, 11, 12, wrist],
          );
        else
          sleeve.push(
            [175, puff ? 20 : 17, 19, side * 58],
            [181, puff ? 13 : 17, 16, side * 58],
          );
        if (layer === 1) {
          if (!long) continue;
          sleeve.splice(0, 4);
          sleeve[0] = [218, 14, 14, side * 65];
          sleeve[1] = [268, 15, 15, side * 70];
        }
        shape(fabric, sleeve, 0, 0, true);
      }
    }
    if (skirt)
      shape(
        pants,
        [
          [235, 34, 25],
          [260, 44, 32],
          [284, 49, 34],
          [
            bottom === 37 ? 484 : bottom === 38 ? 371 : 337,
            bottom === 37 ? 66 : 62,
            44,
          ],
        ],
        0,
        [11, 39].includes(bottom) ? 1.6 : 0,
      );
    shape(pants, [
      [223, 32, 23],
      [241, 39, 28],
      [260, 45, 30],
      [272, 46, 27],
      [281, 38, 16],
      [286, 0, 0],
    ]);
    shape(pants, [
      [227, 35, 26],
      [236, 38, 28],
    ]);
    oval(gold, 0, 233, 28, 2.4, 2.4, 2);
    if (layer) {
      outerwear(layer, coat, shirt);
    } else {
      // Tops and their identifying details.
      const body = [
        [122, 16, 16],
        [132, sleeveless ? 34 : 49, 23],
        [149, sleeveless ? 38 : 48, 28],
        [166, 44, 31],
        [190, 37, 27],
        [218, 33, 24],
        [229, 36, 26],
      ];
      if (hoodie || [41, 42, 15, 16].includes(top))
        body.splice(4, 3, [204, 44, 32], [232, 46, 34], [241, 40, 31]);
      if (sleeveless) {
        shape(skin, body.slice(0, 4));
        for (const side of [-1, 1])
          shape(shirt, [
            [127, 2, 12, side * 26, 11],
            [148, 2, 16, side * 25, 12],
            [160, 3, 15, side * 25, 13],
          ]);
        body.splice(0, 3, [149, 39, 29]);
      }
      shape(shirt, body);
      if (hoodie) {
        oval(shirt, 0, 139, -24, 40, 37, 24);
        if (!layer)
          for (const side of [-1, 1])
            shape(shirt, [
              [122, 8, 14, side * 17, 6],
              [133, 13, 13, side * 16, 17],
              [146, 5, 7, side * 6, 25],
            ]);
      }
      if ([25, 26, 27, 14, 47].includes(top)) {
        for (const side of [-1, 1])
          shape(shirt, [
            [120, 5, 6, side * 14, 10],
            [131, 12, 9, side * 15, 18],
            [150, 0, 0, side * 14, 31],
          ]);
        for (let y = 151; y < 225; y += 17)
          oval(shoe, 0, y, y < 185 ? 30 : 26, 2, 2, 2);
      }
      if (top === 17 && !fabrics.get(top))
        for (let i = 1; i < body.length - 1; i++) {
          const [y, r, d] = body[i];
          shape(shoe, [
            [y, r + 1, d + 1],
            [y + 6, r + 1, d + 1],
          ]);
        }
      if (top === 2 && !fabrics.get(top)) {
        shape(
          shirt,
          [
            [122, 16, 16],
            [133, 36, 25],
            [140, 38, 26],
          ],
          0,
          1,
        );
      }
      if (top === 26 && !fabrics.get(top)) {
        for (let stripe = -3; stripe <= 3; stripe++) {
          shape(
            0xffd7de,
            body
              .slice(1)
              .map(([y, r, d]) => [
                y,
                0.8,
                1,
                stripe * r * 0.22,
                d * Math.sqrt(1 - (stripe * 0.22) ** 2),
              ]),
          );
        }
      }
      if (top === 4 && !fabrics.get(top)) oval(0xe8dbc7, 0, 166, 31, 15, 15, 2);
      if (top === 13 && !fabrics.get(top)) {
        for (let i = 0; i < 6; i++)
          oval(
            0xeb779f,
            10 * sin((i * PI) / 3),
            165 + 10 * cos((i * PI) / 3),
            31,
            6,
            6,
            2,
          );
        oval(gold, 0, 165, 33, 5, 5, 3);
      }
    }
    ctx.putImageData(frame, 0, 0);
  }
  // Render on changes only, so an idle page uses no animation loop.
  function refresh() {
    if (!pending) {
      pending = true;
      requestAnimationFrame(draw);
    }
  }
  window.previewOutfit = (outfit) => {
    if (
      shoeZoom &&
      ((!outfit.shoes?.id && selection.shoes) ||
        outfit.headwear?.id !== selection.headwear)
    )
      zoomButton.onclick();
    if (
      hatZoom &&
      ((selection.headwear && !outfit.headwear?.id) ||
        selection.shoes !== outfit.shoes?.id)
    )
      hatButton.onclick();
    if (
      hatZoom &&
      outfit.shoes?.id &&
      variantColor[outfit.shoes.id] !==
        parseInt(
          window.LunaData.products.find((p) => p.id === outfit.shoes.id).colors[
            outfit.shoes.shade || 0
          ].hex,
          16,
        )
    )
      hatButton.onclick();
    applyColors(outfit);
    selection = {
      headwear: outfit.headwear?.id,
      top: outfit.top.id,
      bottom: outfit.bottom.id,
      layer: outfit.layer.id,
      shoes: outfit.shoes?.id,
    };
    Object.values(selection).forEach(loadFabric);
    canvas.setAttribute(
      "aria-label",
      "3D styling preview: " +
        (Object.values(selection)
          .filter(Boolean)
          .map((id) => window.LunaData.products.find((p) => p.id === id).name)
          .join(", ") || "neutral base outfit"),
    );
    refresh();
  };
  let start;
  canvas.onpointerdown = (e) => {
    start = e.clientX;
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onlostpointercapture = () => {
    start = undefined;
  };
  canvas.onpointermove = (e) => {
    if (start === undefined || !canvas.hasPointerCapture(e.pointerId)) return;
    angle += (e.clientX - start) * 0.018;
    start = e.clientX;
    refresh();
  };
  document.querySelectorAll("[data-turn]").forEach(
    (button) =>
      (button.onclick = () => {
        const turn = Number(button.dataset.turn);
        angle = turn ? angle + (turn * PI) / 4 : 0;
        refresh();
      }),
  );
  document.querySelectorAll("[data-tone]").forEach(
    (button) =>
      (button.onclick = () => {
        tone = Number(button.dataset.tone);
        document
          .querySelectorAll("[data-tone]")
          .forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
        refresh();
      }),
  );
  document.querySelector("#studio-fallback").hidden = true;
  canvas.hidden = false;
})();
