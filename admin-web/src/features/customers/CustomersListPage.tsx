import { Group, Pagination, Paper, Stack, Table, Text, TextInput, Title } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { IconSearch } from '@tabler/icons-react';
import { useState } from 'react';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';
import { ListSkeleton } from '../../components/ListSkeleton';
import { formatDateTime } from '../../lib/format';
import { maskPhoneDisplay } from '../../lib/mask';
import { useCustomers } from './useCustomers';

export function CustomersListPage() {
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch] = useDebouncedValue(searchInput, 300);
  const [page, setPage] = useState(1);

  const { data, isLoading, isError, error, refetch } = useCustomers({
    search: debouncedSearch.trim() || undefined,
    page,
    limit: 20,
  });

  return (
    <Stack gap="md">
      <Group justify="space-between">
        <Title order={2}>Customers</Title>
        <TextInput
          placeholder="Search name or phone..."
          leftSection={<IconSearch size={16} />}
          value={searchInput}
          onChange={(e) => {
            setSearchInput(e.currentTarget.value);
            setPage(1);
          }}
          w={300}
          aria-label="Search customers"
        />
      </Group>

      {isLoading ? <ListSkeleton rows={6} /> : null}

      {isError ? <ErrorState error={error} onRetry={() => void refetch()} /> : null}

      {!isLoading && !isError && data && data.items.length === 0 ? (
        <EmptyState title="No customers found" description="Try adjusting your search query." />
      ) : null}

      {!isLoading && !isError && data && data.items.length > 0 ? (
        <Paper withBorder radius="md" p="xs">
          <Table striped highlightOnHover>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Name</Table.Th>
                <Table.Th>Phone</Table.Th>
                <Table.Th>Joined</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {data.items.map((customer) => (
                <Table.Tr key={customer.id}>
                  <Table.Td>
                    <Text fw={500} size="sm">
                      {customer.name}
                    </Text>
                  </Table.Td>
                  <Table.Td ff="monospace">{maskPhoneDisplay(customer.phone)}</Table.Td>
                  <Table.Td>{formatDateTime(customer.createdAt)}</Table.Td>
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
              onChange={setPage}
              size="sm"
            />
          </Group>
        </Paper>
      ) : null}
    </Stack>
  );
}
