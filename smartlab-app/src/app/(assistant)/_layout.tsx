import { NativeTabs } from 'expo-router/native-tabs';

import { useColors } from '@/theme';

/** The dashboard is the root of the counter workflow. */
export const unstable_settings = { initialRouteName: 'counter' };

export default function AssistantTabs() {
  const c = useColors();
  return (
    <NativeTabs
      labelVisibilityMode="labeled"
      disableTransparentOnScrollEdge
      backgroundColor={c.surface}
      indicatorColor={c.surfaceAlt}
      tintColor={c.primary}
      iconColor={{ default: c.textMuted, selected: c.primary }}
      labelStyle={{ default: { color: c.textMuted }, selected: { color: c.primary } }}
    >
      <NativeTabs.Trigger name="counter">
        <NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="house.fill" md="home" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="reviews">
        <NativeTabs.Trigger.Label>Reviews</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="doc.text" md="description" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="loans">
        <NativeTabs.Trigger.Label>Loans</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="list.bullet.clipboard" md="assignment" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="items">
        <NativeTabs.Trigger.Label>Items</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="shippingbox" md="inventory_2" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="account">
        <NativeTabs.Trigger.Label>Account</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="person.crop.circle" md="account_circle" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
