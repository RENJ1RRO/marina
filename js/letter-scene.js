/* =========================================================
   LetterScene — этап 2.
   Бумага на весь экран и текст, который проявляется,
   как будто его только что дописали.
   Текст ниже — слова письма. Можно править, не трогая вёрстку.
   ========================================================= */

const LETTER_TEXT = [
  "Мариша, мы знакомы с тобой не так давно но ты уже стала всей моей жизнью, этим я хочу сказать тебе что я тебя очень сильно люблю.",
  "Ты очень важный человек для меня, и знаю что мы будем поддерживать друг друга всегда, радовать и находится рядом, меня очень греют все наши разговоры, твое отношение ко мне, сейчас ты спишь когда я пишу этот сайт) который уверен запомниться в твоей памяти.",
  "Я хочу еще раз сказать что я тебя очень сильно люблю, хоть весь мир встанет против тебя я встану против всех на твою защиту, я сделаю все возможное для того чтобы у нас все всегда было хорошо!"
].join("\n\n");

class LetterScene {
  constructor(root, onContinue) {
    this.root = root;
    this.onContinue = onContinue;
    this.textEl = root.querySelector("#letter-text");
    this.sr = root.querySelector("#letter-sr");
    this.caret = root.querySelector("#letter-caret");
    this.skip = root.querySelector("#letter-skip");
    this.content = root.querySelector("#letter-content");
    this.button = root.querySelector("#btn-continue");
    this.full = LETTER_TEXT;
    this.index = 0;
    this.timer = null;
    this.done = false;
    this.typing = false;

    this.sr.textContent = this.full;

    this.button.addEventListener("click", () => {
      if (!this.done) return;
      this.onContinue();
    });

    /* Второй жест по бумаге дочитывает письмо сразу — текст длинный. */
    this.root.addEventListener("click", (event) => {
      if (event.target.closest("button")) return;
      if (this.typing && !this.done) this.finishImmediately();
    });
  }

  bloom(originEl) {
    this.root.classList.add("is-active");
    this.root.setAttribute("aria-hidden", "false");

    const rect = originEl.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    this.root.style.transformOrigin = cx + "px " + cy + "px";

    if (prefersReducedMotion()) {
      gsap.set(this.root, { autoAlpha: 1, scale: 1, borderRadius: 0 });
      gsap.set(this.content, { autoAlpha: 1, y: 0 });
      this.root.style.overflow = "auto";
      return;
    }

    gsap.fromTo(this.root,
      { autoAlpha: 0, scale: 0.56, borderRadius: "18px" },
      {
        autoAlpha: 1,
        scale: 1,
        borderRadius: "0px",
        duration: 1.35,
        ease: "power3.inOut",
        onComplete: () => {
          this.root.style.overflow = "auto";
        }
      }
    );

    gsap.fromTo(this.content,
      { autoAlpha: 0, y: 18 },
      { autoAlpha: 1, y: 0, duration: 0.9, delay: 0.5, ease: "power2.out" }
    );
  }

  startTyping() {
    if (this.typing || this.done) return;
    this.typing = true;

    if (prefersReducedMotion()) {
      this.finishImmediately();
      return;
    }

    gsap.to(this.skip, { autoAlpha: 1, duration: 0.6, delay: 1.1 });
    this.step();
  }

  step() {
    const chunk = 2;
    this.index = Math.min(this.full.length, this.index + chunk);
    this.textEl.textContent = this.full.slice(0, this.index);
    this.keepCaretInView();

    if (this.index < this.full.length) {
      const last = this.full[this.index - 1];
      const delay = last === "\n" ? 160 : 18;
      this.timer = window.setTimeout(() => this.step(), delay);
      return;
    }

    this.complete();
  }

  finishImmediately() {
    this.stop();
    this.index = this.full.length;
    this.textEl.textContent = this.full;
    this.complete();
  }

  complete() {
    if (this.done) return;
    this.done = true;
    this.typing = false;
    this.caret.classList.add("is-done");
    gsap.killTweensOf(this.skip);
    gsap.set(this.skip, { autoAlpha: 0 });
    this.button.tabIndex = 0;
    this.root.scrollTo({
      top: this.root.scrollHeight,
      behavior: prefersReducedMotion() ? "auto" : "smooth"
    });
    gsap.to(this.button, {
      autoAlpha: 1,
      y: 0,
      duration: 0.7,
      delay: 0.15,
      ease: "power2.out"
    });
  }

  keepCaretInView() {
    const scene = this.root;
    if (scene.scrollHeight <= scene.clientHeight + 8) return;
    scene.scrollTop = scene.scrollHeight;
  }

  stop() {
    if (this.timer) {
      window.clearTimeout(this.timer);
      this.timer = null;
    }
  }

  deactivate() {
    this.stop();
    this.root.classList.remove("is-active");
    this.root.setAttribute("aria-hidden", "true");
    gsap.set(this.root, { autoAlpha: 0 });
  }
}
