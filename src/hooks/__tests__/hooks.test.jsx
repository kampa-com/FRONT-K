import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useDebounce } from '@hooks/useDebounce';
import { useLocalStorage } from '@hooks/useLocalStorage';

describe('useDebounce', () => {
  it('отдаёт значение только после паузы', () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(({ value }) => useDebounce(value, 300), {
      initialProps: { value: 'а' },
    });

    rerender({ value: 'аб' });
    expect(result.current).toBe('а');

    act(() => vi.advanceTimersByTime(299));
    expect(result.current).toBe('а');

    act(() => vi.advanceTimersByTime(1));
    expect(result.current).toBe('аб');
    vi.useRealTimers();
  });

  it('сбрасывает таймер при быстром вводе — запрос уходит один раз', () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(({ value }) => useDebounce(value, 500), {
      initialProps: { value: '' },
    });

    ['в', 'во', 'вод', 'вода'].forEach((value) => {
      rerender({ value });
      act(() => vi.advanceTimersByTime(100));
    });

    expect(result.current).toBe('');
    act(() => vi.advanceTimersByTime(500));
    expect(result.current).toBe('вода');
    vi.useRealTimers();
  });
});

describe('useLocalStorage', () => {
  it('читает начальное значение и пишет обновления', () => {
    const { result } = renderHook(() => useLocalStorage('filters', { page: 1 }));

    expect(result.current[0]).toEqual({ page: 1 });

    act(() => result.current[1]({ page: 2 }));
    expect(result.current[0]).toEqual({ page: 2 });
    expect(JSON.parse(localStorage.getItem('filters'))).toEqual({ page: 2 });
  });

  it('поддерживает функцию-апдейтер', () => {
    const { result } = renderHook(() => useLocalStorage('counter', 1));

    act(() => result.current[1]((previous) => previous + 1));
    expect(result.current[0]).toBe(2);
  });

  it('возвращает значение по умолчанию при битом JSON', () => {
    localStorage.setItem('broken', '{нет');
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const { result } = renderHook(() => useLocalStorage('broken', 'fallback'));
    expect(result.current[0]).toBe('fallback');
  });
});
