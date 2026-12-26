import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { DocumentUploadCard } from './DocumentUploadCard';

jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(),
  requestMediaLibraryPermissionsAsync: jest.fn(),
  launchCameraAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
}));

jest.mock('expo-document-picker', () => ({
  getDocumentAsync: jest.fn(),
}));

jest.mock('../lib/files', () => ({
  processPickedImage: jest.fn(),
  processPickedPdf: jest.fn(),
}));

describe('DocumentUploadCard', () => {
  it('renders Not uploaded and Uploaded states with file info and remove button', async () => {
    const onRemove = jest.fn();
    const { rerender } = await render(
      <DocumentUploadCard title="Shop Act Licence" onSelectFile={jest.fn()} />,
    );

    expect(screen.getByText('Not uploaded')).toBeTruthy();

    await rerender(
      <DocumentUploadCard
        title="Shop Act Licence"
        selectedFile={{
          uri: 'file:///tmp/act.jpg',
          name: 'act.jpg',
          type: 'image/jpeg',
          sizeBytes: 2048,
        }}
        onSelectFile={jest.fn()}
        onRemoveFile={onRemove}
      />,
    );

    expect(screen.getByText('Uploaded')).toBeTruthy();
    expect(screen.getByText('act.jpg')).toBeTruthy();
    expect(screen.getByText('2.0 KB')).toBeTruthy();
    fireEvent.press(screen.getByText('Remove'));
    expect(onRemove).toHaveBeenCalled();
  });
});
