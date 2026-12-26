import { zodResolver } from '@hookform/resolvers/zod';
import { Button, Chip, Group, Modal, Stack, Text, Textarea } from '@mantine/core';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { QUICK_REJECT_REASONS } from '../../lib/constants';

const rejectSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(10, 'Reason must be at least 10 characters')
    .max(500, 'Reason must be at most 500 characters'),
});

type RejectFormValues = z.infer<typeof rejectSchema>;

export function RejectModal({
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
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<RejectFormValues>({
    resolver: zodResolver(rejectSchema),
    defaultValues: { reason: '' },
  });

  const currentReason = watch('reason');

  const handleChipClick = (chipReason: string) => {
    setValue('reason', chipReason, { shouldValidate: true });
  };

  const submit = async (values: RejectFormValues) => {
    await onConfirm(values.reason);
    reset();
    onClose();
  };

  return (
    <Modal opened={opened} onClose={onClose} title="Reject Shop Application" centered>
      <form onSubmit={handleSubmit(submit)} noValidate>
        <Stack gap="md">
          <Stack gap="xs">
            <Text size="xs" c="dimmed" fw={600}>
              Quick reasons
            </Text>
            <Group gap="xs">
              {QUICK_REJECT_REASONS.map((chip) => (
                <Chip
                  key={chip}
                  size="xs"
                  checked={currentReason === chip}
                  onChange={() => handleChipClick(chip)}
                >
                  {chip}
                </Chip>
              ))}
            </Group>
          </Stack>

          <Textarea
            label="Rejection reason (visible to shop owner)"
            placeholder="Explain what needs to be corrected (10-500 characters)"
            minRows={3}
            required
            {...register('reason')}
            error={errors.reason?.message}
          />

          <Group justify="flex-end">
            <Button variant="default" onClick={onClose} disabled={isPending}>
              Cancel
            </Button>
            <Button type="submit" color="red" loading={isPending}>
              Confirm Reject
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
