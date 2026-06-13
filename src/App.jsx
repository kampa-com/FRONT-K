import { useEffect } from 'react';
import { RouterProvider } from 'react-router-dom';
import { router } from '@routes';

function App() {
  useEffect(() => {
    const handleWheel = (event) => {
      const activeElement = document.activeElement;

      if (!(activeElement instanceof HTMLInputElement)) {
        return;
      }

      const isNumericInput =
        activeElement.type === 'number' ||
        activeElement.classList.contains('ant-input-number-input');

      if (!isNumericInput) {
        return;
      }

      const wheelTarget = event.target;
      if (!(wheelTarget instanceof Element) || !wheelTarget.closest('input')) {
        return;
      }

      if (wheelTarget !== activeElement) {
        return;
      }

      activeElement.blur();
    };

    window.addEventListener('wheel', handleWheel, { capture: true, passive: true });

    return () => {
      window.removeEventListener('wheel', handleWheel, { capture: true });
    };
  }, []);

  return <RouterProvider router={router} />;
}

export default App;
