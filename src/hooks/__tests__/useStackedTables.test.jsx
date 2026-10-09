import { useRef } from 'react';
import { describe, expect, it } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import { useStackedTables } from '../useStackedTables';

const Page = ({ rows }) => {
  const ref = useRef(null);
  useStackedTables(ref);

  return (
    <main ref={ref}>
      <table>
        <thead>
          <tr>
            <th>Название</th>
            <th>Адрес</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row}>
              <td>{row}</td>
              <td>Бишкек</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
};

describe('useStackedTables', () => {
  it('подписывает ячейки, в том числе строки, пришедшие после загрузки данных', async () => {
    const { container, rerender } = render(<Page rows={[]} />);
    rerender(<Page rows={['Склад 1', 'Склад 2']} />);

    await waitFor(() => {
      const labels = [...container.querySelectorAll('td')].map((cell) => cell.dataset.label);
      expect(labels).toEqual(['Название', 'Адрес', 'Название', 'Адрес']);
    });
    expect(container.querySelector('table')).toHaveAttribute('data-stack');
  });
});
