import { Box, Button, Group, Image, Paper, Skeleton, Stack, Tabs, Text } from '@mantine/core';
import { IconDownload, IconExternalLink } from '@tabler/icons-react';
import { useEffect, useState } from 'react';
import { adminApi, type ShopDocumentMeta } from '../../api/admin-api';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';
import { formatBytes, formatDateTime } from '../../lib/format';

type DocTabType = 'SHOP_ACT_LICENCE' | 'FSSAI_LICENCE';

function SingleDocumentPane({
  shopId,
  doc,
}: {
  shopId: string;
  doc: ShopDocumentMeta | undefined;
}) {
  const [loadedDocId, setLoadedDocId] = useState<string | null>(null);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    if (!doc) {
      return;
    }

    let active = true;
    let objectUrl: string | null = null;

    void (async () => {
      try {
        const res = await adminApi.downloadDocumentBlob(shopId, doc.id);
        if (!active) {
          return;
        }
        objectUrl = URL.createObjectURL(res.blob);
        setBlobUrl(objectUrl);
        setMimeType(res.contentType);
        setError(null);
        setLoadedDocId(doc.id);
      } catch (err) {
        if (active) {
          setError(err);
          setLoadedDocId(doc.id);
        }
      }
    })();

    return () => {
      active = false;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [shopId, doc, reloadNonce]);

  const loading = Boolean(doc && loadedDocId !== doc.id);
  const activeBlobUrl = doc && loadedDocId === doc.id && !error ? blobUrl : null;

  if (!doc) {
    return (
      <EmptyState
        title="Document not uploaded"
        description="The shopkeeper has not uploaded this licence document yet."
      />
    );
  }

  const handleOpenNewTab = () => {
    if (activeBlobUrl) {
      window.open(activeBlobUrl, '_blank', 'noopener,noreferrer');
    }
  };

  const handleDownload = () => {
    if (!activeBlobUrl) {
      return;
    }
    const a = document.createElement('a');
    a.href = activeBlobUrl;
    a.download = doc.originalName;
    a.click();
  };

  return (
    <Stack gap="sm">
      <Group justify="space-between" wrap="wrap">
        <Stack gap={2}>
          <Text fw={600} size="sm">
            {doc.originalName}
          </Text>
          <Text size="xs" c="dimmed">
            {formatBytes(doc.sizeBytes)} · Uploaded {formatDateTime(doc.uploadedAt)}
          </Text>
        </Stack>
        <Group gap="xs">
          <Button
            size="xs"
            variant="light"
            leftSection={<IconExternalLink size={14} />}
            disabled={!activeBlobUrl}
            onClick={handleOpenNewTab}
          >
            Open in new tab
          </Button>
          <Button
            size="xs"
            variant="default"
            leftSection={<IconDownload size={14} />}
            disabled={!activeBlobUrl}
            onClick={handleDownload}
          >
            Download
          </Button>
        </Group>
      </Group>

      {loading ? <Skeleton height={420} radius="sm" /> : null}

      {error ? (
        <ErrorState
          error={error}
          title="Could not load document"
          onRetry={() => setReloadNonce((n) => n + 1)}
        />
      ) : null}

      {!loading && !error && activeBlobUrl ? (
        <Box
          style={{
            border: '1px solid var(--mantine-color-gray-3)',
            borderRadius: '8px',
            overflow: 'hidden',
            backgroundColor: 'var(--mantine-color-gray-1)',
          }}
        >
          {mimeType?.startsWith('image/') ? (
            <Image src={activeBlobUrl} alt={doc.originalName} mah={520} fit="contain" />
          ) : (
            <object
              data={activeBlobUrl}
              type={mimeType || 'application/pdf'}
              width="100%"
              height="520px"
              aria-label={doc.originalName}
            >
              <Stack p="md" align="center">
                <Text size="sm" c="dimmed">
                  PDF preview unavailable in this browser. Use Download or Open in new tab.
                </Text>
              </Stack>
            </object>
          )}
        </Box>
      ) : null}
    </Stack>
  );
}

export function DocumentViewer({
  shopId,
  documents,
}: {
  shopId: string;
  documents: ShopDocumentMeta[];
}) {
  const [activeTab, setActiveTab] = useState<DocTabType>('SHOP_ACT_LICENCE');

  const shopActDoc = documents.find((d) => d.type === 'SHOP_ACT_LICENCE' && d.isCurrent);
  const fssaiDoc = documents.find((d) => d.type === 'FSSAI_LICENCE' && d.isCurrent);

  return (
    <Paper withBorder p="md" radius="md">
      <Tabs
        value={activeTab}
        onChange={(val) => setActiveTab((val as DocTabType) || 'SHOP_ACT_LICENCE')}
      >
        <Tabs.List mb="md">
          <Tabs.Tab value="SHOP_ACT_LICENCE">Shop Act</Tabs.Tab>
          <Tabs.Tab value="FSSAI_LICENCE">FSSAI</Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel value="SHOP_ACT_LICENCE">
          <SingleDocumentPane shopId={shopId} doc={shopActDoc} />
        </Tabs.Panel>

        <Tabs.Panel value="FSSAI_LICENCE">
          <SingleDocumentPane shopId={shopId} doc={fssaiDoc} />
        </Tabs.Panel>
      </Tabs>
    </Paper>
  );
}
