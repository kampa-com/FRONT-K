// Достаёт человекочитаемые сообщения из ошибки RTK Query.
//
// error.data бывает разным:
//   - объект валидации DRF: { field: ['текст'], ... }
//   - строка (например HTML-страница при 500) — её нельзя показывать как есть
//     и тем более перебирать посимвольно (Object.entries по строке даёт буквы).
//   - отсутствует (сеть/timeout).
// Возвращает массив коротких сообщений (минимум одно — fallback).
export const getApiErrorMessages = (error, fallback = 'Произошла ошибка') => {
  const data = error?.data;
  const messages = [];

  if (data && typeof data === 'object' && !Array.isArray(data)) {
    for (const value of Object.values(data)) {
      const text = Array.isArray(value) ? value[0] : value;
      if (typeof text === 'string' && text.trim()) {
        messages.push(text.trim());
      }
    }
  }

  if (messages.length) {
    // Ограничиваем, чтобы одна ошибка не завалила экран тостами.
    return messages.slice(0, 5);
  }

  // Строку показываем, только если это не HTML-страница ошибки сервера.
  if (typeof data === 'string' && data.trim() && !data.trimStart().startsWith('<')) {
    return [data.trim()];
  }

  if (error?.status === 500) {
    return ['Ошибка сервера. Попробуйте позже или обратитесь к администратору.'];
  }

  return [fallback];
};
