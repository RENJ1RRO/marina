/* =========================================================
   GalaxyScene — этап 3.
   Спираль, собранная не из точек, а из надписи «я люблю тебя».
   Одна текстура на все частицы: так тысячи надписей остаются лёгкими.

   Если захочешь настоящие объёмные буквы (TextGeometry):
   1. Возьми шрифт с кириллицей и сконвертируй его в typeface.json
      (например, через https://gero3.github.io/facetype.js/ ).
      Без кириллицы в json фраза «я люблю тебя» не соберётся.
   2. Подключи загрузчик рядом с Three.js:
      https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/FontLoader.js
   3. Пример:
      const loader = new THREE.FontLoader();
      loader.load("assets/Cormorant.typeface.json", (font) => {
        const geo = new THREE.TextGeometry("я люблю тебя", {
          font: font,
          size: 0.2,
          height: 0.03
        });
      });
   Для галактики это слишком тяжело — каждая надпись стала бы отдельной
   моделью. Поэтому здесь одна текстура и два облака частиц (свечение + текст).
   ========================================================= */

const LOVE_PHRASE = "я люблю тебя";

const GALAXY_VERT = [
  "attribute float aSize;",
  "attribute vec3 aColor;",
  "attribute float aSeed;",
  "varying vec3 vColor;",
  "varying float vSeed;",
  "varying float vFade;",
  "uniform float uSize;",
  "void main() {",
  "  vColor = aColor;",
  "  vSeed = aSeed;",
  "  vec4 mv = modelViewMatrix * vec4(position, 1.0);",
  "  gl_Position = projectionMatrix * mv;",
  "  float dist = max(1.0, -mv.z);",
  "  gl_PointSize = clamp(uSize * aSize * (92.0 / dist), 1.0, 148.0);",
  "  vFade = clamp(1.22 - dist / 42.0, 0.28, 1.0);",
  "}"
].join("\n");

const GALAXY_FRAG_TEXT = [
  "precision mediump float;",
  "uniform sampler2D uMap;",
  "uniform float uTime;",
  "varying vec3 vColor;",
  "varying float vSeed;",
  "varying float vFade;",
  "void main() {",
  "  vec4 tex = texture2D(uMap, gl_PointCoord);",
  "  if (tex.a < 0.08) discard;",
  "  float tw = 0.9 + 0.1 * sin(uTime * 1.6 + vSeed * 6.2831);",
  "  gl_FragColor = vec4(vColor * tex.rgb * tw * vFade, tex.a);",
  "}"
].join("\n");

const GALAXY_FRAG_GLOW = [
  "precision mediump float;",
  "uniform sampler2D uMap;",
  "uniform float uOpacity;",
  "uniform float uTime;",
  "varying vec3 vColor;",
  "varying float vSeed;",
  "varying float vFade;",
  "void main() {",
  "  vec4 tex = texture2D(uMap, gl_PointCoord);",
  "  if (tex.a < 0.03) discard;",
  "  float tw = 0.78 + 0.22 * sin(uTime * 1.7 + vSeed * 6.2831);",
  "  float alpha = tex.a * uOpacity * tw * vFade;",
  "  gl_FragColor = vec4(vColor * alpha, alpha);",
  "}"
].join("\n");

function chooseParticleCount(config) {
  const requested = Number(config.PARTICLE_COUNT);
  if (requested > 0) return Math.max(600, Math.min(12000, requested));

  const narrow = window.innerWidth < 800;
  const cores = navigator.hardwareConcurrency || 4;
  let count = narrow ? 1800 : 4600;
  if (cores <= 4) count = Math.round(count * 0.8);
  return count;
}

function createLoveTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, 512, 512);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "600 58px \"Cormorant Garamond\", serif";
  ctx.shadowColor = "rgba(255, 226, 170, 0.95)";
  ctx.shadowBlur = 22;
  ctx.fillStyle = "#fff8ec";
  ctx.fillText(LOVE_PHRASE, 256, 256);
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#ffffff";
  ctx.fillText(LOVE_PHRASE, 256, 256);

  const texture = new THREE.CanvasTexture(canvas);
  /* У точек gl_PointCoord уже сверху вниз, как у canvas. flipY переворачивает фразу. */
  texture.flipY = false;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

function createGlowTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  const grd = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(0.08, "rgba(255,248,230,0.98)");
  grd.addColorStop(0.22, "rgba(255,226,176,0.72)");
  grd.addColorStop(0.48, "rgba(255,196,120,0.28)");
  grd.addColorStop(0.75, "rgba(220,150,80,0.08)");
  grd.addColorStop(1, "rgba(220,150,80,0)");
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

function createCoreTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  const grd = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  grd.addColorStop(0, "rgba(255,248,236,0.95)");
  grd.addColorStop(0.18, "rgba(255,214,150,0.45)");
  grd.addColorStop(0.48, "rgba(190,130,70,0.12)");
  grd.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, 256, 256);
  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

/**
 * Диск галактики лежит в плоскости XZ, затем наклоняется,
 * чтобы с камеры была видна спираль, а не ребро.
 */
function buildGalaxy(count) {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const seeds = new Float32Array(count);

  const branches = 3;
  const radiusMax = 13.2;
  const spin = 1.02;
  const tilt = -1.02;
  const cosT = Math.cos(tilt);
  const sinT = Math.sin(tilt);

  const core = new THREE.Color("#fff8ee");
  const gold = new THREE.Color("#f0d7a4");
  const amber = new THREE.Color("#d89a55");
  const rose = new THREE.Color("#e7b5a0");
  const dust = new THREE.Color("#a97848");
  const scratch = new THREE.Color();

  const signed = () => Math.pow(Math.random(), 1.7) * (Math.random() < 0.5 ? 1 : -1);

  for (let i = 0; i < count; i++) {
    const inCore = i < count * 0.2;
    let x;
    let y;
    let z;
    let tRadial;

    if (inCore) {
      const r = Math.pow(Math.random(), 0.42) * 3.1;
      const a = Math.random() * Math.PI * 2;
      const bulge = Math.sqrt(Math.max(0, 1 - Math.pow(r / 3.1, 2)));
      x = Math.cos(a) * r * 1.55;
      z = Math.sin(a) * r * 0.78;
      y = (Math.random() - 0.5) * (0.45 + bulge * 1.7);
      tRadial = r / radiusMax;
    } else {
      const branch = i % branches;
      const r = Math.max(0.85, Math.pow(Math.random(), 0.9) * radiusMax);
      const branchAngle = (branch / branches) * Math.PI * 2;
      const spinAngle = r * spin;
      const spread = 0.4;
      x = Math.cos(branchAngle + spinAngle) * r + signed() * spread * r * 0.26;
      z = Math.sin(branchAngle + spinAngle) * r + signed() * spread * r * 0.26;
      const thick = 0.28 + Math.pow(Math.random(), 0.55) * (0.42 + r * 0.11);
      y = (Math.random() < 0.5 ? -1 : 1) * thick * (Math.random() < 0.12 ? 2.15 : 1);
      tRadial = r / radiusMax;
    }

    const y2 = y * cosT - z * sinT;
    let z2 = y * sinT + z * cosT;
    z2 += (Math.random() - 0.5) * (0.7 + tRadial * 1.6);
    const i3 = i * 3;
    positions[i3] = x;
    positions[i3 + 1] = y2;
    positions[i3 + 2] = z2;

    const roll = Math.random();
    if (tRadial < 0.1) scratch.copy(core).lerp(gold, Math.random() * 0.45);
    else if (roll < 0.16) scratch.copy(rose);
    else if (roll < 0.38) scratch.copy(amber);
    else if (tRadial > 0.78) scratch.copy(dust);
    else scratch.copy(gold).lerp(amber, tRadial * 0.65);

    const shade = 0.72 + Math.random() * 0.42;
    colors[i3] = scratch.r * shade;
    colors[i3 + 1] = scratch.g * shade;
    colors[i3 + 2] = scratch.b * shade;
    sizes[i] = inCore ? 0.8 + Math.random() * 0.85 : 0.36 + Math.random() * 1.05;
    if (Math.random() < 0.03) sizes[i] *= 1.5;
    seeds[i] = Math.random();
  }

  return { positions: positions, colors: colors, sizes: sizes, seeds: seeds };
}

function buildStarfield(count) {
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const radius = 16 + Math.random() * 62;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta) * 0.55;
    positions[i * 3 + 2] = radius * Math.cos(phi);
  }
  return positions;
}

