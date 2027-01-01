import { useEffect } from 'react';
import type { RevealApi } from 'reveal.js';
import type { SlideIndices, UserMode } from '../../shared/types';
import type { AppSocket } from './useSocket';

const SHARED_EVENTS = ['slidechanged', 'fragmentshown', 'fragmenthidden'];

/**
 * The presenter shares the current slide and its visible fragments, spectators following the presenter
 * see the same thing
 */
export function useSlideSync(
  deck: RevealApi | null,
  socket: AppSocket,
  mode: UserMode,
  follow: boolean,
) {
  useEffect(() => {
    if (!deck || mode !== 'presenter' || deck.getConfig().view === 'print') {
      return;
    }

    const shareSlide = () => {
      const { h, v, f } = deck.getIndices();
      socket.emit('slidechanged', { h, v, f });
    };

    shareSlide(); // Spectators immediately go to the presenter's slide
    SHARED_EVENTS.forEach((event) => deck.on(event, shareSlide));
    return () => SHARED_EVENTS.forEach((event) => deck.off(event, shareSlide));
  }, [deck, socket, mode]);

  useEffect(() => {
    if (!deck || mode !== 'spectator' || !follow || deck.getConfig().view === 'print') {
      return;
    }

    let active = true;
    const goToSlide = (indices: SlideIndices | null) => {
      if (active && indices) {
        deck.slide(indices.h, indices.v, indices.f);
      }
    };

    socket.on('slidechanged', goToSlide);
    socket.emit('currentslide', goToSlide); // Don't wait for the presenter's next slide
    return () => {
      active = false;
      socket.off('slidechanged', goToSlide);
    };
  }, [deck, socket, mode, follow]);
}
