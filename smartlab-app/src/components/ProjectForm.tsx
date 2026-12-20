import { searchTerms } from '@/lib/search';
import { useMutation, useQuery } from '@tanstack/react-query';
import { randomUUID } from 'expo-crypto';
import { useState } from 'react';
import { View } from 'react-native';

import { api, ConceptNote, errorMessage, ProjectInput } from '@/api';
import { QueryStatus } from '@/components/QueryStatus';
import { Banner, Button, Card, Row, Screen, Segmented, Stepper, Text, TextField } from '@/components/ui';
import { pickPdf } from '@/lib/project-pdf';
import { qk } from '@/lib/query';
import { space, useColors } from '@/theme';

export function ProjectForm({ owner, close }: { owner: string; close: (submitted: boolean) => void }) {
  const c = useColors();
  const [key] = useState(randomUUID);
  const [title, setTitle] = useState('');
  const [team, setTeam] = useState('');
  const [text, setText] = useState('');
  const [pdf, setPdf] = useState<ConceptNote>();
  const [upload, setUpload] = useState(false);
  const [search, setSearch] = useState('');
  const [counts, setCounts] = useState<Record<string, number>>({});
  const catalog = useQuery({ queryKey: qk.itemTypes(), queryFn: () => api.listItemTypes({}), staleTime: 0 });
  const picker = useMutation({
    mutationFn: pickPdf,
    onSuccess: (file) => {
      if (file) setPdf(file);
    },
  });
  const submit = useMutation({
    mutationFn: (input: ProjectInput) => api.submitProject(input, key),
    onSuccess: () => close(true),
    onError: () => {
      void catalog.refetch();
    },
  });
  const members = team
    .split(/[,\n]/)
    .map((m) => m.trim())
    .filter(Boolean);
  const duplicates = new Set([owner, ...members].map((m) => m.toLowerCase())).size !== members.length + 1;
  const note: ConceptNote | undefined = upload
    ? pdf
    : text.trim()
      ? { kind: 'text', text: text.trim() }
      : undefined;
  const stock = catalog.data ?? [];
  const match = searchTerms(search);
  const matches = stock.filter((t) => match(t.name, t.category));
  const chosen = stock.filter((t) => counts[t.id] > 0);
  const validTeam = members.length > 0 && !duplicates && members.every((m) => m.length <= 100);
  const validItems = chosen.length > 0 && chosen.every((t) => counts[t.id] <= t.availableQty);
  const steps = [!!title.trim() && !!note, validTeam, validItems];

  return (
    <Screen scroll edges={['top', 'bottom']}>
      <Row style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <Text variant="title">New request</Text>
        <Button variant="ghost" title="Cancel" disabled={submit.isPending} onPress={() => close(false)} />
      </Row>
      <Text variant="small" accessibilityLiveRegion="polite">{steps.filter(Boolean).length} of 3 sections complete</Text>
      <Row>
        {steps.map((ready, i) => (
          <View
            key={i}
            style={{ height: 4, flex: 1, borderRadius: 2, backgroundColor: ready ? c.success : c.border }}
          />
        ))}
      </Row>
      <Card>
        <Text variant="heading">Concept note</Text>
        <TextField
          label="Project title"
          maxLength={120}
          value={title}
          onChangeText={setTitle}
          placeholder="e.g. Smart irrigation"
        />
        <Segmented
          value={upload ? 'pdf' : 'text'}
          onChange={(kind) => setUpload(kind === 'pdf')}
          options={[{ value: 'text', label: 'Write' }, { value: 'pdf', label: 'Upload PDF' }]}
        />
        {upload ? (
          <>
            <Text variant="small">{pdf?.kind === 'pdf' ? pdf.name : 'One PDF up to 2 MB'}</Text>
            <Button
              title={pdf ? 'Replace PDF' : 'Choose PDF'}
              variant="secondary"
              loading={picker.isPending}
              onPress={() => picker.mutate()}
            />
            {picker.error && <Banner tone="danger" title="Choose a valid PDF up to 2 MB." />}
          </>
        ) : (
          <TextField
            label="Concept note"
            multiline
            maxLength={6000}
            value={text}
            onChangeText={setText}
            placeholder="Describe the problem, your approach and how you will use the equipment"
          />
        )}
      </Card>
      <Card>
        <Text variant="heading">Project team</Text>
        <Text variant="small">Project lead · {owner}</Text>
        <TextField
          label="Group members"
          placeholder="Names, separated by commas"
          value={team}
          onChangeText={setTeam}
          error={
            duplicates
              ? 'List each teammate once and leave out your own name.'
              : members.some((m) => m.length > 100)
                ? 'Use up to 100 characters per name.'
                : undefined
          }
        />
        <Text variant="small">Include at least one teammate</Text>
      </Card>
      <Card>
        <Text variant="heading">Equipment</Text>
        <TextField
          search
          label="Find equipment"
          value={search}
          onChangeText={setSearch}
          placeholder="Name or category"
        />
        <QueryStatus query={catalog} />
        {catalog.isPending && <Text>Loading inventory…</Text>}
        {catalog.error && <Button variant="secondary" title="Retry" onPress={() => void catalog.refetch()} />}
        {!matches.length && catalog.data && <Text variant="muted">No equipment found</Text>}
        {matches.map((t) => (
          <Row key={t.id} style={{ paddingVertical: space.md, borderBottomWidth: 1, borderColor: c.border }}>
            <View style={{ flex: 1, gap: space.xs }}>
              <Text style={{ fontWeight: '500' }}>{t.name}</Text>
              <Text variant="small">{t.availableQty} available</Text>
            </View>
            <Stepper item={t.name}
              value={counts[t.id] ?? 0}
              max={t.availableQty}
              onChange={(n) => setCounts({ ...counts, [t.id]: n })}
            />
          </Row>
        ))}
      </Card>
      <Text variant="heading">Request summary</Text>
      {chosen.map((t) => (
        <Text key={t.id}>
          {counts[t.id]} × {t.name}
        </Text>
      ))}
      {!steps[0] && <Text variant="muted">Add a title and a concept note</Text>}
      {!validTeam && <Text variant="muted">Check the team list and include at least one teammate</Text>}
      {!validItems && <Text variant="muted">Select equipment within the available quantities</Text>}
      {submit.error && <Banner tone="danger" title={errorMessage(submit.error)} />}
      <Button
        title="Submit for review"
        loading={submit.isPending}
        disabled={!steps.every(Boolean) || picker.isPending}
        onPress={() =>
          note &&
          submit.mutate({
            title: title.trim(),
            members,
            note,
            items: chosen.map((t) => ({ itemTypeId: t.id, qty: counts[t.id] })),
          })
        }
      />
    </Screen>
  );
}
