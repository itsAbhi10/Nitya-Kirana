import { Alert, Button, Checkbox, Group, Paper, Stack, Text, Textarea, Title } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { modals } from '@mantine/modals';
import { IconInfoCircle } from '@tabler/icons-react';
import { useState } from 'react';
import type { ShopDetail } from '../../api/admin-api';
import { RejectModal } from './RejectModal';
import { SuspendModal } from './SuspendModal';
import { useShopActions } from './useShops';

export function ReviewPanel({ shop }: { shop: ShopDetail }) {
  const [shopActVerified, setShopActVerified] = useState(false);
  const [fssaiVerified, setFssaiVerified] = useState(false);
  const [note, setNote] = useState('');
  const [rejectOpen, rejectHandlers] = useDisclosure(false);
  const [suspendOpen, suspendHandlers] = useDisclosure(false);

  const { approve, reject, suspend, reactivate } = useShopActions(shop.id);

  const handleApproveClick = () => {
    modals.openConfirmModal({
      title: 'Confirm Shop Approval',
      children: (
        <Text size="sm">
          Approve <strong>{shop.name}</strong>? Both Shop Act and FSSAI licences are marked
          verified.
        </Text>
      ),
      labels: { confirm: 'Approve Shop', cancel: 'Cancel' },
      confirmProps: { color: 'green' },
      onConfirm: () => {
        void approve.mutateAsync({
          shopActVerified: true,
          fssaiVerified: true,
          note: note.trim() || undefined,
        });
      },
    });
  };

  const handleReactivateClick = () => {
    modals.openConfirmModal({
      title: 'Reactivate Shop',
      children: (
        <Text size="sm">
          Reactivate <strong>{shop.name}</strong> back to Approved status?
        </Text>
      ),
      labels: { confirm: 'Reactivate', cancel: 'Cancel' },
      confirmProps: { color: 'green' },
      onConfirm: () => {
        void reactivate.mutateAsync({
          note: note.trim() || undefined,
        });
      },
    });
  };

  return (
    <Paper withBorder p="md" radius="md">
      <Stack gap="md">
        <Title order={4}>Review &amp; Actions</Title>

        {shop.status === 'PENDING_REVIEW' ? (
          <>
            <Checkbox
              label="Shop Act licence verified"
              checked={shopActVerified}
              onChange={(e) => setShopActVerified(e.currentTarget.checked)}
            />
            <Checkbox
              label="FSSAI verified"
              checked={fssaiVerified}
              onChange={(e) => setFssaiVerified(e.currentTarget.checked)}
            />
            <Textarea
              label="Internal note (optional)"
              placeholder="Optional verification note..."
              minRows={2}
              value={note}
              onChange={(e) => setNote(e.currentTarget.value)}
            />
            <Group>
              <Button
                color="green"
                disabled={!shopActVerified || !fssaiVerified}
                loading={approve.isPending}
                onClick={handleApproveClick}
              >
                Approve
              </Button>
              <Button
                color="red"
                variant="light"
                loading={reject.isPending}
                onClick={rejectHandlers.open}
              >
                Reject
              </Button>
            </Group>
          </>
        ) : null}

        {shop.status === 'APPROVED' ? (
          <Stack gap="sm">
            <Alert icon={<IconInfoCircle size={16} />} color="green" variant="light">
              This shop is currently approved and active.
            </Alert>
            <Group>
              <Button
                color="orange"
                variant="light"
                loading={suspend.isPending}
                onClick={suspendHandlers.open}
              >
                Suspend Shop
              </Button>
            </Group>
          </Stack>
        ) : null}

        {shop.status === 'SUSPENDED' ? (
          <Stack gap="sm">
            <Alert icon={<IconInfoCircle size={16} />} color="orange" variant="light">
              Suspended: {shop.suspensionReason || 'No reason recorded.'}
            </Alert>
            <Textarea
              label="Reactivation note (optional)"
              placeholder="Optional note for audit trail..."
              minRows={2}
              value={note}
              onChange={(e) => setNote(e.currentTarget.value)}
            />
            <Group>
              <Button color="green" loading={reactivate.isPending} onClick={handleReactivateClick}>
                Reactivate Shop
              </Button>
            </Group>
          </Stack>
        ) : null}

        {shop.status === 'PENDING_DOCUMENTS' ? (
          <Alert icon={<IconInfoCircle size={16} />} color="gray" variant="light">
            Waiting for the shop owner to upload both required licence documents.
          </Alert>
        ) : null}

        {shop.status === 'REJECTED' ? (
          <Alert icon={<IconInfoCircle size={16} />} color="red" variant="light">
            Rejected: {shop.rejectionReason || 'Waiting for the shop owner to resubmit.'}
          </Alert>
        ) : null}
      </Stack>

      <RejectModal
        opened={rejectOpen}
        onClose={rejectHandlers.close}
        isPending={reject.isPending}
        onConfirm={async (reason) => {
          await reject.mutateAsync({
            reason,
            shopActVerified,
            fssaiVerified,
          });
        }}
      />

      <SuspendModal
        opened={suspendOpen}
        onClose={suspendHandlers.close}
        isPending={suspend.isPending}
        onConfirm={async (reason) => {
          await suspend.mutateAsync({ reason });
        }}
      />
    </Paper>
  );
}
