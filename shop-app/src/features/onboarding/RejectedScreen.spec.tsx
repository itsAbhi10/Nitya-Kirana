import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react-native';
import React from 'react';
import { RejectedScreen } from './RejectedScreen';
import * as useMyShopModule from '../shop/useMyShop';

jest.mock('../../components/DocumentUploadCard', () => ({
  DocumentUploadCard: () => null,
}));

jest.mock('../../components/DocumentViewerModal', () => ({
  DocumentViewerModal: () => null,
}));

function renderRejectedWithDocs(hasBothDocs: boolean) {
  jest.spyOn(useMyShopModule, 'useMyShopQuery').mockReturnValue({
    data: {
      id: 'shop-1',
      name: 'Gupta Kirana',
      addressLine: '12 MG Road',
      city: 'Bengaluru',
      state: 'Karnataka',
      pincode: '560038',
      shopActLicenceNumber: 'KA/12345',
      shopActExpiryDate: '2029-12-31',
      fssaiNumber: '11223344556677',
      fssaiExpiryDate: '2029-12-31',
      status: 'REJECTED',
      rejectionReason: 'Blurry FSSAI image',
      suspensionReason: null,
      submittedAt: '2026-12-17T10:00:00.000Z',
      reviewedAt: '2026-12-17T11:00:00.000Z',
      documents: hasBothDocs
        ? [
            {
              type: 'SHOP_ACT_LICENCE',
              originalName: 'act.pdf',
              mimeType: 'application/pdf',
              sizeBytes: 100,
              uploadedAt: '2026-12-17T10:00:00.000Z',
              isCurrent: true,
            },
            {
              type: 'FSSAI_LICENCE',
              originalName: 'fssai.pdf',
              mimeType: 'application/pdf',
              sizeBytes: 100,
              uploadedAt: '2026-12-17T10:00:00.000Z',
              isCurrent: true,
            },
          ]
        : [
            {
              type: 'SHOP_ACT_LICENCE',
              originalName: 'act.pdf',
              mimeType: 'application/pdf',
              sizeBytes: 100,
              uploadedAt: '2026-12-17T10:00:00.000Z',
              isCurrent: true,
            },
          ],
    },
    isError: false,
    error: null,
    refetch: jest.fn(),
    isRefetching: false,
  } as unknown as ReturnType<typeof useMyShopModule.useMyShopQuery>);

  const qc = new QueryClient();
  return render(
    <QueryClientProvider client={qc}>
      <RejectedScreen />
    </QueryClientProvider>,
  );
}

describe('RejectedScreen', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('disables Resubmit when a document is missing and enables it when both exist', async () => {
    const { unmount } = await renderRejectedWithDocs(false);
    expect(screen.getByText('Resubmit for Review')).toBeTruthy();
    expect(screen.getByText('Upload both Shop Act and FSSAI documents to resubmit.')).toBeTruthy();
    await unmount();

    await renderRejectedWithDocs(true);
    expect(screen.queryByText('Upload both Shop Act and FSSAI documents to resubmit.')).toBeNull();
  });
});
