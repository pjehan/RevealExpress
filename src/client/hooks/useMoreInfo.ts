import { useEffect } from 'react';
import type { RevealApi } from 'reveal.js';
import { refreshLineHighlights } from '../lineHighlight';

/** Written in the language of the slides (`lang` option), like the content they introduce */
const LABELS = {
  fr: { open: 'En savoir plus', close: 'Fermer' },
  en: { open: 'Learn more', close: 'Close' },
};

/**
 * Optional content written in slides as <dialog class="more-info" data-title="...">: a button is
 * displayed in the corner of the screen when the current slide has some. Opening it is local: it is
 * not shared with the audience.
 */
export function useMoreInfo(deck: RevealApi | null) {
  useEffect(() => {
    const slides = deck?.getSlidesElement();
    if (!deck || !slides) {
      return;
    }

    const labels = document.documentElement.lang.startsWith('fr') ? LABELS.fr : LABELS.en;

    // Never keep the dialogs: reveal.js creates the slides again when entering or leaving its scroll
    // view (e.g. when a phone is rotated)
    const findDialogs = (root: ParentNode | null | undefined, selector = 'dialog.more-info') => [
      ...(root?.querySelectorAll<HTMLDialogElement>(selector) ?? []),
    ];
    const findOpenDialogs = () => findDialogs(slides, 'dialog.more-info[open]');

    // Outside the slides: neither scaled nor moved with them, and never on top of their content
    const buttons = document.createElement('div');
    buttons.classList.add('more-info-buttons');
    deck.getRevealElement()?.appendChild(buttons);

    const update = () => {
      findOpenDialogs().forEach((dialog) => dialog.close());

      buttons.replaceChildren(
        ...findDialogs(deck.getCurrentSlide()).map((dialog, index, { length }) => {
          const button = document.createElement('button');
          button.type = 'button';
          button.setAttribute('aria-haspopup', 'dialog');
          // Titles are only needed to tell several dialogs apart
          button.textContent = (length > 1 && dialog.dataset.title) || labels.open;
          button.addEventListener('click', () => {
            const currentDialog = findDialogs(deck.getCurrentSlide())[index];
            if (currentDialog) {
              openDialog(currentDialog, labels);
            }
          });
          return button;
        }),
      );
    };

    // reveal.js listens to the keys on the document: while a dialog is open, arrows must scroll it
    // and Escape must only close it. The focus may be on the body, hence not listening on the dialog.
    const keepKeys = (event: KeyboardEvent) => {
      if (findOpenDialogs().length > 0) {
        event.stopPropagation();
      }
    };

    update();
    deck.on('slidechanged', update);
    document.documentElement.addEventListener('keydown', keepKeys);
    return () => {
      deck.off('slidechanged', update);
      document.documentElement.removeEventListener('keydown', keepKeys);
      findOpenDialogs().forEach((dialog) => dialog.close());
      buttons.remove();
    };
  }, [deck]);
}

function openDialog(dialog: HTMLDialogElement, labels: { open: string; close: string }) {
  const title = dialog.dataset.title || labels.open;
  dialog.setAttribute('aria-label', title);
  dialog.setAttribute('closedby', 'any'); // Click outside to close, in browsers supporting it
  dialog.setAttribute('data-prevent-swipe', ''); // reveal.js: scrolling must not change the slide

  dialog.querySelector(':scope > .more-info-header')?.remove();
  const header = document.createElement('div');
  header.classList.add('more-info-header');
  const heading = document.createElement('strong');
  heading.textContent = title;
  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = '×';
  close.setAttribute('aria-label', labels.close);
  close.addEventListener('click', () => dialog.close());
  header.append(heading, close);
  dialog.prepend(header);

  dialog.showModal();
  dialog.scrollTop = 0;
  refreshLineHighlights(dialog); // Nothing can be measured while the dialog is closed
}
