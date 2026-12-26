import {
  ActionIcon,
  Badge,
  Box,
  Button,
  Group,
  Image,
  Pagination,
  Select,
  Stack,
  Table,
  Tabs,
  Text,
  TextInput,
  Title,
  Tooltip,
} from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import {
  IconCheck,
  IconEdit,
  IconFileSpreadsheet,
  IconPhoto,
  IconPlus,
  IconPower,
  IconSearch,
} from '@tabler/icons-react';
import { useMemo, useState } from 'react';
import type { AdminProduct, ProductSource, ProductStatus } from '../../api/admin-catalogue-api';
import { ApiError } from '../../api/error';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';
import { ListSkeleton } from '../../components/ListSkeleton';
import { formatPaiseToRupees, resolveMediaUrl } from '../../lib/money';
import { CategoriesTab } from './CategoriesTab';
import { CsvImportModal } from './CsvImportModal';
import { ProductFormModal } from './ProductFormModal';
import {
  useCategoriesQuery,
  useProductsQuery,
  useToggleProductStatusMutation,
} from './useCatalogue';

const PAGE_LIMIT = 20;

export function CataloguePage() {
  const [activeTab, setActiveTab] = useState<string | null>('products');
  const [search, setSearch] = useState('');
  const [debouncedSearch] = useDebouncedValue(search, 300);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<ProductStatus | 'ALL'>('ALL');
  const [sourceFilter, setSourceFilter] = useState<ProductSource | 'ALL'>('ALL');
  const [page, setPage] = useState(1);

  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<AdminProduct | null>(null);
  const [csvModalOpen, setCsvModalOpen] = useState(false);

  const { data: categories } = useCategoriesQuery();
  const { data, isLoading, isError, error, refetch } = useProductsQuery({
    search: debouncedSearch.trim() || undefined,
    categoryId: categoryId || undefined,
    status: statusFilter === 'ALL' ? undefined : statusFilter,
    source: sourceFilter === 'ALL' ? undefined : sourceFilter,
    page,
    limit: PAGE_LIMIT,
  });

  const toggleStatusMutation = useToggleProductStatusMutation();

  const categoryOptions = useMemo(() => {
    if (!categories) return [];
    const opts: { value: string; label: string }[] = [];
    for (const parent of categories) {
      opts.push({ value: parent.id, label: parent.name });
      for (const child of parent.children) {
        opts.push({ value: child.id, label: `${parent.name} > ${child.name}` });
      }
    }
    return opts;
  }, [categories]);

  const handleToggleStatus = async (product: AdminProduct) => {
    const nextStatus: ProductStatus = product.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      await toggleStatusMutation.mutateAsync({ id: product.id, nextStatus });
      notifications.show({
        title: nextStatus === 'ACTIVE' ? 'Product activated' : 'Product deactivated',
        message: `"${product.name}" is now ${nextStatus}.`,
        color: nextStatus === 'ACTIVE' ? 'green' : 'gray',
      });
    } catch (err) {
      const apiErr = err instanceof ApiError ? err : null;
      notifications.show({
        title: 'Status update failed',
        message: apiErr?.friendlyMessage ?? 'Could not update product status',
        color: 'red',
      });
    }
  };

  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_LIMIT)) : 1;

  return (
    <Stack gap="md">
      <Group justify="space-between">
        <Title order={2}>Catalogue</Title>
        <Group gap="sm">
          <Button
            variant="light"
            leftSection={<IconFileSpreadsheet size={16} />}
            onClick={() => setCsvModalOpen(true)}
          >
            Import Products CSV
          </Button>
          <Button
            leftSection={<IconPlus size={16} />}
            onClick={() => {
              setEditingProduct(null);
              setProductModalOpen(true);
            }}
          >
            Add Master Product
          </Button>
        </Group>
      </Group>

      <Tabs value={activeTab} onChange={setActiveTab}>
        <Tabs.List>
          <Tabs.Tab value="products">Products</Tabs.Tab>
          <Tabs.Tab value="categories">Categories</Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel value="products" pt="md">
          <Stack gap="md">
            <Group gap="sm">
              <TextInput
                placeholder="Search name, brand, code, or barcode..."
                leftSection={<IconSearch size={16} />}
                value={search}
                onChange={(e) => {
                  setSearch(e.currentTarget.value);
                  setPage(1);
                }}
                style={{ flex: 1, minWidth: 240 }}
              />
              <Select
                placeholder="All Categories"
                clearable
                searchable
                data={categoryOptions}
                value={categoryId}
                onChange={(val) => {
                  setCategoryId(val);
                  setPage(1);
                }}
                w={240}
              />
              <Select
                data={[
                  { value: 'ALL', label: 'All Statuses' },
                  { value: 'ACTIVE', label: 'Active' },
                  { value: 'INACTIVE', label: 'Inactive' },
                ]}
                value={statusFilter}
                onChange={(val) => {
                  setStatusFilter((val as ProductStatus | 'ALL') || 'ALL');
                  setPage(1);
                }}
                w={150}
              />
              <Select
                data={[
                  { value: 'ALL', label: 'All Sources' },
                  { value: 'MASTER', label: 'Master' },
                  { value: 'SHOP_CUSTOM', label: 'Shop Custom' },
                ]}
                value={sourceFilter}
                onChange={(val) => {
                  setSourceFilter((val as ProductSource | 'ALL') || 'ALL');
                  setPage(1);
                }}
                w={150}
              />
            </Group>

            {isLoading ? (
              <ListSkeleton rows={8} />
            ) : isError ? (
              <ErrorState error={error} onRetry={() => void refetch()} />
            ) : !data || data.items.length === 0 ? (
              <EmptyState
                title="No products found"
                description="Try adjusting your search or filters, or import products via CSV."
              />
            ) : (
              <>
                <Table striped highlightOnHover withTableBorder>
                  <Table.Thead>
                    <Table.Tr>
                      <Table.Th>Image</Table.Th>
                      <Table.Th>Product</Table.Th>
                      <Table.Th>Brand</Table.Th>
                      <Table.Th>Pack</Table.Th>
                      <Table.Th>Category</Table.Th>
                      <Table.Th>Ref MRP</Table.Th>
                      <Table.Th>GST %</Table.Th>
                      <Table.Th>Diet</Table.Th>
                      <Table.Th>Status</Table.Th>
                      <Table.Th>Source</Table.Th>
                      <Table.Th>Actions</Table.Th>
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody>
                    {data.items.map((product) => {
                      const thumbUrl = resolveMediaUrl(product.imageUrls?.thumb);
                      return (
                        <Table.Tr key={product.id}>
                          <Table.Td>
                            <Box
                              w={42}
                              h={42}
                              style={{
                                border: '1px solid var(--mantine-color-gray-3)',
                                borderRadius: 6,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                overflow: 'hidden',
                                background: 'var(--mantine-color-gray-0)',
                              }}
                            >
                              {thumbUrl ? (
                                <Image
                                  src={thumbUrl}
                                  alt={product.name}
                                  w={42}
                                  h={42}
                                  fit="cover"
                                />
                              ) : (
                                <IconPhoto size={18} color="var(--mantine-color-gray-5)" />
                              )}
                            </Box>
                          </Table.Td>
                          <Table.Td>
                            <Text size="sm" fw={600}>
                              {product.name}
                            </Text>
                            {product.code ? (
                              <Text size="xs" c="dimmed">
                                {product.code}
                              </Text>
                            ) : null}
                          </Table.Td>
                          <Table.Td>
                            <Text size="sm">{product.brand || '—'}</Text>
                          </Table.Td>
                          <Table.Td>
                            <Badge variant="light" color="gray">
                              {product.packLabel}
                            </Badge>
                          </Table.Td>
                          <Table.Td>
                            <Text size="xs">{product.categoryPath}</Text>
                          </Table.Td>
                          <Table.Td>
                            <Text size="sm" fw={500}>
                              {product.referenceMrpPaise !== null
                                ? formatPaiseToRupees(product.referenceMrpPaise)
                                : '—'}
                            </Text>
                          </Table.Td>
                          <Table.Td>
                            {product.gstRatePercent !== null ? (
                              <Group gap={4} wrap="nowrap">
                                <Text size="sm">{product.gstRatePercent}%</Text>
                                {product.taxVerified ? (
                                  <Tooltip label="Tax verified">
                                    <IconCheck size={14} color="green" />
                                  </Tooltip>
                                ) : null}
                              </Group>
                            ) : (
                              '—'
                            )}
                          </Table.Td>
                          <Table.Td>
                            <Badge
                              size="xs"
                              variant="light"
                              color={
                                product.dietType === 'VEG'
                                  ? 'green'
                                  : product.dietType === 'NON_VEG'
                                    ? 'red'
                                    : 'gray'
                              }
                            >
                              {product.dietType}
                            </Badge>
                          </Table.Td>
                          <Table.Td>
                            <Badge size="xs" color={product.status === 'ACTIVE' ? 'green' : 'gray'}>
                              {product.status}
                            </Badge>
                          </Table.Td>
                          <Table.Td>
                            <Badge
                              size="xs"
                              variant="outline"
                              color={product.source === 'MASTER' ? 'blue' : 'violet'}
                            >
                              {product.source === 'MASTER' ? 'Master' : 'Custom'}
                            </Badge>
                          </Table.Td>
                          <Table.Td>
                            <Group gap="xs" wrap="nowrap">
                              <ActionIcon
                                variant="light"
                                aria-label={`Edit ${product.name}`}
                                onClick={() => {
                                  setEditingProduct(product);
                                  setProductModalOpen(true);
                                }}
                              >
                                <IconEdit size={16} />
                              </ActionIcon>
                              <ActionIcon
                                variant="light"
                                color={product.status === 'ACTIVE' ? 'orange' : 'green'}
                                aria-label={
                                  product.status === 'ACTIVE'
                                    ? `Deactivate ${product.name}`
                                    : `Activate ${product.name}`
                                }
                                loading={toggleStatusMutation.isPending}
                                onClick={() => void handleToggleStatus(product)}
                              >
                                <IconPower size={16} />
                              </ActionIcon>
                            </Group>
                          </Table.Td>
                        </Table.Tr>
                      );
                    })}
                  </Table.Tbody>
                </Table>

                <Group justify="space-between" align="center">
                  <Text size="sm" c="dimmed">
                    Showing {data.items.length} of {data.total} products
                  </Text>
                  <Pagination value={page} onChange={setPage} total={totalPages} />
                </Group>
              </>
            )}
          </Stack>
        </Tabs.Panel>

        <Tabs.Panel value="categories" pt="md">
          <CategoriesTab />
        </Tabs.Panel>
      </Tabs>

      <ProductFormModal
        key={editingProduct?.id ?? (productModalOpen ? 'new' : 'closed')}
        opened={productModalOpen}
        product={editingProduct}
        onClose={() => setProductModalOpen(false)}
      />

      <CsvImportModal opened={csvModalOpen} onClose={() => setCsvModalOpen(false)} />
    </Stack>
  );
}
