import { zodResolver } from '@hookform/resolvers/zod';
import { Button, Group, Modal, Stack, Textarea } from '@mantine/core';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

const suspendSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(10, 'Reason must be at least 10 characters')
    .max(500, 'Reason must be at most 500 characters'),
});

type SuspendFormValues = z.infer<typeof suspendSchema>;

export function SuspendModal({
  opened,
  onClose,
  onConfirm,
  isPending,
}: {
  opened: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => Promise<void>;
  isPending: boolean;
}) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<SuspendFormValues>({
    resolver: zodResolver(suspendSchema),
    defaultValues: { reason: '' },
  });

  const submit = async (values: SuspendFormValues) => {
    await onConfirm(values.reason);
    reset();
    onClose();
  };

  return (
    <Modal opened={opened} onClose={onClose} title="Suspend Shop" centered>
      <form onSubmit={handleSubmit(submit)} noValidate>
        <Stack gap="md">
          <Textarea
            label="Suspension reason (visible to shop owner)"
            placeholder="Describe the reason for suspension (10-500 characters)"
            minRows={3}
            required
            {...register('reason')}
            error={errors.reason?.message}
          />

          <Group justify="flex-end">
            <Button variant="default" onClick={onClose} disabled={isPending}>
              Cancel
            </Button>
            <Button type="submit" color="orange" loading={isPending}>
              Confirm Suspend
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
