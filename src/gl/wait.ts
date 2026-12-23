/** While the compiler takes its time (Firefox: some seconds): a red thread grows under the first drawing. Whoever has not waited for a second and a half never sees it. */
let line: HTMLElement | null = null; const born = performance.now();
export function thread(share: number): void {
  if (share >= 1) { const l = line; line = null; if (l) { l.style.transform = 'scaleX(1)'; l.style.opacity = '0'; setTimeout(() => l.remove(), 500); } return; }
  if (!line) {
    if (performance.now() - born < 1500 || /[?&](clean|film)\b/.test(location.search)) return;
    line = document.createElement('div'); line.setAttribute('aria-hidden', 'true');
    line.style.cssText = 'position:fixed;left:50%;bottom:7%;width:min(200px,44vw);height:2px;margin-left:calc(min(200px,44vw)/-2);border-radius:1px;background:#c8321f;transform-origin:0 50%;transform:scaleX(0);opacity:0;transition:transform .35s linear,opacity .4s ease-out;pointer-events:none;z-index:3'; document.body.append(line); void line.offsetWidth; line.style.opacity = '0.8';
  }
  line.style.transform = `scaleX(${Math.max(0.02, share).toFixed(3)})`;
}
