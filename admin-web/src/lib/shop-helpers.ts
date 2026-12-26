import dayjs from 'dayjs';
import timezone from 'dayjs/plugin/timezone';
import utc from 'dayjs/plugin/utc';

dayjs.extend(utc);
dayjs.extend(timezone);

export const INDIA_TZ = 'Asia/Kolkata';

export function getTodayInIndia(): string {
  return dayjs().tz(INDIA_TZ).format('YYYY-MM-DD');
}

export function isDateExpiredInIndia(
  dateStr: string | null | undefined,
  todayIndia = getTodayInIndia(),
): boolean {
  if (!dateStr) {
    return false;
  }
  const normalized = dateStr.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(normalized)) {
    return false;
  }
  return normalized < todayIndia;
}

export interface WaitingBadgeInfo {
  label: string;
  color: 'gray' | 'orange' | 'red';
  hours: number;
}

export function getWaitingBadgeInfo(
  submittedAt: string | null | undefined,
  nowMs = Date.now(),
): WaitingBadgeInfo | null {
  if (!submittedAt) {
    return null;
  }
  const submittedMs = new Date(submittedAt).getTime();
  if (Number.isNaN(submittedMs)) {
    return null;
  }

  const diffMs = Math.max(0, nowMs - submittedMs);
  const totalMinutes = Math.floor(diffMs / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const days = Math.floor(hours / 24);

  let label: string;
  if (days >= 1) {
    const remHours = hours % 24;
    label = remHours > 0 ? `${days}d ${remHours}h` : `${days}d`;
  } else if (hours >= 1) {
    label = `${hours}h`;
  } else {
    label = `${Math.max(1, totalMinutes)}m`;
  }

  let color: WaitingBadgeInfo['color'] = 'gray';
  if (hours >= 72) {
    color = 'red';
  } else if (hours >= 24) {
    color = 'orange';
  }

  return { label, color, hours };
}
