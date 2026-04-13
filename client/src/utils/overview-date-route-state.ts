import { format, isValid, parseISO } from 'date-fns';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export interface OverviewDateRange {
  startDate: string;
  endDate: string;
}

export interface OverviewDateRouteState {
  overviewStartDate: string;
  overviewEndDate: string;
}

const isDateString = (value: unknown): value is string => {
  if (typeof value !== 'string' || !DATE_PATTERN.test(value)) {
    return false;
  }

  return isValid(parseISO(value));
};

export const getTodayOverviewDateRange = (): OverviewDateRange => {
  const today = format(new Date(), 'yyyy-MM-dd');

  return {
    startDate: today,
    endDate: today,
  };
};

export const getOverviewDateRangeFromState = (
  state: unknown
): OverviewDateRange | null => {
  if (!state || typeof state !== 'object') {
    return null;
  }

  const candidate = state as Record<string, unknown>;
  const startDate = candidate.overviewStartDate;
  const endDate = candidate.overviewEndDate;

  if (!isDateString(startDate) || !isDateString(endDate)) {
    return null;
  }

  return {
    startDate,
    endDate,
  };
};

export const buildOverviewDateRouteState = (
  dateRange: OverviewDateRange,
  baseState?: unknown
): Record<string, unknown> => {
  const safeBaseState =
    baseState && typeof baseState === 'object'
      ? (baseState as Record<string, unknown>)
      : {};

  return {
    ...safeBaseState,
    overviewStartDate: dateRange.startDate,
    overviewEndDate: dateRange.endDate,
  };
};

export const parseRouteDate = (dateString: string): Date => {
  return parseISO(dateString);
};
