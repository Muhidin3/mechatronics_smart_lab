import { searchTerms } from '@/lib/search';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { api, Decision, errorMessage, Project } from '@/api';
import { ProjectForm } from '@/components/ProjectForm';
import { QueryStatus } from '@/components/QueryStatus';
import {
  Badge,
  Banner,
  Button,
  Card,
  EmptyState,
  Loading,
  Reveal,
  Row,
  Screen,
  Tag,
  Text,
  TextField,
} from '@/components/ui';
import { useSessionStore } from '@/features/auth/session-store';
import { formatDateTime } from '@/lib/dates';
import { openPdf } from '@/lib/project-pdf';
import { space, useColors } from '@/theme';

function ProjectCard({
  project: p,
  staff,
  update,
}: {
  project: Project;
  staff: boolean;
  update: (p: Project) => void;
}) {
  const c = useColors();
  const [expanded, setExpanded] = useState(false);
  const [feedback, setFeedback] = useState('');
  const pdf = useMutation({ mutationFn: () => openPdf(p.id) });
  const review = useMutation({
    mutationFn: (status: Decision['status']) => api.reviewProject(p.id, { status, feedback }),
    onSuccess: update,
  });
  const pending = p.status === 'PENDING';
  const approved = p.status === 'APPROVED';
  return (
    <Card>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        onPress={() => setExpanded(!expanded)}
        style={{ gap: space.md }}
      >
        <Row style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <Badge
            tone={pending ? 'warning' : approved ? 'success' : 'danger'}
            label={pending ? 'Pending' : approved ? 'Approved' : 'Declined'}
          />
          <Text variant="small">{formatDateTime(p.createdAt)}</Text>
        </Row>
        <Row>
          <View style={{ flex: 1, gap: space.xs }}>
            <Text variant="heading">{p.title}</Text>
            <Text variant="small">
              {staff ? p.student.fullName + ' · ' : ''}
              {p.members.length + 1} members · {p.items.length} equipment {p.items.length === 1 ? 'type' : 'types'}
            </Text>
          </View>
          <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} color={c.textMuted} size={20} />
        </Row>
      </Pressable>
      {expanded && p.items.map((item) => (
        <Row key={item.itemTypeId}>
          <Text style={{ flex: 1 }}>{item.name}</Text>
          <Text style={{ fontWeight: '500', fontVariant: ['tabular-nums'] }}>× {item.qty}</Text>
        </Row>
      ))}
      {!!p.feedback && (
        <Banner tone="info" title="Assistant feedback">
          <Text>{p.feedback}</Text>
        </Banner>
      )}
      {expanded && (
        <Reveal>
          <Text variant="heading">Project team</Text>
          <Row style={{ flexWrap: 'wrap' }}>
            <Text>{p.student.fullName}</Text>
            <Tag code={p.student.fileNumber} />
          </Row>
          <Text>{p.members.join(', ')}</Text>
          <Text variant="heading">Concept note</Text>
          {p.note.kind === 'text' ? (
            <Text selectable style={{ lineHeight: 24 }}>
              {p.note.text}
            </Text>
          ) : (
            <>
              <Text variant="small">{p.note.name}</Text>
              <Button
                title="Open or save PDF"
                variant="secondary"
                loading={pdf.isPending}
                onPress={() => pdf.mutate()}
              />
              {pdf.error && <Banner tone="danger" title="Could not open the PDF. Try again." />}
            </>
          )}
          {staff && pending && (
            <>
              <TextField label="Feedback (optional)" value={feedback} onChangeText={setFeedback} maxLength={500} />
              <Text variant="small">Approval leaves stock unchanged until checkout</Text>
              {review.error && <Banner tone="danger" title={errorMessage(review.error)} />}
              <Row>
                <Button
                  title="Decline"
                  variant="dangerQuiet"
                  style={{ flex: 1 }}
                  disabled={review.isPending}
                  onPress={() => review.mutate('DECLINED')}
                />
                <Button
                  title="Approve"
                  style={{ flex: 1 }}
                  disabled={review.isPending}
                  onPress={() => review.mutate('APPROVED')}
                />
              </Row>
            </>
          )}
          {!staff && approved && <Text variant="muted">Bring your student ID to the counter for checkout</Text>}
        </Reveal>
      )}
    </Card>
  );
}

export default function Projects() {
  const user = useSessionStore((s) => s.session?.user);
  const staff = user?.role === 'ASSISTANT';
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);
  const client = useQueryClient();
  const queryKey = ['projects', user?.role, user?.id];
  const list = useQuery({ queryKey, queryFn: () => api.listProjects(), enabled: !!user, refetchInterval: 30000 });
  if (!user) return null;
  if (creating && !staff)
    return (
      <ProjectForm
        owner={user.fullName}
        close={(submitted) => {
          setCreating(false);
          if (submitted) {
            setSearch('');
            void list.refetch();
          }
        }}
      />
    );
  const matches = searchTerms(search);
  const projects = (list.data ?? []).filter((project) => matches(
    project.title, project.student.fullName, project.student.fileNumber, project.status,
    ...project.members, ...project.items.map((item) => item.name),
  ));
  const pending = projects.filter((p) => p.status === 'PENDING');
  return (
    <Screen scroll edges={['top', 'bottom']}>
      <Row style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <Text variant="title">{staff ? 'Reviews' : 'My requests'}</Text>
        <Button variant="ghost" title="Refresh" loading={list.isFetching} onPress={() => void list.refetch()} />
      </Row>
      <Text variant="muted">
        {staff
          ? 'Open a project to read its concept note and review the equipment list'
          : 'Submit your concept note, team and equipment list together'}
      </Text>
      {!staff && <Button title="New request" icon="add" onPress={() => setCreating(true)} />}
      {(!!list.data?.length || !!search) && (
        <TextField search label="Find a request" placeholder="Project, student, item or status"
          value={search} onChangeText={setSearch} />
      )}
      <QueryStatus query={list} />
      {list.isPending && <Loading />}
      {list.data && !!search.trim() && !projects.length && (
        <EmptyState title="No matching requests" hint="Try another term or clear the search" />
      )}
      {list.data && !search.trim() && !projects.length && (
        <EmptyState
          title={staff ? 'No projects to review' : 'No requests yet'}
          hint="New submissions will appear here"
        />
      )}
      {(
        [
          ['Pending', pending],
          ['Reviewed', projects.filter((p) => p.status !== 'PENDING')],
        ] as const
      ).map(([label, rows]) => {
        return rows.length ? (
          <View key={label} style={{ gap: space.md }}>
            <Text variant="heading">
              {label} · {rows.length}
            </Text>
            {rows.map((p) => (
              <ProjectCard
                key={p.id}
                project={p}
                staff={staff}
                update={(result) => {
                  client.setQueryData<Project[]>(queryKey, (previous) =>
                    previous?.map((row) => (row.id === result.id ? result : row)),
                  );
                  void list.refetch();
                }}
              />
            ))}
          </View>
        ) : null;
      })}
    </Screen>
  );
}
