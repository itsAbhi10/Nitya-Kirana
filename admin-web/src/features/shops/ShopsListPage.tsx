import {
  Anchor,
  Group,
  Pagination,
  Paper,
  Stack,
  Table,
  Tabs,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { IconSearch } from '@tabler/icons-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';
import { ListSkeleton } from '../../components/ListSkeleton';
import { WaitingBadge } from '../../components/WaitingBadge';
import { SHOP_STATUSES, SHOP_STATUS_LABELS, type ShopStatusValue } from '../../lib/constants';
import { formatDateTime } from '../../lib/format';
import { maskPhoneDisplay } from '../../lib/mask';
import { useShopsList } from './useShops';

function isValidStatus(val: string | null): val is ShopStatusValue {
  return Boolean(val && (SHOP_STATUSES as readonly string[]).includes(val));
}

export function ShopsListPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const rawStatus = searchParams.get('status');
  const status: ShopStatusValue = isValidStatus(rawStatus) ? rawStatus : 'PENDING_REVIEW';
  const page = Math.max(1, Number(searchParams.get('page') || '1') || 1);
  const urlSearch = searchParams.get('search') || '';

  const [searchInput, setSearchInput] = useState(urlSearch);
  const [debouncedSearch] = useDebouncedValue(searchInput, 300);

  useEffect(() => {
    const trimmed = debouncedSearch.trim();
    if (trimmed !== urlSearch) {
      const next = new URLSearchParams(searchParams);
      if (trimmed) {
        next.set('search', trimmed);
      } else {
        next.delete('search');
      }
      next.set('page', '1');
      setSearchParams(next, { replace: true });
    }
  }, [debouncedSearch, urlSearch, searchParams, setSearchParams]);

  const { data, isLoading, isError, error, refetch } = useShopsList({
    status,
    search: urlSearch || undefined,
    page,
    limit: 20,
  });

  const handleStatusChange = (nextStatus: string | null) => {
    if (!isValidStatus(nextStatus)) {
      return;
    }
    const next = new URLSearchParams(searchParams);
    next.set('status', nextStatus);
    next.set('page', '1');
    setSearchParams(next);
  };

  const handlePageChange = (nextPage: number) => {
    const next = new URLSearchParams(searchParams);
    next.set('page', String(nextPage));
    setSearchParams(next);
  };

  return (
    <Stack gap="md">
      <Group justify="space-between">
        <Title order={2}>Shops</Title>
        <TextInput
          placeholder="Search shop, phone, or FSSAI..."
          leftSection={<IconSearch size={16} />}
          value={searchInput}
          onChange={(e) => setSearchInput(e.currentTarget.value)}
          w={320}
          aria-label="Search shops"
        />
      </Group>

      <Tabs value={status} onChange={handleStatusChange}>
        <Tabs.List>
          {SHOP_STATUSES.map((s) => (
            <Tabs.Tab key={s} value={s}>
              {SHOP_STATUS_LABELS[s]}
            </Tabs.Tab>
          ))}
        </Tabs.List>
      </Tabs>

      {isLoading ? <ListSkeleton rows={6} /> : null}

      {isError ? <ErrorState error={error} onRetry={() => void refetch()} /> : null}

      {!isLoading && !isError && data && data.items.length === 0 ? (
        <EmptyState
          title={`No ${SHOP_STATUS_LABELS[status].toLowerCase()} shops`}
          description="Try switching tabs or clearing the search filter."
        />
      ) : null}

      {!isLoading && !isError && data && data.items.length > 0 ? (
        <Paper withBorder radius="md" p="xs">
          <Table striped highlightOnHover>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Shop Name</Table.Th>
                <Table.Th>Owner</Table.Th>
                <Table.Th>City</Table.Th>
                <Table.Th>FSSAI</Table.Th>
                <Table.Th>Submitted</Table.Th>
                <Table.Th>Waiting</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {data.items.map((shop) => (
                <Table.Tr key={shop.id}>
                  <Table.Td>
                    <Anchor component={Link} to={`/shops/${shop.id}`} fw={600} size="sm">
                      {shop.name}
                    </Anchor>
                  </Table.Td>
                  <Table.Td>
                    <Text size="sm">{shop.owner.ownerName}</Text>
                    <Text size="xs" c="dimmed" ff="monospace">
                      {maskPhoneDisplay(shop.owner.phone)}
                    </Text>
                  </Table.Td>
                  <Table.Td>{shop.city}</Table.Td>
                  <Table.Td ff="monospace">{shop.fssaiNumber}</Table.Td>
                  <Table.Td>{formatDateTime(shop.submittedAt)}</Table.Td>
                  <Table.Td>
                    {shop.status === 'PENDING_REVIEW' ? (
                      <WaitingBadge submittedAt={shop.submittedAt} />
                    ) : (
                      <span>—</span>
                    )}
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>

          <Group justify="space-between" p="sm">
            <Text size="xs" c="dimmed">
              Total: {data.meta.total}
            </Text>
            <Pagination
              value={data.meta.page}
              total={data.meta.totalPages}
              onChange={handlePageChange}
              size="sm"
            />
          </Group>
        </Paper>
      ) : null}
    </Stack>
  );
}
