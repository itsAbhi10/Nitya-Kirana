import { Badge } from '@mantine/core';
import { getWaitingBadgeInfo } from '../lib/shop-helpers';

export function WaitingBadge({ submittedAt }: { submittedAt: string | null | undefined }) {
  const info = getWaitingBadgeInfo(submittedAt);
  if (!info) {
    return <span>—</span>;
  }

  return (
    <Badge color={info.color} variant="filled">
      {info.label}
    </Badge>
  );
}
