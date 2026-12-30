import { useEffect } from 'react';
import { labelTables } from '@/utils/stackTables';

// Следит за содержимым рабочей области и проставляет подписи ячеек во всех таблицах
// (в том числе в тех, что появились после загрузки данных).
export const useStackedTables = (ref) => {
  useEffect(() => {
    const root = ref.current;
    if (!root) return undefined;

    let frame = 0;
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => labelTables(root));
    };

    schedule();
    const observer = new MutationObserver(schedule);
    window.addEventListener('resize', schedule);
    observer.observe(root, { childList: true, subtree: true, characterData: true });

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', schedule);
      observer.disconnect();
    };
  }, [ref]);
};
