import { Alert, Button, Collapse, Group, Stack, Text } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { IconAlertCircle, IconRefresh } from '@tabler/icons-react';
import { ApiError } from '../api/error';

export function ErrorState({
  error,
  onRetry,
  title = 'Failed to load data',
}: {
  error: unknown;
  onRetry?: () => void;
  title?: string;
}) {
  const [opened, { toggle }] = useDisclosure(false);

  const apiErr = error instanceof ApiError ? error : null;
  const message =
    apiErr?.friendlyMessage ||
    (error instanceof Error ? error.message : 'An unexpected error occurred.');

  return (
    <Alert icon={<IconAlertCircle size={18} />} title={title} color="red" variant="light">
      <Stack gap="xs">
        <Text size="sm">{message}</Text>
        <Group gap="xs">
          {onRetry ? (
            <Button
              size="xs"
              variant="light"
              color="red"
              leftSection={<IconRefresh size={14} />}
              onClick={onRetry}
            >
              Retry
            </Button>
          ) : null}
          {apiErr?.requestId || apiErr?.code ? (
            <Button size="xs" variant="subtle" color="gray" onClick={toggle}>
              {opened ? 'Hide technical details' : 'Technical details'}
            </Button>
          ) : null}
        </Group>
        {apiErr ? (
          <Collapse in={opened}>
            <Text size="xs" c="dimmed" ff="monospace">
              Code: {apiErr.code}
              {apiErr.requestId ? ` | Request ID: ${apiErr.requestId}` : ''}
            </Text>
          </Collapse>
        ) : null}
      </Stack>
    </Alert>
  );
}
