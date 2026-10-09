// Приложение КАМПА для Windows: установщик и файл версии лежат на том же сервере (nginx /download/).

export const DESKTOP_DOWNLOAD_URL = '/download/KAMPA-Setup.exe';
export const DESKTOP_LATEST_URL = '/download/latest.yml';

// Сайт открыт внутри приложения: его preload выставляет window.kampaDesktop.
export const isDesktopApp = () => Boolean(typeof window !== 'undefined' && window.kampaDesktop?.isDesktop);

const unquote = (value) => value.trim().replace(/^['"]|['"]$/g, '');

// latest.yml от electron-builder: берём версию, дату и размер установщика.
export const parseLatestYml = (text) => {
  const source = String(text || '');
  const version = /^version:\s*(.+)$/m.exec(source)?.[1];
  if (!version) return null;

  const size = Number(/^\s+size:\s*(\d+)/m.exec(source)?.[1]) || null;
  const date = /^releaseDate:\s*(.+)$/m.exec(source)?.[1];

  return {
    version: unquote(version),
    size,
    releaseDate: date ? unquote(date) : null,
  };
};

export const formatFileSize = (bytes) => {
  if (!bytes) return '';
  const megabytes = bytes / (1024 * 1024);
  return `${Math.round(megabytes)} МБ`;
};

export const fetchDesktopRelease = async (fetchImpl = fetch) => {
  const response = await fetchImpl(DESKTOP_LATEST_URL, { cache: 'no-store' });
  if (!response.ok) throw new Error(`Сервер ответил ${response.status}`);
  const release = parseLatestYml(await response.text());
  if (!release) throw new Error('Не удалось прочитать версию приложения');
  return release;
};
