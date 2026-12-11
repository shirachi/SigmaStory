export class TextCache {
  private readonly last = new Map<HTMLElement, string>();

  set(el: HTMLElement, val: string): void {
    if (this.last.get(el) !== val) {
      this.last.set(el, val);
      el.textContent = val;
    }
  }
}
