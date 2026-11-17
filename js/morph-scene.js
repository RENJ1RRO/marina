/* =========================================================
   MorphScene — этап 4.
   Прячет фото на <canvas id="portrait-sample">, читает пиксели
   и раскладывает частицы галактики по силуэту.
   Если IMAGE_URL пустой или картинка не читается — собирается сердце.
   ========================================================= */

function decodeImage(src, crossOrigin) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const timer = window.setTimeout(() => {
      img.onload = null;
      img.onerror = null;
      reject(new Error("timeout"));
    }, 12000);
    if (crossOrigin) img.crossOrigin = "anonymous";
    img.onload = () => {
      const finish = () => {
        window.clearTimeout(timer);
        if (!img.naturalWidth) {
          reject(new Error("empty"));
          return;
        }
        resolve(img);
      };
      if (img.decode) img.decode().then(finish).catch(finish);
      else finish();
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      reject(new Error("load"));
    };
    img.src = src;
  });
}

/**
 * Своё фото читаем через fetch → blob.
 * Так холст не становится «грязным» и пиксели можно снять.
 * Чужой адрес запрашивается с CORS, без него браузер пиксели не отдаст.
 */
async function loadImage(url) {
  const absolute = new URL(url, window.location.href);
  const sameOrigin = absolute.origin === window.location.origin && window.location.protocol !== "file:";

  if (sameOrigin) {
    const response = await fetch(absolute.href);
    if (!response.ok) throw new Error("http " + response.status);
    const blob = await response.blob();
    if (!blob.size) throw new Error("empty");
    const objectUrl = URL.createObjectURL(blob);
    try {
      const image = await decodeImage(objectUrl, false);
      return { image: image, revoke: () => URL.revokeObjectURL(objectUrl) };
    } catch (error) {
      URL.revokeObjectURL(objectUrl);
      throw error;
    }
  }

  const remote = absolute.origin !== window.location.origin;
  try {
    const image = await decodeImage(absolute.href, remote);
    return { image: image, revoke: function () {} };
  } catch (error) {
    if (remote) throw error;
    const image = await decodeImage(absolute.href, false);
    return { image: image, revoke: function () {} };
  }
}

function buildHeart(count) {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  let i = 0;
  let guard = 0;

  while (i < count && guard < count * 90) {
    guard += 1;
    const x = (Math.random() * 2 - 1) * 1.32;
    const y = (Math.random() * 2 - 1) * 1.32;
    const yy = y + 0.2;
    const q = x * x + yy * yy - 1;
    if (q * q * q - x * x * yy * yy * yy > 0) continue;

    const scale = 4.35;
    const i3 = i * 3;
    positions[i3] = x * scale;
    positions[i3 + 1] = yy * scale * 0.96;
    positions[i3 + 2] = (Math.random() - 0.5) * 0.28;
    const glow = 0.78 + Math.random() * 0.22;
    colors[i3] = glow;
    colors[i3 + 1] = glow * 0.8;
    colors[i3 + 2] = glow * 0.58;
    i += 1;
  }

  /* Если сердце набралось не до конца — докладываем рядом с уже найденными. */
  let cursor = 0;
  while (i < count && cursor < i) {
    const i3 = i * 3;
    const src = cursor * 3;
    positions[i3] = positions[src] + (Math.random() - 0.5) * 0.08;
    positions[i3 + 1] = positions[src + 1] + (Math.random() - 0.5) * 0.08;
    positions[i3 + 2] = (Math.random() - 0.5) * 0.2;
    colors[i3] = colors[src];
    colors[i3 + 1] = colors[src + 1];
    colors[i3 + 2] = colors[src + 2];
    i += 1;
    cursor += 1;
  }

  return { positions: positions, colors: colors, height: 8.6, width: 8.2, mode: "heart" };
}

/** Быстрое размытие, чтобы убрать шум ночного фото и оставить глаза и губы. */
function boxBlur(src, w, h, radius) {
  const tmp = new Float32Array(src.length);
  const out = new Float32Array(src.length);
  const span = radius * 2 + 1;

  for (let y = 0; y < h; y++) {
    let sum = 0;
    for (let x = -radius; x <= radius; x++) sum += src[y * w + Math.min(w - 1, Math.max(0, x))];
    for (let x = 0; x < w; x++) {
      tmp[y * w + x] = sum / span;
      const x0 = x - radius;
      const x1 = x + radius + 1;
      sum -= src[y * w + Math.min(w - 1, Math.max(0, x0))];
      sum += src[y * w + Math.min(w - 1, Math.max(0, x1))];
    }
  }

  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let y = -radius; y <= radius; y++) sum += tmp[Math.min(h - 1, Math.max(0, y)) * w + x];
    for (let y = 0; y < h; y++) {
      out[y * w + x] = sum / span;
      const y0 = y - radius;
      const y1 = y + radius + 1;
      sum -= tmp[Math.min(h - 1, Math.max(0, y0)) * w + x];
      sum += tmp[Math.min(h - 1, Math.max(0, y1)) * w + x];
    }
  }

  return out;
}

