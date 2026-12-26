import { AppShell, Badge, Button, Group, NavLink, Stack, Text, Title } from '@mantine/core';
import {
  IconBuildingStore,
  IconCategory,
  IconCurrencyRupee,
  IconLayoutDashboard,
  IconLogout,
  IconShoppingBag,
  IconUsers,
} from '@tabler/icons-react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../features/auth/useAuth';
import { maskPhoneDisplay } from '../lib/mask';

export function AppShellLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { adminPhone, logout } = useAuth();

  return (
    <AppShell header={{ height: 60 }} navbar={{ width: 240, breakpoint: 'sm' }} padding="md">
      <AppShell.Header>
        <Group h="100%" px="md" justify="space-between">
          <Group gap="xs">
            <Title order={4}>Nitya-Kirana Admin</Title>
          </Group>
          <Group gap="md">
            <Text size="sm" c="dimmed">
              Admin:{' '}
              <strong data-testid="header-admin-phone">{maskPhoneDisplay(adminPhone)}</strong>
            </Text>
            <Button
              variant="light"
              color="gray"
              size="xs"
              leftSection={<IconLogout size={14} />}
              onClick={() => void logout()}
            >
              Logout
            </Button>
          </Group>
        </Group>
      </AppShell.Header>

      <AppShell.Navbar p="sm">
        <Stack gap={4}>
          <NavLink
            label="Dashboard"
            leftSection={<IconLayoutDashboard size={18} />}
            active={location.pathname === '/dashboard'}
            onClick={() => navigate('/dashboard')}
          />
          <NavLink
            label="Shops"
            leftSection={<IconBuildingStore size={18} />}
            active={location.pathname.startsWith('/shops')}
            onClick={() => navigate('/shops')}
          />
          <NavLink
            label="Customers"
            leftSection={<IconUsers size={18} />}
            active={location.pathname.startsWith('/customers')}
            onClick={() => navigate('/customers')}
          />
          <NavLink
            label="Catalogue"
            leftSection={<IconCategory size={18} />}
            active={location.pathname.startsWith('/catalogue')}
            onClick={() => navigate('/catalogue')}
          />
          <NavLink
            label="Orders"
            leftSection={<IconShoppingBag size={18} />}
            active={location.pathname.startsWith('/orders')}
            onClick={() => navigate('/orders')}
          />
          <NavLink
            label="Revenue"
            leftSection={<IconCurrencyRupee size={18} />}
            rightSection={
              <Badge size="xs" variant="light" color="gray">
                Coming soon
              </Badge>
            }
            disabled
          />
        </Stack>
      </AppShell.Navbar>

      <AppShell.Main bg="gray.0">
        <Outlet />
      </AppShell.Main>
    </AppShell>
  );
}
