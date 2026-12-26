import {
  Alert,
  Badge,
  Button,
  FileInput,
  Group,
  Modal,
  ScrollArea,
  Stack,
  Table,
  Text,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconCheck, IconFileSpreadsheet, IconUpload } from '@tabler/icons-react';
import { useState } from 'react';
import type { CsvImportReport } from '../../api/admin-catalogue-api';
import { ApiError } from '../../api/error';
import { useImportProductsCsvMutation } from './useCatalogue';

interface CsvImportModalProps {
  opened: boolean;
  onClose: () => void;
}

export function CsvImportModal({ opened, onClose }: CsvImportModalProps) {
  const importMutation = useImportProductsCsvMutation();
  const [file, setFile] = useState<File | null>(null);
  const [dryRunReport, setDryRunReport] = useState<CsvImportReport | null>(null);
  const [finalReport, setFinalReport] = useState<CsvImportReport | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleClose = () => {
    setFile(null);
    setDryRunReport(null);
    setFinalReport(null);
    setErrorMessage(null);
    onClose();
  };

  const handleDryRun = async () => {
    if (!file) return;
    setErrorMessage(null);
    setDryRunReport(null);
    setFinalReport(null);
    try {
      const report = await importMutation.mutateAsync({ file, dryRun: true });
      setDryRunReport(report);
    } catch (err) {
      const apiErr = err instanceof ApiError ? err : null;
      setErrorMessage(apiErr?.friendlyMessage ?? 'Dry run validation failed');
    }
  };

  const handleCommit = async () => {
    if (!file || !dryRunReport || dryRunReport.errors.length > 0) return;
    setErrorMessage(null);
    try {
      const report = await importMutation.mutateAsync({ file, dryRun: false });
      setFinalReport(report);
      notifications.show({
        title: 'CSV import committed',
        message: `Created ${report.created}, updated ${report.updated}, unchanged ${report.unchanged}.`,
        color: 'green',
      });
    } catch (err) {
      const apiErr = err instanceof ApiError ? err : null;
      setErrorMessage(apiErr?.friendlyMessage ?? 'Commit import failed');
    }
  };

  const canCommit = Boolean(
    file && dryRunReport && dryRunReport.errors.length === 0 && !finalReport,
  );

  return (
    <Modal opened={opened} onClose={handleClose} title="Import Products CSV" size="xl">
      <Stack gap="md">
        <Text size="sm" c="dimmed">
          Step 1: Select a UTF-8 CSV file and run <strong>Validate (Dry Run)</strong>. Step 2:
          Commit only after 0 errors are reported.
        </Text>

        <FileInput
          label="Products CSV File (max 2 MB, 5,000 rows)"
          placeholder="Select .csv file"
          accept=".csv,text/csv"
          leftSection={<IconFileSpreadsheet size={16} />}
          value={file}
          onChange={(f) => {
            setFile(f);
            setDryRunReport(null);
            setFinalReport(null);
            setErrorMessage(null);
          }}
        />

        {errorMessage ? (
          <Alert color="red" title="Import Error">
            {errorMessage}
          </Alert>
        ) : null}

        {dryRunReport ? (
          <Stack gap="xs">
            <Group gap="xs">
              <Badge color="blue">Total rows: {dryRunReport.totalRows}</Badge>
              <Badge color="green">Would create: {dryRunReport.created}</Badge>
              <Badge color="cyan">Would update: {dryRunReport.updated}</Badge>
              <Badge color="gray">Unchanged: {dryRunReport.unchanged}</Badge>
              <Badge color={dryRunReport.errors.length > 0 ? 'red' : 'green'}>
                Errors: {dryRunReport.errors.length}
              </Badge>
            </Group>

            {dryRunReport.errors.length > 0 ? (
              <ScrollArea h={220}>
                <Table striped withTableBorder withColumnBorders>
                  <Table.Thead>
                    <Table.Tr>
                      <Table.Th>Row</Table.Th>
                      <Table.Th>Field</Table.Th>
                      <Table.Th>Message</Table.Th>
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody>
                    {dryRunReport.errors.map((err, idx) => (
                      <Table.Tr key={`${err.line}-${err.field}-${idx}`}>
                        <Table.Td>{err.line}</Table.Td>
                        <Table.Td>{err.field}</Table.Td>
                        <Table.Td>{err.message}</Table.Td>
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
              </ScrollArea>
            ) : (
              <Alert color="green" icon={<IconCheck size={16} />} title="Dry run passed">
                No validation errors found. You can now commit this import.
              </Alert>
            )}
          </Stack>
        ) : null}

        {finalReport ? (
          <Alert color="green" icon={<IconCheck size={16} />} title="Import committed">
            Total: {finalReport.totalRows} · Created: {finalReport.created} · Updated:{' '}
            {finalReport.updated} · Unchanged: {finalReport.unchanged} · Categories created:{' '}
            {finalReport.categoriesCreated} · Subcategories created:{' '}
            {finalReport.subcategoriesCreated}
          </Alert>
        ) : null}

        <Group justify="flex-end">
          <Button variant="default" onClick={handleClose}>
            Close
          </Button>
          <Button
            variant="light"
            leftSection={<IconUpload size={16} />}
            disabled={!file}
            loading={importMutation.isPending && !dryRunReport}
            onClick={() => void handleDryRun()}
          >
            Validate (Dry Run)
          </Button>
          <Button
            color="green"
            disabled={!canCommit}
            loading={importMutation.isPending && Boolean(dryRunReport)}
            onClick={() => void handleCommit()}
          >
            Commit Import
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
