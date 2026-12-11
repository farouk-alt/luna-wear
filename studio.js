/* Luna's miniature 3D studio. Each shape is a stack of oval rings.
   We turn the points, light the surface, and draw only the nearest
   triangles. No camera, internet connection or 3D library is needed. */
(() => {
  const canvas = document.querySelector("#model");
  if (!canvas || !window.CanvasRenderingContext2D) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const { sin, cos, PI } = Math;
  const { width: w, height: h } = canvas;
  const frame = ctx.createImageData(w, h);
  const depth = new Float32Array(w * h);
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
        const i = index * 4;
        frame.data[i] = (color >> 16) * light;
        frame.data[i + 1] = ((color >> 8) & 255) * light;
        frame.data[i + 2] = (color & 255) * light;
        frame.data[i + 3] = 255;
      }
    }
  }
  // Ring format: height from top, half-width, depth radius, center X and Z.
  function shape(color, rows, gap = 0, pleats = 0) {
    const steps = pleats ? 96 : 32;
    let previous;
    rows.forEach(([y, rx, rz, cx = 0, cz = 0], j) => {
      const ring = [];
      const up = rows[j - 1] || rows[j],
        down = rows[j + 1] || rows[j];
      const slope = Math.atan2(down[1] - up[1], down[0] - up[0]);
      for (let i = 0; i <= steps; i++) {
        const t = gap + ((2 * PI - 2 * gap) * i) / steps;
        const fold = pleats * cos(16 * t);
        const x = cx + (rx + fold) * sin(t),
          z = cz + (rz + fold) * cos(t);
        const nx = sin(t + angle),
          nz = cos(t + angle);
        const light =
          0.76 +
          0.32 * ((-0.55 * nx + 0.8 * nz) * cos(slope) + 0.63 * sin(slope)) +
          0.08 * fold;
        const p = [
          w / 2 + ((x * cos(angle) + z * sin(angle)) * h) / 600,
          (y * h) / 600,
          z * cos(angle) - x * sin(angle),
          light,
        ];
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
  function draw() {
    pending = false;
    depth.fill(-Infinity);
    frame.data.fill(0);
    const { top, bottom, layer } = selection;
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
    oval(hair, 0, 74, -11, 40, 48, 36);
    oval(hair, 0, 34, -24, 28, 25, 27);
    oval(gold, 0, 46, -22, 25, 4, 26);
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
    oval(hair, -15, 49, 11, 25, 18, 23);
    oval(hair, 16, 50, 10, 23, 19, 22);
    oval(hair, -32, 65, 5, 8, 22, 19);
    oval(hair, 32, 65, 5, 8, 22, 19);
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
          [242, 19, 20, x],
          [294, 22, 21, x],
          [393, 13, 13, x],
          [438, 15, 16, x + side * 3, -3],
          [525, 8, 10, foot],
          [553, 9, 11, foot],
        ]);
      if (!skirt) {
        const wide = [5, 6, 19, 35, 36].includes(bottom);
        const hem = wide ? 28 : bottom === 20 ? 32 : 17;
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
        shape(pants, rows);
        if ([35, 36].includes(bottom))
          shape(pants, [
            [310, 5, 14, side * 44],
            [315, 7, 16, side * 44],
            [344, 6, 15, side * 44],
            [346, 3, 10, side * 44],
          ]);
        if (bottom === 5)
          shape(side === 1 ? 0x516d95 : 0x93aec7, [
            [336, 24, 26, x],
            [378, 23, 24, x],
          ]);
      }
      shape(shoe, [
        [536, 11, 13, foot],
        [551, 14, 19, foot, 5],
        [562, 16, 29, foot, 13],
        [572, 17, 31, foot, 14],
      ]);
      shape(0xe0d5e8, [
        [570, 17, 31, foot, 14],
        [577, 17, 31, foot, 14],
        [579, 15, 28, foot, 14],
      ]);
      const arm = side * 54,
        wrist = side * 71;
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
        shape(fabric, sleeve);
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
    shape(shirt, body);
    if (hoodie) oval(shirt, 0, 139, -24, 40, 37, 24);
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
    if (top === 17)
      for (let i = 1; i < body.length - 1; i++) {
        const [y, r, d] = body[i];
        shape(shoe, [
          [y, r + 1, d + 1],
          [y + 6, r + 1, d + 1],
        ]);
      }
    if (top === 2) {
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
    if (top === 26) {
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
    if (top === 4) oval(0xe8dbc7, 0, 166, 31, 15, 15, 2);
    if (top === 13) {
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
    // Open fronts leave the selected top visible.
    if (layer === 1)
      shape(
        coat,
        [
          [119, 17, 17],
          [141, 58, 34],
          [207, 89, 43],
          [250, 92, 45],
        ],
        0.18,
        1.2,
      );
    else if (layer) {
      const trench = [24, 46].includes(layer),
        blazer = [23, 45].includes(layer);
      const end = trench ? 442 : blazer ? 290 : layer === 12 ? 222 : 253;
      const rows = [
        [121, 20, 20],
        [133, 52, 29],
        [158, 55, 37],
        [208, 51, 38],
        [end, 53, 39],
      ];
      if (trench) rows.splice(4, 1, [251, 55, 40], [end, 78, 52]);
      shape(coat, rows, 0.48);
      for (const side of [-1, 1]) {
        if (layer === 10) {
          shape(0x7796b9, [
            [175, 12, 3, side * 35, 28],
            [180, 12, 4, side * 35, 28],
            [196, 10, 4, side * 35, 28],
            [201, 1, 1, side * 35, 28],
          ]);
          oval(gold, side * 35, 182, 32, 2, 2, 2);
        }
        if (blazer || trench || [10, 12].includes(layer))
          shape(coat, [
            [125, 6, 6, side * 19, 20],
            [149, 13, 8, side * 28, 29],
            [158, 8, 7, side * 28, 32],
            [195, 1, 1, side * 23, 34],
          ]);
        if (vest && side === 1)
          for (let y = 170; y < 245; y += 22)
            shape(
              coat,
              [
                [y, 52, 38],
                [y + 10, 55, 41],
                [y + 20, 52, 38],
              ],
              0.48,
            );
      }
      for (let y = 166; y < Math.min(end, 291); y += 23)
        oval(gold, -26, y, 33, 2.2, 2.2, 2.2);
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
    selection = {
      top: outfit.top.id,
      bottom: outfit.bottom.id,
      layer: outfit.layer.id,
    };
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
