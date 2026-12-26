import {
  Anchor,
  Badge,
  Button,
  Divider,
  Grid,
  Group,
  Paper,
  Stack,
  Text,
  Timeline,
  Title,
} from '@mantine/core';
import { IconArrowLeft, IconExternalLink } from '@tabler/icons-react';
import { Link, useParams } from 'react-router-dom';
import { CopyButton } from '../../components/CopyButton';
import { ErrorState } from '../../components/ErrorState';
import { ListSkeleton } from '../../components/ListSkeleton';
import { StatusBadge } from '../../components/StatusBadge';
import { FOSCOS_OFFICIAL_URL } from '../../lib/constants';
import { formatDateOnly, formatDateTime } from '../../lib/format';
import { isDateExpiredInIndia } from '../../lib/shop-helpers';
import { DocumentViewer } from './DocumentViewer';
import { ReviewPanel } from './ReviewPanel';
import { useShopDetail } from './useShops';

export function ShopDetailPage() {
  const { id = '' } = useParams<{ id: string }>();
  const { data: shop, isLoading, isError, error, refetch } = useShopDetail(id);

  if (isLoading) {
    return (
      <Stack gap="md">
        <Title order={2}>Shop Details</Title>
        <ListSkeleton rows={8} />
      </Stack>
    );
  }

  if (isError || !shop) {
    return (
      <Stack gap="md">
        <Group>
          <Button
            component={Link}
            to="/shops"
            variant="subtle"
            size="xs"
            leftSection={<IconArrowLeft size={14} />}
          >
            Back to shops
          </Button>
        </Group>
        <ErrorState error={error} onRetry={() => void refetch()} />
      </Stack>
    );
  }

  const shopActExpired = isDateExpiredInIndia(shop.shopActExpiryDate);
  const fssaiExpired = isDateExpiredInIndia(shop.fssaiExpiryDate);

  return (
    <Stack gap="md">
      <Group justify="space-between">
        <Group gap="sm">
          <Button
            component={Link}
            to="/shops"
            variant="subtle"
            size="xs"
            leftSection={<IconArrowLeft size={14} />}
          >
            Back to shops
          </Button>
          <Title order={2}>{shop.name}</Title>
          <StatusBadge status={shop.status} />
        </Group>
        <Text size="xs" c="dimmed">
          Registered: {formatDateTime(shop.createdAt)}
        </Text>
      </Group>

      <Grid gutter="md">
        <Grid.Col span={{ base: 12, lg: 6 }}>
          <Stack gap="md">
            <Paper withBorder p="md" radius="md">
              <Stack gap="xs">
                <Title order={4}>Owner Details</Title>
                <Group justify="space-between">
                  <Text size="sm" c="dimmed">
                    Name
                  </Text>
                  <Text size="sm" fw={500}>
                    {shop.owner.ownerName}
                  </Text>
                </Group>
                <Group justify="space-between">
                  <Text size="sm" c="dimmed">
                    Phone
                  </Text>
                  <Group gap={4}>
                    <Text size="sm" ff="monospace">
                      {shop.owner.phone}
                    </Text>
                    <CopyButton value={shop.owner.phone} label="Copy owner phone" />
                  </Group>
                </Group>
                <Group justify="space-between">
                  <Text size="sm" c="dimmed">
                    Email
                  </Text>
                  <Text size="sm">{shop.owner.email || '—'}</Text>
                </Group>
              </Stack>
            </Paper>

            <Paper withBorder p="md" radius="md">
              <Stack gap="xs">
                <Title order={4}>Shop &amp; Licence Details</Title>
                <Group justify="space-between">
                  <Text size="sm" c="dimmed">
                    Address
                  </Text>
                  <Text size="sm" ta="right">
                    {shop.addressLine}, {shop.city}, {shop.state} - {shop.pincode}
                  </Text>
                </Group>
                <Divider my={4} />
                <Group justify="space-between">
                  <Text size="sm" c="dimmed">
                    Shop Act Licence
                  </Text>
                  <Group gap={4}>
                    <Text size="sm" ff="monospace" fw={600}>
                      {shop.shopActLicenceNumber}
                    </Text>
                    <CopyButton value={shop.shopActLicenceNumber} label="Copy Shop Act number" />
                  </Group>
                </Group>
                <Group justify="space-between">
                  <Text size="sm" c="dimmed">
                    Shop Act Expiry
                  </Text>
                  <Group gap="xs">
                    <Text size="sm">{formatDateOnly(shop.shopActExpiryDate)}</Text>
                    {shopActExpired ? (
                      <Badge color="red" size="xs">
                        Expired
                      </Badge>
                    ) : null}
                  </Group>
                </Group>
                <Divider my={4} />
                <Group justify="space-between">
                  <Text size="sm" c="dimmed">
                    FSSAI Number
                  </Text>
                  <Group gap={4}>
                    <Text size="sm" ff="monospace" fw={600}>
                      {shop.fssaiNumber}
                    </Text>
                    <CopyButton value={shop.fssaiNumber} label="Copy FSSAI number" />
                  </Group>
                </Group>
                <Group justify="space-between">
                  <Text size="sm" c="dimmed">
                    FSSAI Expiry
                  </Text>
                  <Group gap="xs">
                    <Text size="sm">{formatDateOnly(shop.fssaiExpiryDate)}</Text>
                    {fssaiExpired ? (
                      <Badge color="red" size="xs">
                        Expired
                      </Badge>
                    ) : null}
                  </Group>
                </Group>
                <Anchor
                  href={FOSCOS_OFFICIAL_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  size="xs"
                >
                  <Group gap={4}>
                    <span>Check FSSAI on the official site</span>
                    <IconExternalLink size={13} />
                  </Group>
                </Anchor>
              </Stack>
            </Paper>

            <Paper withBorder p="md" radius="md">
              <Stack gap="sm">
                <Title order={4}>Review History</Title>
                {shop.reviewEvents.length === 0 ? (
                  <Text size="sm" c="dimmed">
                    No review actions recorded yet.
                  </Text>
                ) : (
                  <Timeline active={shop.reviewEvents.length} bulletSize={20} lineWidth={2}>
                    {shop.reviewEvents.map((ev) => (
                      <Timeline.Item key={ev.id} title={ev.action}>
                        <Text size="xs" c="dimmed">
                          By {ev.adminDisplayName} · {formatDateTime(ev.createdAt)}
                        </Text>
                        {ev.reason ? (
                          <Text size="sm" mt={4}>
                            {ev.reason}
                          </Text>
                        ) : null}
                        <Text size="xs" c="dimmed" mt={2}>
                          Shop Act verified: {ev.shopActVerified ? 'Yes' : 'No'} · FSSAI verified:{' '}
                          {ev.fssaiVerified ? 'Yes' : 'No'}
                        </Text>
                      </Timeline.Item>
                    ))}
                  </Timeline>
                )}
              </Stack>
            </Paper>
          </Stack>
        </Grid.Col>

        <Grid.Col span={{ base: 12, lg: 6 }}>
          <Stack gap="md">
            <DocumentViewer shopId={shop.id} documents={shop.documents} />
            <ReviewPanel shop={shop} />
          </Stack>
        </Grid.Col>
      </Grid>
    </Stack>
  );
}
