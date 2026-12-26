import { Stack } from 'expo-router';
import { en } from '../../src/i18n/en';

export default function ShopLayout() {
  return (
    <Stack>
      <Stack.Screen name="home" options={{ title: en.common.appName }} />
      <Stack.Screen name="orders/index" options={{ title: en.orders.title }} />
      <Stack.Screen name="orders/[orderId]" options={{ title: en.orders.detailTitle }} />
      <Stack.Screen name="my-items" options={{ title: en.catalogue.myItemsTitle }} />
      <Stack.Screen name="browse-catalogue" options={{ title: en.catalogue.browseTitle }} />
      <Stack.Screen name="custom-product" options={{ title: en.catalogue.customProductTitle }} />
      <Stack.Screen name="account" options={{ title: en.shop.accountTitle }} />
    </Stack>
  );
}
