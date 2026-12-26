import {
  Badge,
  Button,
  Group,
  Pagination,
  Select,
  Stack,
  Table,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { IconEye, IconSearch } from '@tabler/icons-react';
import { useState } from 'react';
import type { OrderStatus, PaymentStatus } from '../../api/admin-orders-api';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';
import { ListSkeleton } from '../../components/ListSkeleton';
import { formatDateTime } from '../../lib/format';
import { formatPaiseToRupees } from '../../lib/money';
import { OrderDetailModal } from './OrderDetailModal';
import { useAdminOrdersQuery } from './useAdminOrders';

const PAGE_LIMIT = 20;

function orderStatusColor(status: OrderStatus): string {
  switch (status) {
    case 'PLACED':
      return 'blue';
    case 'ACCEPTED':
    case 'PACKED':
    case 'OUT_FOR_DELIVERY':
      return 'cyan';
    case 'DELIVERED':
      return 'green';
    case 'REJECTED':
      return 'red';
    case 'CANCELLED':
      return 'gray';
  }
}

function paymentStatusColor(status: PaymentStatus): string {
  switch (status) {
    case 'COLLECTED':
      return 'green';
    case 'PENDING':
      return 'yellow';
    case 'FAILED':
      return 'red';
  }
}

export function OrdersListPage() {
  const [search, setSearch] = useState('');
  const [debouncedSearch] = useDebouncedValue(search, 300);
  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'ALL'>('ALL');
  const [page, setPage] = useState(1);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  const { data, isLoading, isError, error, refetch } = useAdminOrdersQuery({
    status: statusFilter === 'ALL' ? undefined : statusFilter,
    search: debouncedSearch.trim() || undefined,
    page,
    limit: PAGE_LIMIT,
  });

  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_LIMIT)) : 1;

  return (
    <Stack gap="md">
      <Title order={2}>Orders</Title>

      <Group gap="sm">
        <TextInput
          placeholder="Search order number or shop name..."
          leftSection={<IconSearch size={16} />}
          value={search}
          onChange={(e) => {
            setSearch(e.currentTarget.value);
            setPage(1);
          }}
          style={{ flex: 1, minWidth: 260 }}
        />
        <Select
          data={[
            { value: 'ALL', label: 'All Statuses' },
            { value: 'PLACED', label: 'Placed' },
            { value: 'ACCEPTED', label: 'Accepted' },
            { value: 'PACKED', label: 'Packed' },
            { value: 'OUT_FOR_DELIVERY', label: 'Out for Delivery' },
            { value: 'DELIVERED', label: 'Delivered' },
            { value: 'REJECTED', label: 'Rejected' },
            { value: 'CANCELLED', label: 'Cancelled' },
          ]}
          value={statusFilter}
          onChange={(val) => {
            setStatusFilter((val as OrderStatus | 'ALL') || 'ALL');
            setPage(1);
          }}
          w={200}
        />
      </Group>

      {isLoading ? (
        <ListSkeleton rows={8} />
      ) : isError ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          title="No orders found"
          description="Try clearing the search or status filter."
        />
      ) : (
        <>
          <Table striped highlightOnHover withTableBorder>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Order Number</Table.Th>
                <Table.Th>Date / Time</Table.Th>
                <Table.Th>Customer</Table.Th>
                <Table.Th>Shop</Table.Th>
                <Table.Th>Status</Table.Th>
                <Table.Th>Payment</Table.Th>
                <Table.Th>Payment Status</Table.Th>
                <Table.Th>Total</Table.Th>
                <Table.Th>Actions</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {data.items.map((order) => (
                <Table.Tr key={order.id}>
                  <Table.Td fw={600}>{order.orderNumber}</Table.Td>
                  <Table.Td>
                    <Text size="xs">{formatDateTime(order.placedAt)}</Text>
                  </Table.Td>
                  <Table.Td>{order.customerName}</Table.Td>
                  <Table.Td>{order.shopName}</Table.Td>
                  <Table.Td>
                    <Badge size="xs" color={orderStatusColor(order.status)}>
                      {order.status}
                    </Badge>
                  </Table.Td>
                  <Table.Td>
                    <Badge size="xs" variant="outline" color="gray">
                      {order.paymentMethod}
                    </Badge>
                  </Table.Td>
                  <Table.Td>
                    <Badge
                      size="xs"
                      variant="light"
                      color={paymentStatusColor(order.paymentStatus)}
                    >
                      {order.paymentStatus}
                    </Badge>
                  </Table.Td>
                  <Table.Td fw={600}>{formatPaiseToRupees(order.totalPaise)}</Table.Td>
                  <Table.Td>
                    <Button
                      size="xs"
                      variant="light"
                      leftSection={<IconEye size={14} />}
                      onClick={() => setSelectedOrderId(order.id)}
                    >
                      View
                    </Button>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>

          <Group justify="space-between" align="center">
            <Text size="sm" c="dimmed">
              Showing {data.items.length} of {data.total} orders
            </Text>
            <Pagination value={page} onChange={setPage} total={totalPages} />
          </Group>
        </>
      )}

      <OrderDetailModal orderId={selectedOrderId} onClose={() => setSelectedOrderId(null)} />
    </Stack>
  );
}
