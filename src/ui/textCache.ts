/** Remembers the last text written to each element, so an unchanged value costs no DOM write. */
export class TextCache {
  private readonly last = new Map<HTMLElement, string>();

  set(el: HTMLElement, val: string): void {
    if (this.last.get(el) !== val) {
      this.last.set(el, val);
      el.textContent = val;
    }
  }
}
