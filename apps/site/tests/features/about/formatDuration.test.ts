import { describe, expect, it } from 'vitest';

import { formatDuration } from '~features/about/formatDuration';

const YEAR_PATTERN = /years?/;
const MONTH_PATTERN = /months?/;

describe('formatDuration', () => {
  it('should include years and months for multi-year range', () => {
    const result = formatDuration('2022-01-01', 'en-US', '2023-04-01');
    expect(result).toMatch(YEAR_PATTERN);
    expect(result).toMatch(MONTH_PATTERN);
  });

  it('should return only years when months is zero', () => {
    // Mar 2021 through Feb 2023, both months counted: 24 months.
    const result = formatDuration('2021-03-01', 'en-US', '2023-02-28');
    expect(result).toMatch(YEAR_PATTERN);
    expect(result).not.toMatch(MONTH_PATTERN);
  });

  it('should return only months for sub-year range', () => {
    const result = formatDuration('2023-06-01', 'en-US', '2023-09-01');
    expect(result).not.toMatch(YEAR_PATTERN);
    expect(result).toMatch(MONTH_PATTERN);
  });

  it('should use today when endAt is not provided', () => {
    const result = formatDuration('2020-01-01', 'en-US');
    expect(result).toMatch(
      new RegExp(`${YEAR_PATTERN.source}|${MONTH_PATTERN.source}`),
    );
  });

  it('should count months as stored when the browser is behind UTC', () => {
    const originalTz = process.env.TZ;
    process.env.TZ = 'America/Sao_Paulo';
    try {
      // Locally the start is 30 Sep 2024, which would add a month.
      const result = formatDuration(
        '2024-10-01T00:00:00.000Z',
        'en-US',
        '2025-09-15T00:00:00.000Z',
      );
      expect(result).toBe('1 year');
    } finally {
      process.env.TZ = originalTz;
    }
  });

  it('should count both the start and the end month, like LinkedIn', () => {
    const result = formatDuration('2024-10-01', 'en-US', '2026-05-31');
    expect(result).toBe('1 year 8 months');
  });

  it('should return minimum of 1 month when duration rounds to zero', () => {
    const result = formatDuration('2023-01-15', 'en-US', '2023-01-20');
    expect(result).toMatch(MONTH_PATTERN);
  });
});
