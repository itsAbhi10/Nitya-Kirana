import { MantineProvider } from '@mantine/core';
import { ModalsProvider } from '@mantine/modals';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { ShopDetail } from '../../api/admin-api';
import { ReviewPanel } from './ReviewPanel';

const pendingShop: ShopDetail = {
  id: 'shop-1',
  name: 'Gupta Kirana',
  addressLine: '12 MG Road',
  city: 'Bengaluru',
  state: 'Karnataka',
  pincode: '560038',
  shopActLicenceNumber: 'KA/BLR/2026/1',
  shopActExpiryDate: '2029-12-31',
  fssaiNumber: '11223344556677',
  fssaiExpiryDate: '2029-12-31',
  status: 'PENDING_REVIEW',
  rejectionReason: null,
  suspensionReason: null,
  submittedAt: '2026-12-17T10:00:00.000Z',
  reviewedAt: null,
  reviewedByUserId: null,
  createdAt: '2026-12-17T09:00:00.000Z',
  owner: {
    id: 'owner-1',
    ownerName: 'Ramesh Gupta',
    phone: '+919876543211',
    email: null,
  },
  documents: [],
  reviewEvents: [],
};

function renderReviewPanel() {
  const qc = new QueryClient();
  return render(
    <MantineProvider>
      <ModalsProvider>
        <QueryClientProvider client={qc}>
          <ReviewPanel shop={pendingShop} />
        </QueryClientProvider>
      </ModalsProvider>
    </MantineProvider>,
  );
}

describe('ReviewPanel', () => {
  it('keeps Approve disabled until both verification checkboxes are ticked', async () => {
    renderReviewPanel();
    const user = userEvent.setup();

    const approveBtn = screen.getByRole('button', { name: /^approve$/i });
    expect(approveBtn).toBeDisabled();

    await user.click(screen.getByLabelText(/shop act licence verified/i));
    expect(approveBtn).toBeDisabled();

    await user.click(screen.getByLabelText(/fssai verified/i));
    expect(approveBtn).toBeEnabled();
  });

  it('validates minimum 10-char rejection reason in Reject modal', async () => {
    renderReviewPanel();
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: /^reject$/i }));
    const textarea = await screen.findByLabelText(/rejection reason/i);
    await user.type(textarea, 'too short');
    await user.click(screen.getByRole('button', { name: /confirm reject/i }));

    expect(await screen.findByText(/reason must be at least 10 characters/i)).toBeInTheDocument();
  });
});
