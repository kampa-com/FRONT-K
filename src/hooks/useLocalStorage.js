import { useCallback, useState } from 'react';

export const useLocalStorage = (key, initialValue) => {
  const [storedValue, setStoredValue] = useState(() => {
    try {
      const item = window.localStorage.getItem(key);
      return item ? JSON.parse(item) : initialValue;
    } catch (error) {
      console.error(error);
      return initialValue;
    }
  });

  // Функциональный апдейт обязан считать от актуального состояния: замыкание на
  // storedValue теряло промежуточные значения, и два setValue((n) => n + 1)
  // подряд давали 1 вместо 2.
  const setValue = useCallback(
    (value) => {
      setStoredValue((previous) => {
        const valueToStore = value instanceof Function ? value(previous) : value;
        try {
          window.localStorage.setItem(key, JSON.stringify(valueToStore));
        } catch (error) {
          console.error(error);
        }
        return valueToStore;
      });
    },
    [key]
  );

  return [storedValue, setValue];
};
