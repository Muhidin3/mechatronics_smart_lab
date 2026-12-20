import { NativeTabs } from 'expo-router/native-tabs';

import { useColors } from '@/theme';

/** Open on My items after sign-in. */
export const unstable_settings = { initialRouteName: 'my-items' };

export default function StudentTabs() {
  const c = useColors();
  return (
    <NativeTabs tintColor={c.primary} backgroundColor={c.surface} labelStyle={{ selected: { color: c.primary } }}>
      <NativeTabs.Trigger name="my-items">
        <NativeTabs.Trigger.Label>My items</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="backpack" md="backpack" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="requests">
        <NativeTabs.Trigger.Label>Requests</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="doc.text" md="description" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="availability">
        <NativeTabs.Trigger.Label>Availability</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="shippingbox" md="inventory_2" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="profile">
        <NativeTabs.Trigger.Label>Profile</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="person.crop.circle" md="account_circle" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
