import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';

import { IntlProviders } from '../../../utils/testWithIntl';
import { ContributionsGrid, OPTION_SWIPES } from '../contributionsGrid';

const contributionsByDate = [
  { taskDate: '2026-01-05', totalcontributions: 120 },
  { taskDate: '2026-01-06', totalcontributions: 45 },
];

const contributorsByDate = [
  { taskDate: '2026-01-05', totalContributors: 3 },
  { taskDate: '2026-01-06', totalContributors: 1 },
];

const tooltipCell = (container, content) =>
  container.querySelector(`[data-tooltip-content="${content}"]`);

const GridWithMetricState = (props) => {
  const [metricType, setMetricType] = useState(OPTION_SWIPES);
  return (
    <ContributionsGrid {...props} metricType={metricType} onMetricTypeChange={setMetricType} />
  );
};

describe('ContributionsGrid', () => {
  const setup = (contributions = contributionsByDate, contributors = contributorsByDate) =>
    render(
      <IntlProviders>
        <GridWithMetricState
          startDate="2026-01-01"
          endDate="2026-01-31"
          contributionsByDate={contributions}
          contributorsByDate={contributors}
        />
      </IntlProviders>,
    );

  it('should shows switch buttons', () => {
    setup();
    expect(screen.getByRole('button', { name: 'Swipes' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Contributors' })).toBeInTheDocument();
  });

  it('shows swipes per day by default', () => {
    const { container } = setup();

    expect(screen.getByRole('button', { name: 'Swipes' })).toHaveClass('bg-blue-grey');
    expect(screen.getByRole('button', { name: 'Contributors' })).toHaveClass('bg-white');
    expect(tooltipCell(container, '120 swipes on 2026-01-05')).toHaveClass('fill-red', 'o-100');
    expect(tooltipCell(container, '45 swipes on 2026-01-06')).toBeInTheDocument();
    expect(tooltipCell(container, 'No swipes')).toBeInTheDocument();
    expect(tooltipCell(container, '3 contributors on 2026-01-05')).not.toBeInTheDocument();
  });

  it('switches to contributors per day', async () => {
    const user = userEvent.setup();
    const { container } = setup();

    await user.click(screen.getByRole('button', { name: 'Contributors' }));

    expect(screen.getByRole('button', { name: 'Contributors' })).toHaveClass('bg-blue-grey');
    expect(tooltipCell(container, '3 contributors on 2026-01-05')).toHaveClass('fill-red', 'o-100');
    expect(tooltipCell(container, '1 contributor on 2026-01-06')).toHaveClass('fill-red', 'o-50');
    expect(tooltipCell(container, 'No contributors')).toBeInTheDocument();
    expect(tooltipCell(container, '120 swipes on 2026-01-05')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Swipes' }));
    expect(tooltipCell(container, '120 swipes on 2026-01-05')).toBeInTheDocument();
  });

  it('should shows empty grid cells without color defects', async () => {
    const user = userEvent.setup();
    const { container } = setup(
      [],
      [
        { totalContributors: NaN, taskDate: '2026-12-23' },
        { totalContributors: undefined, taskDate: '2026-12-24' },
      ],
    );

    await user.click(screen.getByRole('button', { name: 'Contributors' }));

    expect(tooltipCell(container, 'NaN contributors on 2026-12-23')).not.toBeInTheDocument();
    expect(tooltipCell(container, 'undefined contributors on 2026-12-24')).not.toBeInTheDocument();
    expect(tooltipCell(container, 'No contributors')).toHaveClass('fill-tan');
  });

  it('shows zero-count days as empty, not as activity', async () => {
    const user = userEvent.setup();
    const { container } = setup(
      [
        { taskDate: '2026-01-05', totalcontributions: 3 },
        { taskDate: '2026-01-06', totalcontributions: 0 },
      ],
      [
        { taskDate: '2026-01-05', totalContributors: 3 },
        { taskDate: '2026-01-06', totalContributors: 0 },
      ],
    );

    const emptySwipeCells = container.querySelectorAll('[data-tooltip-content="No swipes"]');
    expect(emptySwipeCells.length).toBeGreaterThan(0);
    emptySwipeCells.forEach((cell) => expect(cell).toHaveClass('fill-tan'));

    await user.click(screen.getByRole('button', { name: 'Contributors' }));

    const emptyContributorCells = container.querySelectorAll(
      '[data-tooltip-content="No contributors"]',
    );
    expect(emptyContributorCells.length).toBeGreaterThan(0);
    emptyContributorCells.forEach((cell) => expect(cell).toHaveClass('fill-tan'));
  });

  it('draws the first day of the range', () => {
    const { container } = setup([{ taskDate: '2026-01-01', totalcontributions: 1 }], []);
    expect(tooltipCell(container, '1 swipe on 2026-01-01')).toHaveClass('fill-red', 'o-100');
  });

  describe('cell positions', () => {
    const cellPosition = (container, content) =>
      Array.from(container.querySelectorAll('rect')).indexOf(tooltipCell(container, content));

    const weekdayRow = (container, content) =>
      Number(tooltipCell(container, content).getAttribute('y')) / 11;

    it('starts the grid on the first day of the range', () => {
      const { container } = setup([{ taskDate: '2026-01-01', totalcontributions: 1 }], []);
      expect(cellPosition(container, '1 swipe on 2026-01-01')).toBe(0);
      expect(weekdayRow(container, '1 swipe on 2026-01-01')).toBe(4);
    });

    it('places each value on its own day', () => {
      const { container } = setup();
      expect(cellPosition(container, '120 swipes on 2026-01-05')).toBe(4);
      expect(cellPosition(container, '45 swipes on 2026-01-06')).toBe(5);
      expect(weekdayRow(container, '120 swipes on 2026-01-05')).toBe(1);
      expect(weekdayRow(container, '45 swipes on 2026-01-06')).toBe(2);
    });

    it('places values correctly across the daylight saving change', () => {
      const { container } = setup(
        [
          { taskDate: '2026-03-08', totalcontributions: 2 },
          { taskDate: '2026-03-09', totalcontributions: 1 },
        ],
        [],
      );
      expect(cellPosition(container, '2 swipes on 2026-03-08')).toBe(66);
      expect(cellPosition(container, '1 swipe on 2026-03-09')).toBe(67);
      expect(weekdayRow(container, '2 swipes on 2026-03-08')).toBe(0);
      expect(weekdayRow(container, '1 swipe on 2026-03-09')).toBe(1);
    });
  });
});
