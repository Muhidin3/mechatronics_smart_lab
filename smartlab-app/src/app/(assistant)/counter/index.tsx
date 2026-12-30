import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { ActionRow } from '@/components/Brand';
import { OverdueRow } from '@/components/OverdueRow';
import { useQuery } from '@tanstack/react-query';
import { router, useIsFocused } from 'expo-router';
import { Pressable, View } from 'react-native';

import { api } from '@/api';
import { isOverdue, outstandingQty } from '@/api/types';
import { QueryStatus } from '@/components/QueryStatus';
import { Banner, Button, Row, Screen, Text } from '@/components/ui';
import { useSessionStore } from '@/features/auth/session-store';
import { cartLineCount, useCart } from '@/features/checkout/cart-store';
import { qk } from '@/lib/query';
import { radius, space, useColors } from '@/theme';

export default function Dashboard() {
  const c = useColors();
  const focused = useIsFocused();
  const user = useSessionStore(s => s.session?.user);
  const [discarding, setDiscarding] = useState(false);
  const cart = useCart();
  const loans = useQuery({
    queryKey: qk.loans(false),
    queryFn: () => api.listLoans({ overdueOnly: false }),
    enabled: focused,
    refetchInterval: 60000,
  });
  const projects = useQuery({
    queryKey: ['projects', user?.role, user?.id],
    queryFn: () => api.listProjects(),
    enabled: focused && !!user,
    refetchInterval: 30000,
  });
  const pending = projects.data?.filter(p => p.status === 'PENDING').length;
  const overdue = loans.data?.filter(loan => isOverdue(loan)).length;
  const itemsOut = loans.data?.reduce((total, loan) =>
    total + loan.lines.reduce((sum, line) => sum + outstandingQty(line), 0), 0);
  const borrowers = loans.data && new Set(loans.data.map(loan => loan.student.id)).size;
  const unfinished = cart.student && cartLineCount(cart) > 0;

  return (
    <Screen scroll>
      <Pressable accessibilityRole="button" accessibilityHint="View all open loans"
        onPress={() => router.navigate({ pathname: '/loans', params: { filter: 'all' } })}
        style={({ pressed }) => ({
          padding: space.lg, gap: space.lg, borderRadius: radius.lg,
          backgroundColor: c.primary, opacity: pressed ? 0.85 : 1,
        })}>
        <Row>
          <Ionicons name="stats-chart" size={20} color={c.primaryText} />
          <Text style={{ flex: 1, fontWeight: '600', color: c.primaryText }}>Lending overview</Text>
          <Ionicons name="arrow-forward" size={20} color={c.primaryText} />
        </Row>
        <Row style={{ alignItems: 'flex-start' }}>
          {[
            { label: 'Open loans', value: loans.data?.length },
            { label: 'Items out', value: itemsOut },
            { label: 'Borrowers', value: borrowers },
          ].map(({ label, value }) => (
            <View key={label} style={{ flex: 1, gap: space.xs }}>
              <Text style={{ color: c.primaryText, fontSize: 30, fontWeight: '700' }}>{value ?? '—'}</Text>
              <Text variant="small" style={{ color: c.primaryText }}>{label}</Text>
            </View>
          ))}
        </Row>
      </Pressable>
      <QueryStatus query={loans} />
      <OverdueRow count={overdue} failed={!!loans.error}
        onPress={() => router.navigate({ pathname: '/loans', params: { filter: 'overdue' } })} />
      <Text variant="heading">Quick actions</Text>
      {unfinished ? (
        <Banner tone="warning" title={`Unfinished checkout for ${cart.student!.fullName}`}>
          {discarding && <Text>Remove all items from this checkout?</Text>}
          <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.xs }}>
            <Button title={discarding ? 'Keep cart' : 'Continue'}
              onPress={() => discarding ? setDiscarding(false) : router.push('/counter/cart')} style={{ flex: 1 }} />
            <Button title={discarding ? 'Discard cart' : 'Discard'} variant={discarding ? 'danger' : 'secondary'}
              onPress={() => {
                if (discarding) cart.reset();
                setDiscarding(!discarding);
              }} style={{ flex: 1 }} />
          </View>
        </Banner>
      ) : null}

      <Row>
        {!unfinished && <Button title="Checkout" icon="scan-outline" style={{ flex: 1 }}
          onPress={() => router.push('/counter/checkout')} />}
        <Button title="Return" variant="secondary" icon="return-down-back-outline" style={{ flex: 1 }}
          onPress={() => router.push('/counter/return')} />
      </Row>
      <Text variant="heading">Students and projects</Text>
      <ActionRow icon="person-add-outline"
        title="Register student"
        subtitle="Link an AAU ID to a student account"
        onPress={() => router.push('/counter/register')}
      />

      <ActionRow icon="documents-outline" title="Review requests"
        subtitle={pending === undefined ? 'Check teams and equipment lists' :
          pending === 0 ? 'No pending requests' : `${pending} pending request${pending === 1 ? '' : 's'}`}
        onPress={() => router.navigate('/reviews')} />
      {projects.error && <QueryStatus query={projects} />}
    </Screen>
  );
}
