import {
  ActionIcon,
  Badge,
  Button,
  Card,
  Collapse,
  Group,
  Modal,
  NumberInput,
  Stack,
  Switch,
  Text,
  TextInput,
  Textarea,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import {
  IconChevronDown,
  IconChevronRight,
  IconEdit,
  IconFolderPlus,
  IconPlus,
} from '@tabler/icons-react';
import { useState } from 'react';
import type { AdminCategoryChild, AdminCategoryNode } from '../../api/admin-catalogue-api';
import { ApiError } from '../../api/error';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';
import { ListSkeleton } from '../../components/ListSkeleton';
import {
  useCategoriesQuery,
  useCreateCategoryMutation,
  useUpdateCategoryMutation,
} from './useCatalogue';

interface CategoryFormState {
  mode: 'create' | 'edit';
  id?: string;
  parentId?: string;
  parentName?: string;
  name: string;
  code: string;
  description: string;
  sortOrder: number;
  isActive: boolean;
}

export function CategoriesTab() {
  const { data, isLoading, isError, error, refetch } = useCategoriesQuery();
  const createMutation = useCreateCategoryMutation();
  const updateMutation = useUpdateCategoryMutation();

  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [modalState, setModalState] = useState<CategoryFormState | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const toggleExpand = (id: string) => {
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const openCreateTop = () => {
    setFormError(null);
    setModalState({
      mode: 'create',
      name: '',
      code: '',
      description: '',
      sortOrder: (data?.length ?? 0) + 1,
      isActive: true,
    });
  };

  const openCreateSub = (parent: AdminCategoryNode) => {
    setFormError(null);
    setModalState({
      mode: 'create',
      parentId: parent.id,
      parentName: parent.name,
      name: '',
      code: '',
      description: '',
      sortOrder: parent.children.length + 1,
      isActive: true,
    });
  };

  const openEdit = (cat: AdminCategoryChild, parentName?: string) => {
    setFormError(null);
    setModalState({
      mode: 'edit',
      id: cat.id,
      parentName,
      name: cat.name,
      code: cat.code ?? '',
      description: cat.description ?? '',
      sortOrder: cat.sortOrder,
      isActive: cat.isActive,
    });
  };

  const handleSave = async () => {
    if (!modalState) return;
    setFormError(null);
    const trimmedName = modalState.name.trim();
    if (trimmedName.length < 2 || trimmedName.length > 80) {
      setFormError('Category name must be 2–80 characters');
      return;
    }

    try {
      if (modalState.mode === 'create') {
        await createMutation.mutateAsync({
          name: trimmedName,
          description: modalState.description.trim() || undefined,
          parentId: modalState.parentId,
          sortOrder: modalState.sortOrder,
          code: modalState.code.trim() || undefined,
        });
        notifications.show({
          title: 'Category created',
          message: `"${trimmedName}" has been added.`,
          color: 'green',
        });
      } else if (modalState.id) {
        await updateMutation.mutateAsync({
          id: modalState.id,
          body: {
            name: trimmedName,
            description: modalState.description.trim() || null,
            sortOrder: modalState.sortOrder,
            isActive: modalState.isActive,
          },
        });
        notifications.show({
          title: 'Category updated',
          message: `"${trimmedName}" has been saved.`,
          color: 'green',
        });
      }
      setModalState(null);
    } catch (err) {
      const apiErr = err instanceof ApiError ? err : null;
      setFormError(apiErr?.friendlyMessage ?? 'Failed to save category');
    }
  };

  if (isLoading) return <ListSkeleton rows={6} />;
  if (isError) return <ErrorState error={error} onRetry={() => void refetch()} />;

  return (
    <Stack gap="md">
      <Group justify="space-between">
        <Text size="sm" c="dimmed">
          {data?.length ?? 0} top-level categories
        </Text>
        <Button leftSection={<IconPlus size={16} />} onClick={openCreateTop}>
          Add Category
        </Button>
      </Group>

      {!data || data.length === 0 ? (
        <EmptyState title="No categories yet" description="Create a category or import via CSV." />
      ) : (
        <Stack gap="xs">
          {data.map((parent) => {
            const isOpen = Boolean(expanded[parent.id]);
            return (
              <Card key={parent.id} withBorder padding="sm">
                <Group justify="space-between" wrap="nowrap">
                  <Group gap="xs" wrap="nowrap">
                    <ActionIcon
                      variant="subtle"
                      color="gray"
                      aria-label={`Toggle ${parent.name}`}
                      onClick={() => toggleExpand(parent.id)}
                    >
                      {isOpen ? <IconChevronDown size={16} /> : <IconChevronRight size={16} />}
                    </ActionIcon>
                    <div>
                      <Group gap="xs">
                        <Text fw={600}>{parent.name}</Text>
                        {parent.code ? (
                          <Badge size="xs" variant="light" color="gray">
                            {parent.code}
                          </Badge>
                        ) : null}
                        <Badge size="xs" color={parent.isActive ? 'green' : 'gray'}>
                          {parent.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </Group>
                      <Text size="xs" c="dimmed">
                        {parent.children.length} subcategories · {parent.productCount} products
                      </Text>
                    </div>
                  </Group>
                  <Group gap="xs">
                    <Button
                      size="xs"
                      variant="light"
                      leftSection={<IconFolderPlus size={14} />}
                      onClick={() => openCreateSub(parent)}
                    >
                      Add Subcategory
                    </Button>
                    <ActionIcon
                      variant="light"
                      aria-label={`Edit ${parent.name}`}
                      onClick={() => openEdit(parent)}
                    >
                      <IconEdit size={16} />
                    </ActionIcon>
                  </Group>
                </Group>

                <Collapse in={isOpen}>
                  <Stack gap="xs" mt="sm" pl={36}>
                    {parent.children.length === 0 ? (
                      <Text size="xs" c="dimmed">
                        No subcategories
                      </Text>
                    ) : (
                      parent.children.map((sub) => (
                        <Group
                          key={sub.id}
                          justify="space-between"
                          p="xs"
                          style={{
                            borderRadius: 6,
                            background: 'var(--mantine-color-gray-0)',
                          }}
                        >
                          <div>
                            <Group gap="xs">
                              <Text size="sm" fw={500}>
                                {sub.name}
                              </Text>
                              <Badge size="xs" color={sub.isActive ? 'green' : 'gray'}>
                                {sub.isActive ? 'Active' : 'Inactive'}
                              </Badge>
                            </Group>
                            <Text size="xs" c="dimmed">
                              {sub.productCount} products · Sort {sub.sortOrder}
                            </Text>
                          </div>
                          <ActionIcon
                            variant="subtle"
                            aria-label={`Edit ${sub.name}`}
                            onClick={() => openEdit(sub, parent.name)}
                          >
                            <IconEdit size={15} />
                          </ActionIcon>
                        </Group>
                      ))
                    )}
                  </Stack>
                </Collapse>
              </Card>
            );
          })}
        </Stack>
      )}

      <Modal
        opened={Boolean(modalState)}
        onClose={() => setModalState(null)}
        title={
          modalState?.mode === 'create'
            ? modalState.parentId
              ? `Add Subcategory under ${modalState.parentName}`
              : 'Add Top-Level Category'
            : `Edit Category${modalState?.parentName ? ` (${modalState.parentName})` : ''}`
        }
      >
        {modalState ? (
          <Stack gap="sm">
            {formError ? (
              <Text size="sm" c="red">
                {formError}
              </Text>
            ) : null}
            <TextInput
              label="Name"
              required
              value={modalState.name}
              onChange={(e) => setModalState({ ...modalState, name: e.currentTarget.value })}
            />
            {modalState.mode === 'create' ? (
              <TextInput
                label="Code (optional)"
                placeholder="e.g. CAT18"
                value={modalState.code}
                onChange={(e) => setModalState({ ...modalState, code: e.currentTarget.value })}
              />
            ) : null}
            <Textarea
              label="Description"
              value={modalState.description}
              onChange={(e) => setModalState({ ...modalState, description: e.currentTarget.value })}
            />
            <NumberInput
              label="Sort order"
              value={modalState.sortOrder}
              onChange={(val) =>
                setModalState({
                  ...modalState,
                  sortOrder: typeof val === 'number' ? val : 0,
                })
              }
            />
            {modalState.mode === 'edit' ? (
              <Switch
                label="Active (inactive categories are hidden from shops)"
                checked={modalState.isActive}
                onChange={(e) =>
                  setModalState({ ...modalState, isActive: e.currentTarget.checked })
                }
              />
            ) : null}
            <Group justify="flex-end" mt="sm">
              <Button variant="default" onClick={() => setModalState(null)}>
                Cancel
              </Button>
              <Button
                loading={createMutation.isPending || updateMutation.isPending}
                onClick={() => void handleSave()}
              >
                Save
              </Button>
            </Group>
          </Stack>
        ) : null}
      </Modal>
    </Stack>
  );
}
