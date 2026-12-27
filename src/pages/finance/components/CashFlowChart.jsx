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
import { useSelector } from 'react-redux';
import { selectTheme } from '@store/slices/uiSlice';
import { getPalette } from '@/theme/palette';
import { formatAmount } from '../financeUtils';
import styles from './CashFlowChart.module.scss';

const compactNumber = (value) =>
  Number(value || 0).toLocaleString('ru-RU', { notation: 'compact', maximumFractionDigits: 1 });

const CashFlowChart = ({ points = [], currency, emptyText = 'За период движений не было' }) => {
  const colors = getPalette(useSelector(selectTheme));

  if (points.length === 0) {
    return <p className={styles.empty}>{emptyText}</p>;
  }

  return (
    <div className={styles.chart}>
      <ResponsiveContainer width="100%" height={320}>
        <ComposedChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid stroke={colors.border} vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fill: colors.textMuted, fontSize: 12 }}
            stroke={colors.border}
            minTickGap={12}
          />
          <YAxis
            tick={{ fill: colors.textMuted, fontSize: 12 }}
            stroke={colors.border}
            tickFormatter={compactNumber}
            width={64}
          />
          <Tooltip
            formatter={(value, name) => [formatAmount(value, currency), name]}
            contentStyle={{
              background: colors.bgElevated,
              border: `1px solid ${colors.border}`,
              borderRadius: 8,
              color: colors.textPrimary,
            }}
            labelStyle={{ color: colors.textSecondary }}
            cursor={{ fill: colors.bgMuted, fillOpacity: 0.6 }}
          />
          <Legend wrapperStyle={{ color: colors.textSecondary, fontSize: 12 }} />
          <Bar dataKey="income" name="Приход" fill={colors.success} radius={[4, 4, 0, 0]} />
          <Bar dataKey="expense" name="Расход" fill={colors.danger} radius={[4, 4, 0, 0]} />
          <Line
            type="monotone"
            dataKey="balance"
            name="Остаток"
            stroke={colors.primaryHover}
            strokeWidth={2}
            dot={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
};

export default CashFlowChart;
