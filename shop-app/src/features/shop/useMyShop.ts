import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { Alert } from 'react-native';
import { shopkeeperApi, type ShopDetails, type ShopDocumentType } from '../../api/shopkeeper-api';
import type { ApiSchemas } from '../../api/client';
import { en } from '../../i18n/en';
import { buildSingleFileFormData, type PreparedUploadFile } from '../../lib/files';

export const MY_SHOP_QUERY_KEY = ['shopkeeper', 'shop', 'me'] as const;

export function useMyShopQuery(options?: { enabled?: boolean; refetchInterval?: number | false }) {
  return useQuery<ShopDetails>({
    queryKey: MY_SHOP_QUERY_KEY,
    queryFn: () => shopkeeperApi.getMyShop(),
    enabled: options?.enabled ?? true,
    refetchInterval: options?.refetchInterval ?? false,
  });
}

export function useUploadDocumentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ type, file }: { type: ShopDocumentType; file: PreparedUploadFile }) =>
      shopkeeperApi.uploadDocument(type, buildSingleFileFormData(file)),
    onSuccess: (updated) => {
      queryClient.setQueryData(MY_SHOP_QUERY_KEY, updated);
    },
  });
}

export function useUpdateShopMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: ApiSchemas['UpdateShopDto']) => shopkeeperApi.updateMyShop(body),
    onSuccess: (updated) => {
      queryClient.setQueryData(MY_SHOP_QUERY_KEY, updated);
    },
  });
}

export function useResubmitShopMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => shopkeeperApi.resubmit(),
    onSuccess: (updated) => {
      queryClient.setQueryData(MY_SHOP_QUERY_KEY, updated);
    },
  });
}

export function useDocumentViewer() {
  const [viewerImageUri, setViewerImageUri] = useState<string | null>(null);
  const [viewerTitle, setViewerTitle] = useState('');

  const openDocument = async (type: ShopDocumentType, originalName: string) => {
    try {
      const { uri, mimeType } = await shopkeeperApi.downloadDocument(type, originalName);
      if (mimeType.startsWith('image/')) {
        setViewerTitle(originalName);
        setViewerImageUri(uri);
      } else {
        const canShare = await Sharing.isAvailableAsync();
        if (canShare) {
          await Sharing.shareAsync(uri, { mimeType });
        } else {
          Alert.alert(en.common.appName, uri);
        }
      }
    } catch {
      Alert.alert(en.common.appName, en.files.downloadError);
    }
  };

  const closeViewer = () => {
    setViewerImageUri(null);
    setViewerTitle('');
  };

  return {
    viewerImageUri,
    viewerTitle,
    openDocument,
    closeViewer,
  };
}
