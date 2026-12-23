// Measures text contrast the way WCAG defines it, for every visible piece of text on the page.
// axe cannot judge text that sits on tinted or see-through layers, so this fills that gap.
// Returns a list of problems; an empty list means every text meets level AA.
export function lowContrast(page) {
  return page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const pen = canvas.getContext('2d', { willReadFrequently: true });

    // Any CSS colour (hex, rgb, oklch, color-mix) becomes plain red, green, blue, alpha.
    const rgba = (css) => {
      pen.clearRect(0, 0, 1, 1);
      pen.fillStyle = css;
      pen.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = pen.getImageData(0, 0, 1, 1).data;
      return [r, g, b, a / 255];
    };
    const over = (top, under) => top.slice(0, 3).map((v, i) => v * top[3] + under[i] * (1 - top[3])).concat(1);
    const brightness = (c) => {
      const part = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
      return 0.2126 * part(c[0]) + 0.7152 * part(c[1]) + 0.0722 * part(c[2]);
    };
    const ratio = (a, b) => (Math.max(brightness(a), brightness(b)) + 0.05) / (Math.min(brightness(a), brightness(b)) + 0.05);

    // The colour really behind an element: its own background over every see-through one below it.
    const backgroundOf = (el) => {
      const layers = [];
      for (let node = el; node; node = node.parentElement) {
        const colour = rgba(getComputedStyle(node).backgroundColor);
        if (colour[3] > 0) layers.push(colour);
        if (colour[3] > 0.999) break;
      }
      let base = rgba(getComputedStyle(document.documentElement).backgroundColor);
      if (base[3] === 0) base = rgba(getComputedStyle(document.body).backgroundColor);
      if (base[3] === 0) base = [255, 255, 255, 1];
      return layers.reverse().reduce((under, top) => over(top, under), base);
    };

    const problems = [];
    const checked = new Set();
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const el = node.parentElement;
      if (!node.nodeValue.trim() || checked.has(el) || el.closest('script, style, svg, .vh')) continue;
      checked.add(el);
      const style = getComputedStyle(el);
      if (style.visibility === 'hidden' || !el.getClientRects().length) continue;
      const background = backgroundOf(el);
      const text = over(rgba(style.color), background);
      const size = parseFloat(style.fontSize);
      const large = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700);
      const needed = large ? 3 : 4.5;
      const found = ratio(text, background);
      if (found < needed) problems.push(`${found.toFixed(2)} (needs ${needed}): "${node.nodeValue.trim().slice(0, 40)}"`);
    }

    // Labels inside the drawings sit on the tinted panel, or on the filled shape for ".on" labels.
    for (const label of document.querySelectorAll('.art text')) {
      const art = label.closest('.art');
      const artStyle = getComputedStyle(art);
      const background = label.classList.contains('on') ? over(rgba(artStyle.color), [255, 255, 255, 1]) : backgroundOf(art);
      const found = ratio(over(rgba(getComputedStyle(label).fill), background), background);
      if (found < 4.5) problems.push(`${found.toFixed(2)} (needs 4.5): drawing label "${label.textContent}"`);
    }
    return problems;
  });
}