function percentile(sorted, t) {
  const index = Math.min(sorted.length - 1, Math.max(0, Math.floor(sorted.length * t)));
  return sorted[index];
}

/**
 * Фото -> ровная сетка частиц, как уменьшенный снимок.
 * Фон отрезается по яркой коже, глаза и губы не выкидываются:
 * они темнее, но лежат внутри лица. Контраст лица растягивается,
 * поэтому на чёрном фоне читаются и скула, и глаз.
 */
function samplePortrait(image, count, sampleCanvas) {
  const maxSide = 540;
  let w;
  let h;
  if (image.width >= image.height) {
    w = maxSide;
    h = Math.max(8, Math.round(maxSide * image.height / image.width));
  } else {
    h = maxSide;
    w = Math.max(8, Math.round(maxSide * image.width / image.height));
  }

  sampleCanvas.width = w;
  sampleCanvas.height = h;
  const ctx = sampleCanvas.getContext("2d", { willReadFrequently: true });
  ctx.imageSmoothingEnabled = true;
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(image, 0, 0, w, h);

  let data;
  try {
    data = ctx.getImageData(0, 0, w, h).data;
  } catch (error) {
    console.warn("Браузер запретил читать пиксели. Открой сайт через локальный сервер или положи фото рядом с index.html.", error);
    return null;
  }

  const countPx = w * h;
  const lum = new Float32Array(countPx);
  const red = new Float32Array(countPx);
  const green = new Float32Array(countPx);
  const blue = new Float32Array(countPx);
  let borderSum = 0;
  let borderN = 0;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = (y * w + x) * 4;
      const i = y * w + x;
      red[i] = data[p] / 255;
      green[i] = data[p + 1] / 255;
      blue[i] = data[p + 2] / 255;
      lum[i] = 0.2126 * red[i] + 0.7152 * green[i] + 0.0722 * blue[i];
      if (x < 4 || y < 4 || x > w - 5 || y > h - 5) {
        borderSum += lum[i];
        borderN += 1;
      }
    }
  }

  const bg = borderSum / Math.max(1, borderN);
  const bgIsDark = bg < 0.45;
  const skinCut = bgIsDark ? Math.max(0.11, bg + 0.09) : Math.max(0.04, bg - 0.18);
  const skin = new Float32Array(countPx);
  for (let i = 0; i < countPx; i++) {
    skin[i] = bgIsDark ? (lum[i] > skinCut ? 1 : 0) : (lum[i] < skinCut ? 1 : 0);
  }

  /* Окно чуть шире глаза: тёмный зрачок остаётся частью лица, а не фоном. */
  const reach = Math.max(8, Math.round(Math.min(w, h) * 0.07));
  const nearSkin = boxBlur(skin, w, h, reach);
  const subject = new Uint8Array(countPx);
  let minX = w;
  let maxX = 0;
  let minY = h;
  let maxY = 0;
  let subjectCount = 0;
  const darkCut = bgIsDark ? bg + 0.035 : 0;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (nearSkin[i] <= 0) continue;
      if (bgIsDark && lum[i] < darkCut) continue;
      subject[i] = 1;
      subjectCount += 1;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }

  if (subjectCount < 40) return null;

  const soft = boxBlur(lum, w, h, 1);
  const wide = boxBlur(soft, w, h, Math.max(5, Math.round(Math.min(w, h) / 26)));
  const globalTones = [];
  for (let i = 0; i < countPx; i++) {
    if (subject[i]) globalTones.push(soft[i]);
  }
  globalTones.sort(function (a, b) { return a - b; });
  const glo = percentile(globalTones, 0.08);
  const ghi = percentile(globalTones, 0.92);
  const gspan = Math.max(0.04, ghi - glo);

  const mixed = new Float32Array(countPx);
  const mixedTones = [];
  for (let i = 0; i < countPx; i++) {
    if (!subject[i]) continue;
    let t = (soft[i] - glo) / gspan;
    t += (soft[i] - wide[i]) * 3.6;
    if (t < 0) t = 0;
    if (t > 1) t = 1;
    mixed[i] = t;
    mixedTones.push(t);
  }
  mixedTones.sort(function (a, b) { return a - b; });
  const lo = percentile(mixedTones, 0.06);
  const hi = percentile(mixedTones, 0.94);
  const span = Math.max(0.04, hi - lo);

  const shade = new Float32Array(countPx);
  for (let i = 0; i < countPx; i++) {
    if (!subject[i]) continue;
    let t = (mixed[i] - lo) / span;
    if (t < 0) t = 0;
    if (t > 1) t = 1;
    /* Тёмный глаз остаётся видимым, щека уходит в свет. */
    shade[i] = 0.14 + 0.86 * Math.pow(t, 0.62);
  }

  const bw = Math.max(1, maxX - minX + 1);
  const bh = Math.max(1, maxY - minY + 1);

  function collect(rows, cols) {
    const cells = [];
    for (let cy = 0; cy < rows; cy++) {
      const y0 = minY + Math.floor(cy * bh / rows);
      const y1 = minY + Math.floor((cy + 1) * bh / rows);
      for (let cx = 0; cx < cols; cx++) {
        const x0 = minX + Math.floor(cx * bw / cols);
        const x1 = minX + Math.floor((cx + 1) * bw / cols);
        let hits = 0;
        let rs = 0;
        let gs = 0;
        let bs = 0;
        let ss = 0;
        for (let y = y0; y < y1; y++) {
          for (let x = x0; x < x1; x++) {
            const i = y * w + x;
            if (!subject[i]) continue;
            hits += 1;
            rs += red[i];
            gs += green[i];
            bs += blue[i];
            ss += shade[i];
          }
        }
        const area = Math.max(1, (x1 - x0) * (y1 - y0));
        if (hits / area < 0.22) continue;
        cells.push({
          x: (x0 + x1) * 0.5,
          y: (y0 + y1) * 0.5,
          r: rs / hits,
          g: gs / hits,
          b: bs / hits,
          s: ss / hits
        });
      }
    }
    return cells;
  }

  let rows = Math.max(24, Math.round(Math.sqrt(count * bh / bw)));
  let cols = Math.max(16, Math.round(rows * bw / bh));
  let cells = collect(rows, cols);
  for (let attempt = 0; attempt < 5 && cells.length < count * 0.82; attempt++) {
    rows = Math.round(rows * 1.18);
    cols = Math.max(16, Math.round(rows * bw / bh));
    cells = collect(rows, cols);
  }
  if (!cells.length) return null;

  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const planeH = 9.0;
  const planeW = planeH * (bw / bh);
  const cellW = bw / cols;
  const cellH = bh / rows;

  for (let n = 0; n < count; n++) {
    const cell = cells[Math.min(cells.length - 1, Math.floor(n * cells.length / count))];
    const jx = ((n * 17) % 7 - 3) * 0.11 * cellW;
    const jy = ((n * 13) % 7 - 3) * 0.11 * cellH;
    const x = cell.x + jx;
    const y = cell.y + jy;
    const i3 = n * 3;
    positions[i3] = ((x - minX) / bw - 0.5) * planeW;
    positions[i3 + 1] = (0.5 - (y - minY) / bh) * planeH;
    positions[i3 + 2] = (cell.s - 0.5) * 0.42;

    const sourceLum = Math.max(0.04, 0.2126 * cell.r + 0.7152 * cell.g + 0.0722 * cell.b);
    const gain = Math.min(5.5, cell.s / sourceLum);
    colors[i3] = Math.min(1, cell.r * gain * 1.05);
    colors[i3 + 1] = Math.min(1, cell.g * gain * 0.98);
    colors[i3 + 2] = Math.min(1, cell.b * gain * 0.84);
  }

  return {
    positions: positions,
    colors: colors,
    height: planeH,
    width: planeW,
    mode: "portrait"
  };
}

