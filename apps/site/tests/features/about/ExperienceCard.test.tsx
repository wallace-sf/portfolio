/**
 * @vitest-environment jsdom
 */
import { render, screen } from '@testing-library/react';

import { ExperienceCard } from '~features/about/ExperiencesSection/ExperienceCard';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => 'en-US',
}));

vi.mock('@repo/utils/hooks', () => ({
  useBreakpoint: () => true,
}));

const ORIGINAL_TZ = process.env.TZ;

beforeAll(() => {
  // A negative UTC offset: midnight UTC on the 1st is still the previous month here.
  process.env.TZ = 'America/Sao_Paulo';
});

afterAll(() => {
  process.env.TZ = ORIGINAL_TZ;
});

describe('about/ExperienceCard', () => {
  it('should show the start and end months as stored when the browser is behind UTC', () => {
    render(
      <ExperienceCard
        id="1"
        company="Acme Corp"
        position="Frontend Engineer"
        location="São Paulo"
        employmentType="FULL_TIME"
        locationType="REMOTE"
        startAt="2024-10-01T00:00:00.000Z"
        endAt="2026-05-01T00:00:00.000Z"
        skills={[]}
      />,
    );

    expect(screen.getByText(/Oct 2024 - May 2026/)).toBeInTheDocument();
  });
});
