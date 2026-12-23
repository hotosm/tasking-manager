import CalendarHeatmap from 'react-calendar-heatmap';
import { Tooltip } from 'react-tooltip';
import { FormattedMessage, useIntl } from 'react-intl';
import PropTypes from 'prop-types';
import { parseISO, setHours, subDays } from 'date-fns';

import messages from './messages';

const LEGEND_INDEXES = [30, 50, 70, 100];

// Contribution grid switch options
export const OPTION_SWIPES = 'swipes';
export const OPTION_CONTRIBUTORS = 'contributors';

const DEFAULT_CELL_COLOR = 'fill-tan';

const toCalendarDate = (dateString) => setHours(parseISO(dateString), 12);

const getGridCellFillStyle = (min, max) => {
  const range = min / max;

  if (min <= 0) {
    return DEFAULT_CELL_COLOR;
  }

  if (range < 0.25) {
    return 'fill-red o-30';
  }

  if (range < 0.5) {
    return 'fill-red o-50';
  }

  if (range < 0.75) {
    return 'fill-red o-70';
  }

  if (range <= 1) {
    return 'fill-red o-100';
  }
};

const Legend = () => {
  const legendFontStyle = 'ph2 f7 blue-grey ttc';

  return (
    <div className="nt4-ns w-100 tr fr flex items-center justify-end">
      <span className={legendFontStyle}>
        <FormattedMessage {...messages.contributionsGridLegendLess} />
      </span>
      <div className={`dib h1 w1 bg-tan`}></div>
      {LEGEND_INDEXES.map((i) => (
        <div key={i} className={`dib h1 w1 bg-red o-${i}`}></div>
      ))}
      <span className={legendFontStyle}>
        <FormattedMessage {...messages.contributionsGridLegendMore} />
      </span>
    </div>
  );
};

export const ContributionsGrid = ({
  contributionsByDate = [],
  contributorsByDate = [],
  startDate,
  endDate,
  metricType = OPTION_SWIPES,
  onMetricTypeChange,
}) => {
  const intl = useIntl();

  const gridData = (metricType === OPTION_SWIPES ? contributionsByDate : contributorsByDate).map(
    (item) => ({
      date: toCalendarDate(item.taskDate),
      taskDate: item.taskDate,
      count: (metricType === OPTION_SWIPES ? item.totalcontributions : item.totalContributors) || 0,
    }),
  );

  const getTooltipContent = (value) => {
    if (metricType === OPTION_CONTRIBUTORS) {
      if (!value.count) return intl.formatMessage(messages.contributorsGridEmpty);
      return intl.formatMessage(messages.contributorsGridTooltip, {
        count: value.count,
        date: value.taskDate,
      });
    }

    if (!value.count) return intl.formatMessage(messages.contributionsGridEmpty);
    return intl.formatMessage(messages.swipesGridTooltip, {
      count: value.count,
      date: value.taskDate,
    });
  };

  const countValues = gridData.map((contribution) => contribution.count);
  const maxValue = Math.max(...countValues);

  const endDateYear = endDate.split('-')[0];
  const lastDayOfYear = new Date(endDateYear, 11, 31);
  const dayBeforeStart = subDays(toCalendarDate(startDate), 1);

  return (
    <div>
      <div className="flex items-center justify-between mb4 flex-wrap gap-1">
        <h3 className="f2 fw6 ttu barlow-condensed blue-dark mt0 pt2 mb0">
          <FormattedMessage {...messages.contributions} />
        </h3>
        <div className="flex justify-end flex-grow-1">
          <button
            className={`ph4 pv2 ba b--black-20 pointer br2 br--left ${
              metricType === OPTION_SWIPES ? 'bg-blue-grey white' : 'bg-white hover-bg-near-white'
            }`}
            onClick={() => onMetricTypeChange(OPTION_SWIPES)}
          >
            <FormattedMessage {...messages.contributionsGridSwipesOption} />
          </button>
          <button
            className={`ph4 pv2 ba b--black-20 pointer br2 br--right ${
              metricType === OPTION_CONTRIBUTORS
                ? 'bg-blue-grey white'
                : 'bg-white hover-bg-near-white'
            }`}
            onClick={() => onMetricTypeChange(OPTION_CONTRIBUTORS)}
          >
            <FormattedMessage {...messages.contributionsGridContributorsOption} />
          </button>
        </div>
      </div>

      <div className="bg-white pv4 pr4 shadow-6" style={{ fontSize: '1rem' }}>
        <CalendarHeatmap
          startDate={dayBeforeStart}
          endDate={lastDayOfYear}
          values={gridData}
          classForValue={(value) => {
            if (!value || !value.count) return DEFAULT_CELL_COLOR;
            return getGridCellFillStyle(value.count, maxValue);
          }}
          showWeekdayLabels={true}
          tooltipDataAttrs={(value) => ({
            'data-tooltip-float': true,
            'data-tooltip-content': getTooltipContent(value),
            'data-tooltip-id': 'partnerMapswipeContributionsGridTooltip',
          })}
        />
        <Tooltip id="partnerMapswipeContributionsGridTooltip" />
        <Legend />
      </div>
    </div>
  );
};

ContributionsGrid.propTypes = {
  contributionsByDate: PropTypes.arrayOf(
    PropTypes.shape({
      taskDate: PropTypes.string,
      totalcontributions: PropTypes.number,
    }),
  ),
  contributorsByDate: PropTypes.arrayOf(
    PropTypes.shape({
      taskDate: PropTypes.string,
      totalContributors: PropTypes.number,
    }),
  ),
  startDate: PropTypes.string,
  endDate: PropTypes.string,
  metricType: PropTypes.oneOf([OPTION_SWIPES, OPTION_CONTRIBUTORS]),
  onMetricTypeChange: PropTypes.func.isRequired,
};
