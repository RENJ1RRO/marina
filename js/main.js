/* =========================================================
   Сборка сцен.
   Стол -> письмо -> темнота -> «я тебя люблю<3» -> галактика -> портрет.
   ========================================================= */

class App {
  constructor() {
    const config = Object.assign({
      IMAGE_URL: "",
      WOOD_TEXTURE_URL: "",
      ENVELOPE_IMAGE_URL: "",
      INKWELL_IMAGE_URL: "",
      PARTICLE_COUNT: 0
    }, window.GIFT_CONFIG || {});

    this.config = config;
    this.phase = "desk";
    this.busy = false;

    this.veil = document.getElementById("veil");
    this.phrase = document.getElementById("void-phrase");
    this.phraseInner = document.getElementById("void-phrase-inner");
    this.dock = document.getElementById("dock");
    this.hint = document.getElementById("dock-hint");
    this.more = document.getElementById("btn-more");
    this.canvas = document.getElementById("webgl");

    this.desk = new DeskScene(document.getElementById("desk-scene"), config);
    this.letter = new LetterScene(
      document.getElementById("letter-scene"),
      () => this.enterSpace()
    );

    try {
      this.galaxy = new GalaxyScene(this.canvas, config);
      this.morph = new MorphScene(
        this.galaxy,
        config,
        document.getElementById("portrait-sample")
      );
      this.morph.prepare().catch((error) => console.error(error));
    } catch (error) {
      console.error(error);
      this.galaxy = null;
      this.morph = null;
    }

    document.getElementById("envelope").addEventListener("click", () => this.openLetter());
    this.more.addEventListener("click", () => this.morphPortrait());

    const stopSpin = () => {
      if (this.galaxy) this.galaxy.stopAutoRotate();
      if (this.hint) gsap.to(this.hint, { autoAlpha: 0, duration: 0.4 });
    };
    this.canvas.addEventListener("pointerdown", stopSpin);
    this.canvas.addEventListener("wheel", stopSpin, { passive: true });

    this.desk.playIntro();
  }

  openLetter() {
    if (this.phase !== "desk") return;
    this.phase = "opening";
    this.desk.open(() => {
      this.phase = "letter";
      this.letter.bloom(document.getElementById("envelope"));
      window.setTimeout(() => this.letter.startTyping(), prefersReducedMotion() ? 0 : 700);
    });
  }

  async enterSpace() {
    if (this.phase !== "letter" || this.busy) return;
    this.busy = true;
    this.phase = "void";
    this.letter.button.disabled = true;

    const covered = tweenTo(this.veil, { opacity: 1, duration: 1.15, ease: "power2.inOut" });
    if (this.galaxy) {
      try {
        await this.galaxy.ready;
      } catch (error) {
        console.error(error);
        this.galaxy = null;
      }
    }
    await covered;
    this.letter.deactivate();
    this.desk.deactivate();

    this.phrase.hidden = false;
    this.phraseInner.textContent = "я тебя люблю<3";

    if (!this.galaxy) {
      gsap.set(this.phraseInner, { opacity: 1 });
      this.busy = false;
      return;
    }

    if (prefersReducedMotion()) {
      gsap.set(this.phraseInner, { opacity: 1, scale: 1 });
      await waitSeconds(1.3);
      gsap.set(this.phraseInner, { opacity: 0 });
      this.galaxy.reveal();
      gsap.set(this.veil, { opacity: 0 });
    } else {
      const tl = gsap.timeline();
      tl.fromTo(this.phraseInner,
        { opacity: 0, scale: 0.9 },
        { opacity: 1, scale: 1, duration: 1.05, ease: "power2.out" }
      );
      tl.to({}, { duration: 2.15 });
      tl.to(this.phraseInner, {
        opacity: 0,
        scale: 0.035,
        z: -680,
        duration: 1.8,
        ease: "power2.in"
      });
      tl.add(() => this.galaxy.reveal(), "-=1.2");
      tl.to(this.veil, { opacity: 0, duration: 1.85, ease: "power2.inOut" }, "<");
      await timelineDone(tl);
    }

    this.phase = "galaxy";
    if (this.morph) await this.morph.prepare();
    this.showDock();
    this.busy = false;
  }

  showDock() {
    this.dock.setAttribute("aria-hidden", "false");
    /* xPercent держит кнопку по центру: GSAP иначе сотрёт CSS translateX(-50%). */
    gsap.fromTo(this.dock,
      { autoAlpha: 0, y: 16, xPercent: -50 },
      { autoAlpha: 1, y: 0, xPercent: -50, duration: 0.9, ease: "power2.out" }
    );
    gsap.to(this.hint, { autoAlpha: 0, duration: 1, delay: 8.5 });
  }

  async morphPortrait() {
    if (this.phase !== "galaxy" || this.busy || !this.morph) return;
    this.busy = true;
    this.phase = "morph";
    this.more.disabled = true;
    gsap.to(this.dock, { autoAlpha: 0, duration: 0.45, xPercent: -50 });
    await this.morph.run();
    this.phase = "portrait";
    this.busy = false;
  }
}

function boot() {
  if (!window.THREE || !window.gsap) {
    const fatal = document.getElementById("fatal");
    if (fatal) fatal.hidden = false;
    document.body.classList.add("is-ready");
    return;
  }

  const reveal = () => document.body.classList.add("is-ready");
  const fonts = (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve();
  Promise.race([
    fonts,
    new Promise((resolve) => window.setTimeout(resolve, 1800))
  ]).then(reveal);

  window.__gift = new App();
}

boot();
