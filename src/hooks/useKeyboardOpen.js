import { useEffect, useState } from 'react';

// Экранная клавиатура съедает не меньше трети экрана, панель браузера — до ~120px.
const KEYBOARD_MIN_HEIGHT = 160;

/** Открыта ли экранная клавиатура: видимая область стала заметно ниже обычной. */
export const useKeyboardOpen = () => {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return undefined;

    let width = viewport.width;
    let fullHeight = viewport.height;

    const handleResize = () => {
      // При щипковом увеличении область тоже уменьшается, но клавиатуры нет.
      if (viewport.scale > 1.01) return;
      // Поворот экрана: старая высота больше не годится.
      if (Math.abs(viewport.width - width) > 1) {
        width = viewport.width;
        fullHeight = viewport.height;
      }
      fullHeight = Math.max(fullHeight, viewport.height);
      setOpen(fullHeight - viewport.height > KEYBOARD_MIN_HEIGHT);
    };

    viewport.addEventListener('resize', handleResize);
    return () => viewport.removeEventListener('resize', handleResize);
  }, []);

  return open;
};
