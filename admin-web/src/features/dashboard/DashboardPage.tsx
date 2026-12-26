import { Anchor, Badge, Card, Group, SimpleGrid, Stack, Text, Title } from '@mantine/core';
import { Link, useNavigate } from 'react-router-dom';
import { ErrorState } from '../../components/ErrorState';
import { ListSkeleton } from '../../components/ListSkeleton';
import { WaitingBadge } from '../../components/WaitingBadge';
import { SHOP_STATUSES, SHOP_STATUS_LABELS, type ShopStatusValue } from '../../lib/constants';
import { formatDateTime } from '../../lib/format';
import { useDashboardSummary } from './useDashboardSummary';

const CARD_ACCENTS: Record<ShopStatusValue, string> = {
  PENDING_REVIEW: 'yellow',
  PENDING_DOCUMENTS: 'gray',
  APPROVED: 'green',
  REJECTED: 'red',
  SUSPENDED: 'orange',
};

export function DashboardPage() {
  const navigate = useNavigate();
  const { data, isLoading, isError, error, refetch } = useDashboardSummary();

  if (isLoading) {
    return (
      <Stack gap="md">
        <Title order={2}>Dashboard</Title>
        <ListSkeleton rows={4} />
      </Stack>
    );
  }

  if (isError || !data) {
    return (
      <Stack gap="md">
        <Title order={2}>Dashboard</Title>
        <ErrorState error={error} onRetry={() => void refetch()} />
      </Stack>
    );
  }

  return (
    <Stack gap="lg">
      <Group justify="space-between">
        <Title order={2}>Dashboard</Title>
        <Text size="sm" c="dimmed">
          Total shops: <strong>{data.shops.total}</strong>
        </Text>
      </Group>

      <Stack gap="xs">
        <Text fw={600} size="sm" c="dimmed" tt="uppercase">
          Shops by status
        </Text>
        <SimpleGrid cols={{ base: 2, sm: 3, lg: 5 }} spacing="md">
          {SHOP_STATUSES.map((status) => (
            <Card
              key={status}
              withBorder
              radius="md"
              padding="md"
              style={{ cursor: 'pointer' }}
              onClick={() => navigate(`/shops?status=${status}`)}
            >
              <Stack gap="xs">
                <Group justify="space-between">
                  <Text size="xs" c="dimmed" fw={600}>
                    {SHOP_STATUS_LABELS[status]}
                  </Text>
                  <Badge color={CARD_ACCENTS[status]} variant="dot" size="sm" />
                </Group>
                <Title order={2}>{data.shops[status]}</Title>
              </Stack>
            </Card>
          ))}
        </SimpleGrid>
      </Stack>

      <SimpleGrid cols={{ base: 1, md: 3 }} spacing="md">
        <Card withBorder radius="md" padding="md">
          <Stack gap="xs">
            <Text size="xs" c="dimmed" fw={600} tt="uppercase">
              Customers
            </Text>
            <Group justify="space-between" align="baseline">
              <div>
                <Title order={2}>{data.customers.total}</Title>
                <Text size="xs" c="dimmed">
                  Total registered
                </Text>
              </div>
              <div>
                <Title order={3}>{data.customers.last7Days}</Title>
                <Text size="xs" c="dimmed">
                  Last 7 days
                </Text>
              </div>
            </Group>
          </Stack>
        </Card>

        <Card withBorder radius="md" padding="md">
          <Stack gap="xs">
            <Group justify="space-between">
              <Text size="xs" c="dimmed" fw={600} tt="uppercase">
                Oldest waiting for review
              </Text>
              {data.oldestPendingReview ? (
                <WaitingBadge submittedAt={data.oldestPendingReview.submittedAt} />
              ) : null}
            </Group>
            {data.oldestPendingReview ? (
              <Stack gap={4}>
                <Anchor
                  component={Link}
                  to={`/shops/${data.oldestPendingReview.shopId}`}
                  fw={600}
                  size="sm"
                >
                  {data.oldestPendingReview.shopName}
                </Anchor>
                <Text size="xs" c="dimmed">
                  Submitted: {formatDateTime(data.oldestPendingReview.submittedAt)}
                </Text>
              </Stack>
            ) : (
              <Text size="sm" c="dimmed">
                No shops waiting for review.
              </Text>
            )}
          </Stack>
        </Card>

        <SimpleGrid cols={2} spacing="md">
          <Card withBorder radius="md" padding="md" bg="gray.0">
            <Stack gap="xs">
              <Group justify="space-between">
                <Text size="xs" c="dimmed" fw={600}>
                  Orders
                </Text>
                <Badge size="xs" color="gray" variant="light">
                  Coming soon
                </Badge>
              </Group>
              <Title order={3} c="dimmed">
                —
              </Title>
            </Stack>
          </Card>

          <Card withBorder radius="md" padding="md" bg="gray.0">
            <Stack gap="xs">
              <Group justify="space-between">
                <Text size="xs" c="dimmed" fw={600}>
                  Revenue
                </Text>
                <Badge size="xs" color="gray" variant="light">
                  Coming soon
                </Badge>
              </Group>
              <Title order={3} c="dimmed">
                —
              </Title>
            </Stack>
          </Card>
        </SimpleGrid>
      </SimpleGrid>
    </Stack>
  );
}
