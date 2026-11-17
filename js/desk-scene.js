/* =========================================================
   DeskScene — этап 1.
   Тёмный деревянный стол, чернильница и запечатанный конверт.
   Картинки подменяются из GIFT_CONFIG, если пути заданы.
   ========================================================= */

class DeskScene {
  constructor(root, config) {
    this.root = root;
    this.config = config;
    this.opened = false;

    this.surface = root.querySelector("#desk-surface");
    this.button = root.querySelector("#envelope");
    this.built = root.querySelector("#envelope-3d");
    this.flap = root.querySelector("#env-flap");
    this.sheet = root.querySelector("#env-sheet");
    this.photo = root.querySelector("#envelope-photo");
    this.inkPhoto = root.querySelector("#inkwell-photo");
    this.inkSvg = root.querySelector("#inkwell-svg");

    this.applyImages();
    gsap.set(this.sheet, { yPercent: 6, autoAlpha: 0 });
    gsap.set(this.flap, {
      transformOrigin: "50% 0%",
      transformPerspective: 900,
      rotateX: 0
    });
  }

  applyImages() {
    const cfg = this.config;

    if (cfg.WOOD_TEXTURE_URL) {
      const safe = cssUrl(cfg.WOOD_TEXTURE_URL);
      this.surface.style.backgroundImage =
        "linear-gradient(rgba(0,0,0,0.28), rgba(0,0,0,0.5)), url(\"" + safe + "\")";
      this.surface.style.backgroundSize = "cover";
      this.surface.style.backgroundPosition = "center";
      const planks = this.surface.querySelector(".planks");
      if (planks) planks.style.display = "none";
    }

    if (cfg.INKWELL_IMAGE_URL) {
      this.usePhoto(this.inkPhoto, this.inkSvg, cfg.INKWELL_IMAGE_URL);
    }

    if (cfg.ENVELOPE_IMAGE_URL) {
      this.usePhoto(this.photo, this.built, cfg.ENVELOPE_IMAGE_URL);
      this.customEnvelope = true;
    }
  }

  usePhoto(img, fallback, url) {
    img.hidden = false;
    img.src = url;
    if (fallback) fallback.hidden = true;
    img.addEventListener("error", () => {
      img.hidden = true;
      if (fallback) fallback.hidden = false;
      this.customEnvelope = false;
    }, { once: true });
  }

  /** Лёгкое появление предметов, когда страница уже дышит. */
  playIntro() {
    if (prefersReducedMotion()) return;
    const ink = this.root.querySelector(".inkwell-slot");
    const slot = this.root.querySelector(".envelope-slot");
    /* Анимируем слоты, не саму кнопку: её transform нужен для hover scale(1.05). */
    gsap.from([ink, slot], {
      y: 26,
      opacity: 0,
      duration: 1.35,
      ease: "power3.out",
      stagger: 0.16,
      delay: 0.15,
      clearProps: "opacity,transform"
    });
  }

  /**
   * Клик по конверту.
   * Клапан поворачивается по X, листок выезжает,
   * затем onBloom раскрывает письмо на весь экран.
   */
  open(onBloom) {
    if (this.opened) return;
    this.opened = true;
    this.button.disabled = true;
    this.button.classList.add("is-open");
    this.button.setAttribute("aria-expanded", "true");

    const tl = gsap.timeline();

    if (prefersReducedMotion()) {
      tl.set(this.flap, { rotateX: -72 });
      tl.add(() => onBloom());
      return;
    }

    if (this.customEnvelope && this.photo && !this.photo.hidden) {
      tl.to(this.photo, { yPercent: -6, duration: 0.55, ease: "power2.out" });
      tl.add(() => onBloom());
      return;
    }

    /* -72°: клапан поднимается и остаётся видимым, не проваливается «наизнанку». */
    tl.to(this.flap, {
      rotateX: -72,
      duration: 0.95,
      ease: "power2.inOut",
      force3D: true
    }, 0);

    tl.to(this.sheet, { autoAlpha: 1, duration: 0.2 }, 0.18);
    tl.to(this.sheet, {
      yPercent: -128,
      duration: 1.05,
      ease: "power2.out"
    }, 0.22);

    tl.add(() => onBloom(), 1.05);
    tl.to(this.sheet, { autoAlpha: 0, duration: 0.3 }, 1.2);
  }

  deactivate() {
    this.root.setAttribute("aria-hidden", "true");
    this.root.style.visibility = "hidden";
  }
}
