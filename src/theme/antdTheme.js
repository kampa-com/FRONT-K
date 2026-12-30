import { theme } from 'antd';
import { getPalette, normalizeTheme } from './palette';

// Кнопки — синий «Надёжный» (палитра №1). В тёмной теме заливка насыщенная,
// а ссылки светлее (p.primary): белый текст на кнопке ≥ 5:1 в обеих темах.
const BUTTON_FILL = {
  light: { base: '#1d4ed8', hover: '#1e40af', active: '#1e3a8a' },
  dark: { base: '#2563eb', hover: '#1d4ed8', active: '#1e40af' },
};

const LIGHT_STATUS_FILLS = {
  colorSuccessBg: '#e4f3ec',
  colorSuccessBorder: '#9dcfb9',
  colorErrorBg: '#fbeaeb',
  colorErrorBorder: '#eab3b7',
  colorWarningBg: '#fbf1dc',
  colorWarningBorder: '#e6cc95',
  colorInfoBg: '#e5eef9',
  colorInfoBorder: '#aec8e8',
};

// Телефон: плотные кнопки, карточки, окна и формы. Отступы и шрифты своих
// стилей для той же ширины — в assets/styles/sizes.scss.
const COMPACT = {
  token: { controlHeight: 36, controlHeightLG: 42, controlHeightSM: 28, fontSizeHeading5: 15 },
  components: {
    Button: { controlHeight: 36, controlHeightLG: 42, paddingInline: 12, paddingInlineLG: 16 },
    Segmented: { controlHeight: 34 },
    Card: { paddingLG: 12, headerFontSize: 15, headerHeight: 40 },
    Form: { itemMarginBottom: 10, labelFontSize: 12, verticalLabelPadding: '0 0 3px' },
    Modal: { titleFontSize: 16 },
    Tabs: { horizontalItemPadding: '8px 0', titleFontSize: 14 },
    Statistic: { titleFontSize: 12, contentFontSize: 18 },
    Descriptions: { itemPaddingBottom: 6 },
    Empty: { controlHeightLG: 28 },
  },
};

const withCompact = ({ algorithm, token, components }) => ({
  algorithm,
  token: { ...token, ...COMPACT.token },
  components: Object.keys({ ...components, ...COMPACT.components }).reduce(
    (result, name) => ({ ...result, [name]: { ...components[name], ...COMPACT.components[name] } }),
    {}
  ),
});

const buildTheme = (mode) => {
  const p = getPalette(mode);
  const isDark = mode === 'dark';
  const fill = BUTTON_FILL[mode];

  return {
    algorithm: isDark ? theme.darkAlgorithm : theme.defaultAlgorithm,
    token: {
      colorPrimary: p.primary,
      colorInfo: p.info,
      colorLink: p.primary,
      colorLinkHover: p.primaryHover,
      colorSuccess: p.success,
      colorWarning: p.warning,
      colorError: p.danger,
      // Из тёмных базовых цветов antd выводит грязные подложки тегов и
      // уведомлений — в светлой теме задаём их сами (те же, что *-bg в SCSS).
      ...(isDark ? {} : LIGHT_STATUS_FILLS),
      colorBgBase: isDark ? p.bgBody : p.bgCard,
      colorTextBase: p.textPrimary,
      colorTextPlaceholder: p.textMuted,
      colorBgLayout: p.bgBody,
      colorBgContainer: p.bgCard,
      colorBgElevated: p.bgElevated,
      colorBorder: isDark ? p.border : p.borderStrong,
      colorBorderSecondary: p.border,
      borderRadius: 10,
      borderRadiusLG: 14,
      borderRadiusSM: 6,
      fontSize: 14,
      fontFamily:
        "'Inter Variable', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Helvetica Neue', sans-serif",
      // Анимации короткие: касса должна ощущаться мгновенной, а не «плавной».
      motionDurationMid: '0.18s',
      motionDurationSlow: '0.2s',
      controlHeight: 40,
    },
    components: {
      Button: {
        colorPrimary: fill.base,
        colorPrimaryHover: fill.hover,
        colorPrimaryActive: fill.active,
        colorPrimaryBorder: fill.hover,
        primaryShadow: 'none',
        // Обычная кнопка должна читаться как кнопка, а не сливаться с карточкой.
        defaultBg: isDark ? p.bgMuted : p.bgCard,
        defaultColor: p.textPrimary,
        defaultBorderColor: isDark ? '#3a3f46' : p.borderStrong,
        defaultHoverBg: isDark ? p.border : p.bgMuted,
        // Не чистый белый: на Carbon Black он бьёт по глазам.
        defaultHoverColor: isDark ? '#f2eee7' : p.textPrimary,
        defaultHoverBorderColor: isDark ? p.borderStrong : '#8d99a6',
        defaultShadow: 'none',
        fontWeight: 500,
        controlHeight: 40,
        controlHeightLG: 48,
        paddingInline: 18,
        paddingInlineLG: 28,
      },
      Table: {
        headerBg: isDark ? p.bgElevated : '#eff2f5',
        headerColor: p.textSecondary,
        rowHoverBg: isDark ? p.bgMuted : '#f7f9fb',
      },
      Segmented: {
        // Те же значения, что --tint и --tint-text в themes.scss.
        itemSelectedBg: isDark ? 'rgba(122, 162, 255, 0.18)' : 'rgba(29, 78, 216, 0.15)',
        itemSelectedColor: isDark ? '#b9ccff' : '#1e40af',
        itemColor: p.textSecondary,
        itemHoverBg: isDark ? p.bgMuted : '#dfe5ea',
        trackBg: isDark ? p.bgCard : p.bgMuted,
        controlHeight: 40,
      },
      // Высоту полей задаём только общим token.controlHeight выше.
      // Переопределять её для Input/Select нельзя: у составных полей
      // (Input.Search, поля с кнопкой) внутренняя часть перестаёт совпадать
      // с обёрткой и вылезает за рамку.
      // Карточка — основная поверхность приложения. Заголовок спокойный:
      // иерархию держат суммы и кнопки, а не подписи к блокам.
      Card: {
        paddingLG: 24,
        headerFontSize: 17,
        headerHeight: 56,
        headerBg: 'transparent',
        colorBorderSecondary: p.border,
        boxShadowTertiary: isDark ? '0 4px 16px -4px rgba(0, 0, 0, 0.5)' : 'none',
      },
      Modal: { borderRadiusLG: 14 },
    },
  };
};

const THEMES = { light: buildTheme('light'), dark: buildTheme('dark') };

const COMPACT_THEMES = { light: withCompact(THEMES.light), dark: withCompact(THEMES.dark) };

export const getAntdTheme = (mode, isCompact = false) =>
  (isCompact ? COMPACT_THEMES : THEMES)[normalizeTheme(mode)];
