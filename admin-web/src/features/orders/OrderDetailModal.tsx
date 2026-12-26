import { Badge, Card, Divider, Group, Modal, Stack, Table, Text } from '@mantine/core';
import { ErrorState } from '../../components/ErrorState';
import { ListSkeleton } from '../../components/ListSkeleton';
import { formatDateTime } from '../../lib/format';
import { formatPaiseToRupees } from '../../lib/money';
import { useAdminOrderDetailQuery } from './useAdminOrders';

interface OrderDetailModalProps {
  orderId: string | null;
  onClose: () => void;
}

export function OrderDetailModal({ orderId, onClose }: OrderDetailModalProps) {
  const { data: order, isLoading, isError, error, refetch } = useAdminOrderDetailQuery(orderId);

  const timeline = order
    ? [
        { label: 'Placed', time: order.placedAt },
        { label: 'Accepted', time: order.acceptedAt },
        { label: 'Packed', time: order.packedAt },
        { label: 'Out for Delivery', time: order.outForDeliveryAt },
        { label: 'Delivered', time: order.deliveredAt },
        { label: 'Rejected', time: order.rejectedAt },
        { label: 'Cancelled', time: order.cancelledAt },
      ].filter((t) => Boolean(t.time))
    : [];

  return (
    <Modal
      opened={Boolean(orderId)}
      onClose={onClose}
      title={order ? `Order ${order.orderNumber}` : 'Order Details'}
      size="lg"
    >
      {isLoading ? (
        <ListSkeleton rows={5} />
      ) : isError || !order ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : (
        <Stack gap="md">
          <Card withBorder padding="sm">
            <Group justify="space-between">
              <div>
                <Text fw={700}>{order.shopName}</Text>
                <Text size="sm" c="dimmed">
                  Customer: {order.customerName}
                </Text>
              </div>
              <Group gap="xs">
                <Badge color="blue">{order.status}</Badge>
                <Badge variant="light" color="gray">
                  {order.paymentMethod} · {order.paymentStatus}
                </Badge>
              </Group>
            </Group>
            {order.rejectionReason ? (
              <Text size="sm" c="red" mt="xs">
                Rejection reason: {order.rejectionReason}
              </Text>
            ) : null}
            {order.cancellationReason ? (
              <Text size="sm" c="orange" mt="xs">
                Cancellation reason: {order.cancellationReason}
              </Text>
            ) : null}
          </Card>

          <Card withBorder padding="sm">
            <Text fw={600} size="sm" mb="xs">
              Delivery Address
            </Text>
            <Text size="sm">
              {order.deliveryAddressLine}
              {order.deliveryLandmark ? `, ${order.deliveryLandmark}` : ''}
            </Text>
            <Text size="sm" c="dimmed">
              {order.deliveryCity} - {order.deliveryPincode}
            </Text>
            {order.deliveryNote ? (
              <Text size="xs" c="dimmed" mt={4}>
                Note: {order.deliveryNote}
              </Text>
            ) : null}
          </Card>

          <Card withBorder padding="sm">
            <Text fw={600} size="sm" mb="xs">
              Status Timeline
            </Text>
            <Stack gap={4}>
              {timeline.map((t) => (
                <Group key={t.label} justify="space-between">
                  <Text size="sm" fw={500}>
                    {t.label}
                  </Text>
                  <Text size="xs" c="dimmed">
                    {formatDateTime(t.time)}
                  </Text>
                </Group>
              ))}
            </Stack>
          </Card>

          <Table striped withTableBorder>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Item</Table.Th>
                <Table.Th>Pack</Table.Th>
                <Table.Th>Qty</Table.Th>
                <Table.Th>Unit Price</Table.Th>
                <Table.Th>Line Total</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {order.items.map((item) => (
                <Table.Tr key={item.id}>
                  <Table.Td>{item.productName}</Table.Td>
                  <Table.Td>{item.packLabel}</Table.Td>
                  <Table.Td>{item.quantity}</Table.Td>
                  <Table.Td>{formatPaiseToRupees(item.unitPricePaise)}</Table.Td>
                  <Table.Td fw={600}>{formatPaiseToRupees(item.lineTotalPaise)}</Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>

          <Divider />
          <Group justify="space-between">
            <Text fw={700}>Order Total</Text>
            <Text fw={700} size="lg" c="green">
              {formatPaiseToRupees(order.totalPaise)}
            </Text>
          </Group>
        </Stack>
      )}
    </Modal>
  );
}
