import { Badge } from '@mantine/core';
import { SHOP_STATUS_LABELS, type ShopStatusValue } from '../lib/constants';

const STATUS_COLORS: Record<ShopStatusValue, string> = {
  PENDING_DOCUMENTS: 'gray',
  PENDING_REVIEW: 'yellow',
  APPROVED: 'green',
  REJECTED: 'red',
  SUSPENDED: 'orange',
};

export function StatusBadge({ status }: { status: ShopStatusValue }) {
  return (
    <Badge color={STATUS_COLORS[status]} variant="light">
      {SHOP_STATUS_LABELS[status]}
    </Badge>
  );
}
