import { Box, Center, Container, Paper, Stack, Text, Title } from '@mantine/core';
import type { ReactNode } from 'react';

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <Box bg="gray.0" mih="100vh">
      <Center mih="100vh" p="md">
        <Container size={440} w="100%">
          <Stack gap="md">
            <Stack gap={4} ta="center">
              <Title order={2}>Nitya-Kirana Admin</Title>
              <Text size="sm" c="dimmed">
                Marketplace Operations &amp; Shop Verification
              </Text>
            </Stack>
            <Paper withBorder shadow="sm" p="xl" radius="md">
              {children}
            </Paper>
          </Stack>
        </Container>
      </Center>
    </Box>
  );
}
