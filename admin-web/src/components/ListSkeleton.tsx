import { Skeleton, Stack } from '@mantine/core';

export function ListSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <Stack gap="sm">
      {Array.from({ length: rows }).map((_, idx) => (
        <Skeleton key={idx} height={42} radius="sm" />
      ))}
    </Stack>
  );
}