class MorphScene {
  constructor(galaxy, config, sampleCanvas) {
    this.galaxy = galaxy;
    this.config = config;
    this.sampleCanvas = sampleCanvas;
    this.prepared = null;
    this.mode = "heart";
  }

  prepare() {
    if (!this.prepared) this.prepared = this.compute();
    return this.prepared;
  }

  async compute() {
    await this.galaxy.ready;
    const count = this.galaxy.count;
    let data = null;

    if (this.config.IMAGE_URL) {
      let loaded = null;
      try {
        loaded = await loadImage(this.config.IMAGE_URL);
        data = samplePortrait(loaded.image, count, this.sampleCanvas);
        if (!data) console.warn("Фото открылось, но пиксели прочитать нельзя. Запусти сайт через python -m http.server.");
      } catch (error) {
        console.warn("Фото не загрузилось, соберу сердце. Проверь IMAGE_URL и что файл лежит рядом с сайтом.", error);
      } finally {
        if (loaded) loaded.revoke();
      }
    } else {
      console.info("IMAGE_URL пустой — на последнем шаге частицы соберутся в сердце. Вставь фото Мариши в начало index.html.");
    }

    if (!data) data = buildHeart(count);
    this.mode = data.mode;
    this.galaxy.setPortrait(data);
    return data;
  }

  async run() {
    await this.prepare();
    const duration = prefersReducedMotion() ? 0.4 : 3.6;
    await this.galaxy.morphTo(duration);
  }
}