class GalaxyScene {
  constructor(canvas, config) {
    this.canvas = canvas;
    this.config = config;
    this.count = chooseParticleCount(config);
    this.looping = false;
    this.controlsPaused = false;
    this.portrait = null;
    this.revealed = false;
    /* uSize — множитель в шейдере, не пиксели. 3 ≈ небольшая надпись на расстоянии камеры. */
    const narrow = window.innerWidth < 800;
    this.pixelCap = narrow ? 1.25 : 1.5;
    this.galaxyTextSize = narrow ? 2.15 : 2.85;
    this.portraitTextSize = narrow ? 1.15 : 1.45;
    this.galaxyGlowSize = narrow ? 5.1 : 6.2;
    this.portraitGlowSize = narrow ? 2.2 : 2.8;

    this.ready = this.build();
  }

  async build() {
    if (typeof THREE.OrbitControls !== "function") {
      throw new Error("OrbitControls не загрузился");
    }

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(52, 1, 0.1, 260);
    this.camera.position.set(0, 8.6, 21.5);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: false,
      alpha: false,
      premultipliedAlpha: false,
      powerPreference: "high-performance",
      stencil: false
    });
    this.renderer.setClearColor(0x000000, 1);
    this.resize();

    const fontsReady = (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve();
    await Promise.race([
      fontsReady,
      new Promise((resolve) => window.setTimeout(resolve, 2500))
    ]);

    const galaxy = buildGalaxy(this.count);
    this.seeds = galaxy.seeds;
    this.galaxyPositions = galaxy.positions.slice(0);
    this.galaxyColors = galaxy.colors.slice(0);

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute("position", new THREE.BufferAttribute(galaxy.positions, 3));
    this.geometry.setAttribute("aColor", new THREE.BufferAttribute(galaxy.colors, 3));
    this.geometry.setAttribute("aSize", new THREE.BufferAttribute(galaxy.sizes, 1));
    this.geometry.setAttribute("aSeed", new THREE.BufferAttribute(galaxy.seeds, 1));

    this.galaxyMap = createLoveTexture();
    this.textUniforms = {
      uMap: { value: this.galaxyMap },
      uSize: { value: this.galaxyTextSize },
      uTime: { value: 0 }
    };
    this.glowUniforms = {
      uMap: { value: createGlowTexture() },
      uSize: { value: this.galaxyGlowSize },
      uOpacity: { value: 0.5 },
      uTime: { value: 0 }
    };

    const glowMaterial = new THREE.ShaderMaterial({
      uniforms: this.glowUniforms,
      vertexShader: GALAXY_VERT,
      fragmentShader: GALAXY_FRAG_GLOW,
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor
    });
    const textMaterial = new THREE.ShaderMaterial({
      uniforms: this.textUniforms,
      vertexShader: GALAXY_VERT,
      fragmentShader: GALAXY_FRAG_TEXT,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending
    });

    this.group = new THREE.Group();
    this.glowPoints = new THREE.Points(this.geometry, glowMaterial);
    this.textPoints = new THREE.Points(this.geometry, textMaterial);
    this.glowPoints.frustumCulled = false;
    this.textPoints.frustumCulled = false;
    this.glowPoints.renderOrder = 1;
    this.textPoints.renderOrder = 2;
    this.group.add(this.glowPoints);
    this.group.add(this.textPoints);

    const coreMat = new THREE.SpriteMaterial({
      map: createCoreTexture(),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0
    });
    this.core = new THREE.Sprite(coreMat);
    this.core.scale.set(7.2, 7.2, 1);
    this.core.position.set(0, 0.2, 0);
    this.group.add(this.core);
    this.scene.add(this.group);

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.BufferAttribute(buildStarfield(1600), 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xfff4dc,
      size: 0.16,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.45,
      depthWrite: false
    });
    this.stars = new THREE.Points(starGeo, starMat);
    this.stars.frustumCulled = false;
    this.scene.add(this.stars);

    this.controls = new THREE.OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.enablePan = false;
    this.controls.autoRotate = false;
    this.controls.autoRotateSpeed = 0.32;
    this.controls.minDistance = 1.15;
    this.controls.maxDistance = 40;
    this.controls.target.set(0, 0, 0);
    this.controls.update();

    this.clock = new THREE.Clock();
    try {
      this.renderer.compile(this.scene, this.camera);
    } catch (error) {
      console.warn(error);
    }
    this.renderer.render(this.scene, this.camera);
    window.addEventListener("resize", () => this.resize());
  }

  resize() {
    if (!this.renderer) return;
    const width = window.innerWidth;
    const height = Math.max(1, window.innerHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.pixelCap));
    this.renderer.setSize(width, height, false);
  }

  startLoop() {
    if (this.looping) return;
    this.looping = true;
    const loop = () => {
      if (!this.looping) return;
      requestAnimationFrame(loop);
      this.frame();
    };
    loop();
  }

  frame() {
    const t = this.clock.getElapsedTime();
    this.textUniforms.uTime.value = t;
    this.glowUniforms.uTime.value = t;
    if (!this.controlsPaused) this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  /** Галактика рождается из точки, куда улетела фраза. */
  reveal() {
    if (this.revealed) return;
    this.revealed = true;
    this.canvas.style.opacity = "1";
    this.canvas.classList.add("is-on");
    this.canvas.setAttribute("aria-hidden", "false");
    this.group.scale.set(0.16, 0.16, 0.16);
    this.startLoop();

    if (prefersReducedMotion()) {
      this.group.scale.set(1, 1, 1);
      this.core.material.opacity = 0.48;
      return;
    }

    gsap.to(this.group.scale, {
      x: 1,
      y: 1,
      z: 1,
      duration: 2.7,
      ease: "power2.out"
    });
    gsap.to(this.core.material, { opacity: 0.48, duration: 2.1, delay: 0.25 });
    this.controls.autoRotate = true;
  }

  setPortrait(data) {
    this.portrait = data;
  }

  /**
   * Частицы с одной высоты галактики летят к той же высоте портрета.
   * Иначе пути пересекаются и морфинг выглядит как каша.
   */
  alignPortraitTargets() {
    const portrait = this.portrait;
    if (!portrait || portrait.aligned) return;
    const count = this.count;
    const fromPos = this.galaxyPositions;
    const toPos = portrait.positions;
    const toCol = portrait.colors;
    const fromOrder = new Array(count);
    const toOrder = new Array(count);
    for (let i = 0; i < count; i++) {
      fromOrder[i] = i;
      toOrder[i] = i;
    }
    const byHeight = (pos) => (a, b) => {
      const dy = pos[a * 3 + 1] - pos[b * 3 + 1];
      if (Math.abs(dy) > 0.015) return dy;
      return pos[a * 3] - pos[b * 3];
    };
    fromOrder.sort(byHeight(fromPos));
    toOrder.sort(byHeight(toPos));

    const nextPos = new Float32Array(toPos.length);
    const nextCol = new Float32Array(toCol.length);
    for (let k = 0; k < count; k++) {
      const from = fromOrder[k] * 3;
      const to = toOrder[k] * 3;
      nextPos[from] = toPos[to];
      nextPos[from + 1] = toPos[to + 1];
      nextPos[from + 2] = toPos[to + 2];
      nextCol[from] = toCol[to];
      nextCol[from + 1] = toCol[to + 1];
      nextCol[from + 2] = toCol[to + 2];
    }
    portrait.positions = nextPos;
    portrait.colors = nextCol;
    portrait.aligned = true;
  }

  /**
   * Частицы перетекают из спирали в портрет.
   * В середине пути — мягкий вихрь, в конце координаты ровно те,
   * что посчитала MorphScene по фото.
   */
  morphTo(duration) {
    if (!this.portrait) return Promise.resolve();
    const fromPos = this.galaxyPositions;
    const toPos = this.portrait.positions;
    const fromCol = this.galaxyColors;
    const toCol = this.portrait.colors;
    const pos = this.geometry.attributes.position.array;
    const col = this.geometry.attributes.aColor.array;
    const seeds = this.seeds;
    const count = this.count;
    const state = { t: 0 };
    const sizeAttr = this.geometry.attributes.aSize.array;
    if (!this.galaxySizes) this.galaxySizes = sizeAttr.slice(0);
    const fromSize = this.galaxySizes;

    this.controls.autoRotate = false;
    /* Появление галактики ещё крутит масштаб и ядро. Иначе ядро засвечивает лицо. */
    gsap.killTweensOf(this.group.scale);
    gsap.killTweensOf(this.core.material);
    gsap.killTweensOf(this.glowUniforms.uOpacity);
    this.group.scale.set(1, 1, 1);
    this.alignPortraitTargets();

    const dist = this.focusPortrait(duration);
    this.portraitTextSize = this.portraitPointSize(dist);
    this.portraitGlowSize = this.portraitTextSize * 1.9;
    gsap.to(this.textUniforms.uSize, {
      value: this.portraitTextSize,
      duration: duration,
      ease: "power3.inOut"
    });
    gsap.to(this.glowUniforms.uSize, {
      value: this.portraitGlowSize,
      duration: duration,
      ease: "power3.inOut"
    });
    gsap.to(this.glowUniforms.uOpacity, {
      value: 0.42,
      duration: duration * 0.7,
      ease: "power2.inOut"
    });
    gsap.to(this.core.material, { opacity: 0, duration: duration * 0.4 });
    if (this.stars) {
      gsap.to(this.stars.material, { opacity: 0.2, duration: duration * 0.7 });
    }

    return new Promise((resolve) => {
      gsap.to(state, {
        t: 1,
        duration: duration,
        ease: "power3.inOut",
        onUpdate: () => {
          const t = state.t;
          const vortex = Math.sin(Math.PI * t) * 0.38;
          const cos = Math.cos(vortex);
          const sin = Math.sin(vortex);
          const liftBase = Math.sin(Math.PI * t) * 0.55;
          for (let i = 0; i < count; i++) {
            const i3 = i * 3;
            const x = fromPos[i3] + (toPos[i3] - fromPos[i3]) * t;
            const y = fromPos[i3 + 1] + (toPos[i3 + 1] - fromPos[i3 + 1]) * t;
            const z = fromPos[i3 + 2] + (toPos[i3 + 2] - fromPos[i3 + 2]) * t;
            pos[i3] = x * cos + z * sin;
            pos[i3 + 1] = y + liftBase * (0.15 + seeds[i] * 0.55);
            pos[i3 + 2] = -x * sin + z * cos;
            col[i3] = fromCol[i3] + (toCol[i3] - fromCol[i3]) * t;
            col[i3 + 1] = fromCol[i3 + 1] + (toCol[i3 + 1] - fromCol[i3 + 1]) * t;
            col[i3 + 2] = fromCol[i3 + 2] + (toCol[i3 + 2] - fromCol[i3 + 2]) * t;
            const goal = 0.82;
            sizeAttr[i] = fromSize[i] + (goal - fromSize[i]) * t;
          }
          this.geometry.attributes.position.needsUpdate = true;
          this.geometry.attributes.aColor.needsUpdate = true;
          this.geometry.attributes.aSize.needsUpdate = true;
        },
        onComplete: resolve
      });
    });
  }

  focusPortrait(duration) {
    const height = (this.portrait && this.portrait.height) || 8.4;
    const width = (this.portrait && this.portrait.width) || height;
    const fill = 0.86;
    const fov = this.camera.fov * Math.PI / 180;
    const tan = Math.tan(fov / 2);
    const distH = height / (2 * tan * fill);
    const distW = width / (2 * tan * fill * Math.max(0.6, this.camera.aspect));
    const dist = Math.max(distH, distW, 4);
    this.portraitFill = fill;
    this.portraitLimitedByHeight = distH >= distW;
    this.controlsPaused = true;

    gsap.to(this.camera.position, {
      x: 0,
      y: 0,
      z: dist,
      duration: duration,
      ease: "power2.inOut",
      onUpdate: () => this.camera.lookAt(0, 0, 0),
      onComplete: () => {
        this.controls.target.set(0, 0, 0);
        this.controls.update();
        this.controlsPaused = false;
      }
    });
    return dist;
  }

  /** Размер надписи такой, чтобы соседние слова сходились в сплошной снимок. */
  portraitPointSize(dist) {
    const height = (this.portrait && this.portrait.height) || 9;
    const width = (this.portrait && this.portrait.width) || height;
    const fill = this.portraitFill || 0.86;
    const rows = Math.sqrt(this.count * height / Math.max(0.2, width));
    const facePx = this.portraitLimitedByHeight
      ? window.innerHeight * fill
      : window.innerWidth * fill * (height / width);
    const spacing = facePx / Math.max(8, rows);
    const dpr = this.renderer ? this.renderer.getPixelRatio() : 1;
    /* Меньше клетки: слово остаётся звездой, а не квадратным пикселем. */
    const pointPx = spacing * 1.02 * dpr;
    const uSize = pointPx * dist / 92;
    if (uSize < 0.45) return 0.45;
    if (uSize > 4.2) return 4.2;
    return uSize;
  }

  stopAutoRotate() {
    if (this.controls) this.controls.autoRotate = false;
  }
}
