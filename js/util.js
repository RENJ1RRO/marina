/* Общие мелочи. Функции объявлены один раз — скрипты подключаются без модулей. */

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function tweenTo(target, vars) {
  return new Promise((resolve) => {
    gsap.to(target, Object.assign({}, vars, { onComplete: resolve }));
  });
}

function timelineDone(timeline) {
  return new Promise((resolve) => {
    timeline.eventCallback("onComplete", resolve);
  });
}

function waitSeconds(seconds) {
  return new Promise((resolve) => gsap.delayedCall(seconds, resolve));
}

/* Путь к картинке внутри CSS url("...") не должен ломать кавычки. */
function cssUrl(url) {
  return String(url).replace(/\\/g, "/").replace(/"/g, "%22");
}
