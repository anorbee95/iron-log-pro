import { formatDate, formatDuration, formatKg, formatLongDay, formatNumber, parseDecimal, toLocalDate, weekOf } from './format';

describe('Hungarian formatting', () => {
  it('uses decimal comma and space grouping', () => {
    expect(formatNumber(1234.5)).toBe('1\u00a0234,5');
    expect(formatKg(72.5)).toBe('72,5\u00a0kg');
    expect(formatNumber(70)).toBe('70');
  });

  it('formats dates in Hungarian order', () => {
    const d = new Date('2026-12-21T10:00:00Z');
    expect(formatDate(d)).toBe('2026. 12. 21.');
    expect(formatLongDay(d)).toBe('december 21., hétfő');
  });

  it('derives the local Budapest date across midnight', () => {
    expect(toLocalDate(new Date('2026-12-21T23:30:00Z'))).toBe('2026-12-22');
    expect(toLocalDate(new Date('2026-07-01T21:59:00Z'))).toBe('2026-07-01');
    expect(toLocalDate(new Date('2026-07-01T22:00:00Z'))).toBe('2026-07-02');
  });

  it('formats durations', () => {
    expect(formatDuration(150)).toBe('2:30');
    expect(formatDuration(3725)).toBe('1:02:05');
    expect(formatDuration(-4)).toBe('0:00');
  });

  it('builds a Monday-first week', () => {
    const w = weekOf('2026-12-24');
    expect(w[0]).toEqual({ date: '2026-12-21', weekday: 'H', dayOfMonth: 21 });
    expect(w[6]?.date).toBe('2026-12-27');
    expect(weekOf('2026-12-21')[0]?.date).toBe('2026-12-21');
    expect(weekOf('2027-01-03')[0]?.date).toBe('2026-12-28');
  });
});

describe('parseDecimal', () => {
  it.each([
    ['72,5', 72.5], ['72.5', 72.5], [' 1 234,5 ', 1234.5], ['1\u00a0234', 1234], ['0', 0], [',5', 0.5], ['-2,5', -2.5], ['80,', 80],
  ])('parses %j', (input, expected) => {
    expect(parseDecimal(input)).toBe(expected);
  });

  it.each(['', '   ', 'abc', '1,2,3', '7O', '1e3', '--1', '1.2.3'])('rejects %j', (input) => {
    expect(parseDecimal(input)).toBeNull();
  });
});
