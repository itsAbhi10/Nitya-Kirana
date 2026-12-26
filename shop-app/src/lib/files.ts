import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { en } from '../i18n/en';

export const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
export const MAX_IMAGE_LONG_SIDE = 1600;
export const IMAGE_JPEG_QUALITY = 0.7;

export interface PreparedUploadFile {
  uri: string;
  name: string;
  type: 'image/jpeg' | 'application/pdf';
  sizeBytes: number;
}

export function isFileWithinSizeLimit(sizeBytes: number): boolean {
  return Number.isFinite(sizeBytes) && sizeBytes > 0 && sizeBytes <= MAX_FILE_SIZE_BYTES;
}

async function getFileSize(uri: string, fallbackSize?: number): Promise<number> {
  if (typeof fallbackSize === 'number' && fallbackSize > 0) {
    return fallbackSize;
  }
  const info = await FileSystem.getInfoAsync(uri);
  if (info.exists && typeof info.size === 'number') {
    return info.size;
  }
  return 0;
}

export async function processPickedImage(
  asset: ImagePicker.ImagePickerAsset,
): Promise<PreparedUploadFile> {
  const width = asset.width || 0;
  const height = asset.height || 0;
  const actions: ImageManipulator.Action[] = [];

  if (width > MAX_IMAGE_LONG_SIDE || height > MAX_IMAGE_LONG_SIDE) {
    if (width >= height) {
      actions.push({ resize: { width: MAX_IMAGE_LONG_SIDE } });
    } else {
      actions.push({ resize: { height: MAX_IMAGE_LONG_SIDE } });
    }
  }

  const manipulated = await ImageManipulator.manipulateAsync(asset.uri, actions, {
    compress: IMAGE_JPEG_QUALITY,
    format: ImageManipulator.SaveFormat.JPEG,
  });

  const sizeBytes = await getFileSize(manipulated.uri);
  if (!isFileWithinSizeLimit(sizeBytes)) {
    throw new Error(en.files.tooLarge);
  }

  const baseName = (asset.fileName || `document_${Date.now()}`).replace(/\.[^.]+$/, '');
  return {
    uri: manipulated.uri,
    name: `${baseName}.jpg`,
    type: 'image/jpeg',
    sizeBytes,
  };
}

export async function processPickedPdf(
  asset: DocumentPicker.DocumentPickerAsset,
): Promise<PreparedUploadFile> {
  const sizeBytes = await getFileSize(asset.uri, asset.size);
  if (!isFileWithinSizeLimit(sizeBytes)) {
    throw new Error(en.files.tooLarge);
  }

  return {
    uri: asset.uri,
    name: asset.name || `document_${Date.now()}.pdf`,
    type: 'application/pdf',
    sizeBytes,
  };
}

export function buildSingleFileFormData(file: PreparedUploadFile): FormData {
  const formData = new FormData();
  formData.append('file', {
    uri: file.uri,
    name: file.name,
    type: file.type,
  } as unknown as Blob);
  return formData;
}
