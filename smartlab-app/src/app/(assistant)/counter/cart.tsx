import { useMutation } from '@tanstack/react-query';
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { api, errorMessage } from '@/api';
import { Banner, Button, Card, Row, Screen, Stepper, Tag, Text } from '@/components/ui';
import { cartLineCount, useCart } from '@/features/checkout/cart-store';
import { feedback } from '@/lib/feedback';
import { parseManualItem, ScanResult } from '@/scanner/parse-qr';
import { ScannerView } from '@/scanner/ScannerView';
import { space, useColors } from '@/theme';

type Flash = { tone: 'success' | 'warning' | 'danger'; text: string } | null;

export default function CartScreen() {
  const c = useColors();
  const cart = useCart();
  const [discarding, setDiscarding] = useState(false);
  const [flash, setFlash] = useState<Flash>(null);

  const lookup = useMutation({
    mutationFn: (tag: string) => api.getItemByTag(tag),
    onSuccess: (item) => {
      if (item.status !== 'AVAILABLE') {
        feedback.error();
        const why = item.status === 'ON_LOAN' ? 'is already on loan' : item.status === 'DAMAGED' ? 'is marked damaged' : 'is retired';
        setFlash({ tone: 'danger', text: `${item.typeName} ${item.assetTag} ${why}.` });
        return;
      }
      if (cart.addItem(item) === 'duplicate') {
        feedback.error();
        setFlash({ tone: 'warning', text: `${item.assetTag} is already in the list.` });
      } else {
        feedback.success();
        setFlash({ tone: 'success', text: `Added ${item.typeName} ${item.assetTag}` });
      }
    },
    onError: (err) => {
      feedback.error();
      setFlash({ tone: 'danger', text: errorMessage(err) });
    },
  });

  if (!cart.student) return <Redirect href="/counter/checkout" />;

  const onScan = (r: ScanResult) => {
    if (r.kind === 'item') lookup.mutate(r.assetTag);
    else {
      feedback.error();
      setFlash({ tone: 'warning', text: r.kind === 'student' ? 'That looks like an ID card. Scan item labels now.' : 'Not a SmartLab item label.' });
    }
  };

  const cancel = () => {
    cart.reset();
    router.dismissTo('/counter');
  };

  const count = cartLineCount(cart);

  return (
    <Screen scroll>
      <Card>
        <Text variant="small">Borrower</Text>
        <Text variant="title">{cart.student.fullName}</Text>
        <Tag code={cart.student.fileNumber} />
        <Text variant="small">Check the photo on the card</Text>
      </Card>

      <ScannerView
        screen="checkout-item"
        hint="Scan each item label"
        onScan={onScan}
        paused={lookup.isPending || discarding}
        height={220}
        manualPlaceholder="e.g. ESP32-0007"
        parseManual={(t) => {
          const tag = parseManualItem(t);
          return tag ? { kind: 'item', assetTag: tag } : { kind: 'unknown', raw: t };
        }}
      />

      {flash ? <Banner tone={flash.tone} title={flash.text} /> : null}

      <Text variant="heading">Items ({count})</Text>
      {count === 0 ? <Text variant="muted">Scan labelled items or add small items from the catalog</Text> : null}

      {cart.items.map((item) => (
        <Card key={item.id} style={{ paddingVertical: space.md }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1, gap: space.xs }}>
              <Text>{item.typeName}</Text>
              <Tag code={item.assetTag} />
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${item.assetTag}`} onPress={() => cart.removeItem(item.id)} style={{ minHeight: 48, justifyContent: 'center' }}>
              <Text style={{ color: c.danger, fontWeight: '500' }}>Remove</Text>
            </Pressable>
          </Row>
        </Card>
      ))}

      {cart.bulk.map((b) => (
        <Card key={b.itemTypeId} style={{ paddingVertical: space.md }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <Text>{b.name}</Text>
              <Text variant="small">Small item · {b.availableQty} in stock</Text>
            </View>
            <Stepper item={b.name}
              value={b.qty}
              max={b.availableQty}
              onChange={(q) => cart.setBulkQty({ id: b.itemTypeId, name: b.name, availableQty: b.availableQty }, q)}
            />
          </Row>
        </Card>
      ))}

      <Button title="Add small items" icon="add" variant="secondary" onPress={() => router.push('/counter/small-items')} />
      <Button title={`Continue (${count})`} onPress={() => router.push('/counter/confirm')} disabled={count === 0 || lookup.isPending || discarding} />
      {discarding ? (
        <Banner tone="warning" title="Discard this checkout and all its items?">
          <Button title="Keep cart" variant="secondary" onPress={() => setDiscarding(false)} />
          <Button title="Discard cart" variant="danger" onPress={cancel} />
        </Banner>
      ) : (
        <Button title="Cancel checkout" variant="ghost" disabled={lookup.isPending}
          onPress={() => count ? setDiscarding(true) : cancel()} />
      )}
    </Screen>
  );
}
