import type { RevealApi } from 'reveal.js';

interface PrismLineHighlight {
  highlightLines(pre: HTMLElement): (() => void) | undefined;
}

declare global {
  interface Window {
    // Prism is bundled by the slideshow, not by RevealExpress: it may be missing
    Prism?: { plugins?: { lineHighlight?: PrismLineHighlight } };
  }
}

/**
 * With `data-start`, the line numbers shown start at that value, so `data-line` is written with the same
 * numbers. Prism's line-highlight plugin reads it relative to the first line unless `data-line-offset` is set
 * (and silently drops the ranges beyond the end of the block).
 * Must run before Prism highlights the code.
 */
export function alignLineOffsets(root: ParentNode = document) {
  root.querySelectorAll<HTMLElement>('pre[data-line][data-start]').forEach((pre) => {
    const start = Number(pre.dataset.start);
    if (pre.dataset.lineOffset === undefined && Number.isFinite(start)) {
      pre.dataset.lineOffset = String(start - 1);
    }
  });
}

/** Compute the highlights again once the code is visible */
export function refreshLineHighlights(root: ParentNode) {
  const lineHighlight = window.Prism?.plugins?.lineHighlight;
  if (!lineHighlight) {
    return;
  }
  root
    .querySelectorAll<HTMLElement>('pre[data-line]')
    .forEach((pre) => lineHighlight.highlightLines(pre)?.());
}

/**
 * Prism measures the lines when it highlights the code, but reveal.js hides the other slides, which then have
 * no height: the highlights computed at load are empty. Compute them again when a slide is displayed,
 * or once all slides are laid out in print view.
 */
export function keepLineHighlightsMeasured(deck: RevealApi) {
  const refreshCurrent = () => {
    const slide = deck.getCurrentSlide();
    if (slide) {
      refreshLineHighlights(slide);
    }
  };
  const refreshAll = () => {
    const slides = deck.getSlidesElement();
    if (slides) {
      refreshLineHighlights(slides);
    }
  };
  if (deck.getConfig().view === 'print') {
    deck.on('pdf-ready', refreshAll);
    if (deck.getSlidesElement()?.querySelector('.pdf-page')) {
      refreshAll();
    }
    return;
  }
  deck.on('slidechanged', refreshCurrent);
  refreshCurrent();
}
