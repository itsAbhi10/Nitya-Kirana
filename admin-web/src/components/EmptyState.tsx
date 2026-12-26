import { Paper, Stack, Text, ThemeIcon } from '@mantine/core';
import { IconInbox } from '@tabler/icons-react';

export function EmptyState({ title, description }: { title: string; description?: string }) {
  return (
    <Paper withBorder p="xl" radius="md">
      <Stack align="center" gap="xs" py="md">
        <ThemeIcon size={42} radius="xl" variant="light" color="gray">
          <IconInbox size={22} />
        </ThemeIcon>
        <Text fw={600} size="sm">
          {title}
        </Text>
        {description ? (
          <Text size="xs" c="dimmed" ta="center">
            {description}
          </Text>
        ) : null}
      </Stack>
    </Paper>
  );
}
