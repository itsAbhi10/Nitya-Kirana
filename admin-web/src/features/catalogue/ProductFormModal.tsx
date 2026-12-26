import {
  Alert,
  Badge,
  Box,
  Button,
  Divider,
  FileInput,
  Group,
  Image,
  Modal,
  NumberInput,
  Select,
  SimpleGrid,
  Stack,
  Switch,
  Text,
  TextInput,
  Textarea,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconCheck, IconPhoto, IconUpload } from '@tabler/icons-react';
import { useMemo, useState } from 'react';
import type { AdminProduct, PackSizeUnit, ProductDietType } from '../../api/admin-catalogue-api';
import { ApiError } from '../../api/error';
import { paiseToEditableRupees, parseRupeesToPaise, resolveMediaUrl } from '../../lib/money';
import {
  useCategoriesQuery,
  useCreateProductMutation,
  useUpdateProductMutation,
  useUploadProductImageMutation,
  useVerifyTaxMutation,
} from './useCatalogue';

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);

interface ProductFormModalProps {
  opened: boolean;
  product: AdminProduct | null;
  onClose: () => void;
}

export function ProductFormModal({ opened, product, onClose }: ProductFormModalProps) {
  const { data: categories } = useCategoriesQuery();
  const createMutation = useCreateProductMutation();
  const updateMutation = useUpdateProductMutation();
  const uploadImageMutation = useUploadProductImageMutation();
  const verifyTaxMutation = useVerifyTaxMutation();

  const [currentProduct, setCurrentProduct] = useState<AdminProduct | null>(product);
  const [imageCacheBump, setImageCacheBump] = useState(0);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [code, setCode] = useState(() => product?.code ?? '');
  const [name, setName] = useState(() => product?.name ?? '');
  const [categoryId, setCategoryId] = useState<string | null>(() => product?.categoryId ?? null);
  const [brand, setBrand] = useState(() => product?.brand ?? '');
  const [description, setDescription] = useState(() => product?.description ?? '');
  const [packSizeValue, setPackSizeValue] = useState<number | string>(
    () => product?.packSizeValue ?? 1,
  );
  const [packSizeUnit, setPackSizeUnit] = useState<PackSizeUnit>(
    () => product?.packSizeUnit ?? 'KG',
  );
  const [dietType, setDietType] = useState<ProductDietType>(
    () => product?.dietType ?? 'UNSPECIFIED',
  );
  const [soldLooseCandidate, setSoldLooseCandidate] = useState(
    () => product?.soldLooseCandidate ?? false,
  );
  const [referenceMrpRupees, setReferenceMrpRupees] = useState(() =>
    product && product.referenceMrpPaise !== null
      ? paiseToEditableRupees(product.referenceMrpPaise)
      : '',
  );
  const [barcode, setBarcode] = useState(() => product?.barcode ?? '');
  const [hsnCode, setHsnCode] = useState(() => product?.hsnCode ?? '');
  const [gstRatePercent, setGstRatePercent] = useState<number | string>(() =>
    product && product.gstRatePercent !== null ? product.gstRatePercent : '',
  );

  const categoryOptions = useMemo(() => {
    if (!categories) return [];
    const options: { value: string; label: string }[] = [];
    for (const parent of categories) {
      options.push({ value: parent.id, label: parent.name });
      for (const child of parent.children) {
        options.push({ value: child.id, label: `${parent.name} > ${child.name}` });
      }
    }
    return options;
  }, [categories]);

  const handleSubmit = async () => {
    setFormError(null);

    const trimmedName = name.trim();
    if (trimmedName.length < 2 || trimmedName.length > 120) {
      setFormError('Product name must be 2–120 characters.');
      return;
    }
    if (!categoryId) {
      setFormError('Please select a category.');
      return;
    }

    const packVal = Number(packSizeValue);
    if (!Number.isFinite(packVal) || packVal <= 0) {
      setFormError('Pack size must be greater than 0.');
      return;
    }

    let refMrpPaise: number | null = null;
    if (referenceMrpRupees.trim() !== '') {
      const parsed = parseRupeesToPaise(referenceMrpRupees);
      if (parsed === null) {
        setFormError('Reference MRP must be a valid non-negative rupee amount (e.g. 60 or 60.50).');
        return;
      }
      refMrpPaise = parsed;
    }

    const trimmedBarcode = barcode.trim();
    if (trimmedBarcode && !/^\d{8,14}$/.test(trimmedBarcode)) {
      setFormError('Barcode must be 8–14 digits.');
      return;
    }

    const trimmedHsn = hsnCode.trim();
    if (trimmedHsn && !/^(\d{4}|\d{6}|\d{8})$/.test(trimmedHsn)) {
      setFormError('HSN code must be 4, 6, or 8 digits.');
      return;
    }

    let gstNum: number | null = null;
    if (gstRatePercent !== '' && gstRatePercent !== undefined) {
      const parsedGst = Number(gstRatePercent);
      if (!Number.isFinite(parsedGst) || parsedGst < 0 || parsedGst > 40) {
        setFormError('GST rate must be between 0 and 40.');
        return;
      }
      gstNum = parsedGst;
    }

    try {
      if (currentProduct) {
        const updated = await updateMutation.mutateAsync({
          id: currentProduct.id,
          body: {
            name: trimmedName,
            categoryId,
            brand: brand.trim() || null,
            description: description.trim() || null,
            packSizeValue: packVal,
            packSizeUnit,
            dietType,
            soldLooseCandidate,
            referenceMrpPaise: refMrpPaise,
            barcode: trimmedBarcode || null,
            hsnCode: trimmedHsn || null,
            gstRatePercent: gstNum,
          },
        });
        setCurrentProduct(updated);
        notifications.show({
          title: 'Product updated',
          message: `"${updated.name}" saved.`,
          color: 'green',
        });
        onClose();
      } else {
        const created = await createMutation.mutateAsync({
          code: code.trim() || undefined,
          name: trimmedName,
          categoryId,
          brand: brand.trim() || undefined,
          description: description.trim() || undefined,
          packSizeValue: packVal,
          packSizeUnit,
          dietType,
          soldLooseCandidate,
          referenceMrpPaise: refMrpPaise ?? undefined,
          barcode: trimmedBarcode || undefined,
          hsnCode: trimmedHsn || undefined,
          gstRatePercent: gstNum ?? undefined,
        });
        notifications.show({
          title: 'Product created',
          message: `"${created.name}" created.`,
          color: 'green',
        });
        onClose();
      }
    } catch (err) {
      const apiErr = err instanceof ApiError ? err : null;
      setFormError(apiErr?.friendlyMessage ?? 'Failed to save product');
    }
  };

  const handleImageUpload = async () => {
    if (!currentProduct || !imageFile) return;
    setImageError(null);

    if (!ALLOWED_IMAGE_MIMES.has(imageFile.type)) {
      setImageError('Only JPG, PNG, and WebP images are allowed.');
      return;
    }
    if (imageFile.size > MAX_IMAGE_BYTES) {
      setImageError('Image exceeds the maximum allowed size of 2 MB.');
      return;
    }

    try {
      const updated = await uploadImageMutation.mutateAsync({
        id: currentProduct.id,
        file: imageFile,
      });
      setCurrentProduct(updated);
      setImageCacheBump((n) => n + 1);
      setImageFile(null);
      notifications.show({
        title: 'Image uploaded',
        message: 'Product image re-encoded to WebP and updated.',
        color: 'green',
      });
    } catch (err) {
      const apiErr = err instanceof ApiError ? err : null;
      setImageError(apiErr?.friendlyMessage ?? 'Failed to upload image');
    }
  };

  const handleVerifyTax = async () => {
    if (!currentProduct) return;
    try {
      const updated = await verifyTaxMutation.mutateAsync(currentProduct.id);
      setCurrentProduct(updated);
      notifications.show({
        title: 'Tax verified',
        message: `HSN ${updated.hsnCode} and GST ${updated.gstRatePercent}% marked verified.`,
        color: 'green',
      });
    } catch (err) {
      const apiErr = err instanceof ApiError ? err : null;
      setFormError(apiErr?.friendlyMessage ?? 'Unable to verify tax');
    }
  };

  const previewUrl = resolveMediaUrl(currentProduct?.imageUrls?.medium, imageCacheBump);

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={currentProduct ? `Edit Product — ${currentProduct.name}` : 'Create Master Product'}
      size="lg"
    >
      <Stack gap="sm">
        {formError ? (
          <Alert color="red" title="Validation / Save Error">
            {formError}
          </Alert>
        ) : null}

        <SimpleGrid cols={2}>
          <TextInput
            label="Product Name"
            required
            value={name}
            onChange={(e) => setName(e.currentTarget.value)}
          />
          <TextInput
            label="Product Code"
            placeholder="e.g. GROC300"
            disabled={Boolean(currentProduct)}
            value={code}
            onChange={(e) => setCode(e.currentTarget.value.toUpperCase())}
          />
        </SimpleGrid>

        <SimpleGrid cols={2}>
          <Select
            label="Category / Subcategory"
            required
            searchable
            data={categoryOptions}
            value={categoryId}
            onChange={setCategoryId}
          />
          <TextInput
            label="Brand"
            value={brand}
            onChange={(e) => setBrand(e.currentTarget.value)}
          />
        </SimpleGrid>

        <SimpleGrid cols={3}>
          <NumberInput
            label="Pack Quantity"
            required
            min={0.001}
            decimalScale={3}
            value={packSizeValue}
            onChange={setPackSizeValue}
          />
          <Select
            label="Pack Unit"
            required
            data={[
              { value: 'G', label: 'g' },
              { value: 'KG', label: 'kg' },
              { value: 'ML', label: 'ml' },
              { value: 'L', label: 'l' },
              { value: 'PC', label: 'pc' },
              { value: 'M', label: 'm' },
            ]}
            value={packSizeUnit}
            onChange={(v) => setPackSizeUnit((v as PackSizeUnit) || 'KG')}
          />
          <Select
            label="Diet Type"
            data={[
              { value: 'UNSPECIFIED', label: 'Unspecified' },
              { value: 'VEG', label: 'Veg' },
              { value: 'NON_VEG', label: 'Non-Veg' },
              { value: 'NOT_APPLICABLE', label: 'Not Applicable' },
            ]}
            value={dietType}
            onChange={(v) => setDietType((v as ProductDietType) || 'UNSPECIFIED')}
          />
        </SimpleGrid>

        <SimpleGrid cols={4}>
          <TextInput
            label="Reference MRP (₹)"
            placeholder="e.g. 60.00"
            value={referenceMrpRupees}
            onChange={(e) => setReferenceMrpRupees(e.currentTarget.value)}
          />
          <TextInput
            label="Barcode"
            placeholder="8-14 digits"
            value={barcode}
            onChange={(e) => setBarcode(e.currentTarget.value)}
          />
          <TextInput
            label="HSN Code"
            placeholder="4, 6, or 8 digits"
            value={hsnCode}
            onChange={(e) => setHsnCode(e.currentTarget.value)}
          />
          <NumberInput
            label="GST %"
            min={0}
            max={40}
            decimalScale={2}
            value={gstRatePercent}
            onChange={setGstRatePercent}
          />
        </SimpleGrid>

        <Textarea
          label="Description"
          value={description}
          onChange={(e) => setDescription(e.currentTarget.value)}
        />

        <Group justify="space-between">
          <Switch
            label="Sold loose candidate"
            checked={soldLooseCandidate}
            onChange={(e) => setSoldLooseCandidate(e.currentTarget.checked)}
          />
          {currentProduct ? (
            <Group gap="xs">
              <Badge color={currentProduct.taxVerified ? 'green' : 'yellow'}>
                {currentProduct.taxVerified ? 'Tax Verified' : 'Tax Unverified'}
              </Badge>
              {!currentProduct.taxVerified ? (
                <Button
                  size="xs"
                  variant="light"
                  leftSection={<IconCheck size={14} />}
                  loading={verifyTaxMutation.isPending}
                  onClick={() => void handleVerifyTax()}
                >
                  Verify Tax
                </Button>
              ) : null}
            </Group>
          ) : null}
        </Group>

        {currentProduct ? (
          <>
            <Divider my="xs" label="Product Image (WebP)" />
            <Group align="flex-start" wrap="nowrap">
              <Box
                w={120}
                h={120}
                style={{
                  border: '1px solid var(--mantine-color-gray-3)',
                  borderRadius: 8,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'hidden',
                  flexShrink: 0,
                  background: 'var(--mantine-color-gray-0)',
                }}
              >
                {previewUrl ? (
                  <Image src={previewUrl} alt={currentProduct.name} w={120} h={120} fit="contain" />
                ) : (
                  <IconPhoto size={36} color="var(--mantine-color-gray-5)" />
                )}
              </Box>
              <Stack gap="xs" style={{ flex: 1 }}>
                <FileInput
                  label="Upload / Replace Image (JPG, PNG, WebP · max 2 MB)"
                  placeholder="Choose image file"
                  accept="image/jpeg,image/png,image/webp"
                  value={imageFile}
                  onChange={(f) => {
                    setImageError(null);
                    setImageFile(f);
                  }}
                />
                {imageError ? (
                  <Text size="xs" c="red">
                    {imageError}
                  </Text>
                ) : null}
                <Group>
                  <Button
                    size="xs"
                    leftSection={<IconUpload size={14} />}
                    disabled={!imageFile}
                    loading={uploadImageMutation.isPending}
                    onClick={() => void handleImageUpload()}
                  >
                    Upload Image
                  </Button>
                </Group>
              </Stack>
            </Group>
          </>
        ) : null}

        <Group justify="flex-end" mt="md">
          <Button variant="default" onClick={onClose}>
            Cancel
          </Button>
          <Button
            loading={createMutation.isPending || updateMutation.isPending}
            onClick={() => void handleSubmit()}
          >
            {currentProduct ? 'Save Changes' : 'Create Product'}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
