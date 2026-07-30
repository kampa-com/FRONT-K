import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { THEME_COLORS } from '@/constants';
import { formatAmount } from '../financeUtils';
import styles from './CashFlowChart.module.scss';

const compactNumber = (value) =>
  Number(value || 0).toLocaleString('ru-RU', { notation: 'compact', maximumFractionDigits: 1 });

const CashFlowChart = ({ points = [], currency, emptyText = 'За период движений не было' }) => {
  if (points.length === 0) {
    return <p className={styles.empty}>{emptyText}</p>;
  }

  return (
    <div className={styles.chart}>
      <ResponsiveContainer width="100%" height={320}>
        <ComposedChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid stroke={THEME_COLORS.border} vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fill: THEME_COLORS.textMuted, fontSize: 12 }}
            stroke={THEME_COLORS.border}
            minTickGap={12}
          />
          <YAxis
            tick={{ fill: THEME_COLORS.textMuted, fontSize: 12 }}
            stroke={THEME_COLORS.border}
            tickFormatter={compactNumber}
            width={64}
          />
          <Tooltip
            formatter={(value, name) => [formatAmount(value, currency), name]}
            contentStyle={{
              background: THEME_COLORS.bgElevated,
              border: `1px solid ${THEME_COLORS.border}`,
              borderRadius: 8,
              color: THEME_COLORS.textPrimary,
            }}
            labelStyle={{ color: THEME_COLORS.textSecondary }}
            cursor={{ fill: 'rgba(42, 46, 51, 0.4)' }}
          />
          <Legend wrapperStyle={{ color: THEME_COLORS.textSecondary, fontSize: 12 }} />
          <Bar dataKey="income" name="Приход" fill={THEME_COLORS.success} radius={[4, 4, 0, 0]} />
          <Bar dataKey="expense" name="Расход" fill={THEME_COLORS.danger} radius={[4, 4, 0, 0]} />
          <Line
            type="monotone"
            dataKey="balance"
            name="Остаток"
            stroke={THEME_COLORS.primaryHover}
            strokeWidth={2}
            dot={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
};

export default CashFlowChart;
