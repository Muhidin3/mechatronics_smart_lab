import { createMockApi } from '@/api/mock-api';
import { ProjectInput, Role } from '@/api/types';

const input: ProjectInput = {
  title: 'Solar cart',
  note: { kind: 'text', text: 'Compare panel output under load.' },
  members: ['Hana Tesfaye'],
  items: [{ itemTypeId: 'multimeter', qty: 2 }],
};

function demo() {
  const actor: { id: string; role: Role } = { id: 'stu-1', role: 'STUDENT' };
  const api = createMockApi({ latencyMs: 0, getUserId: () => actor.id, getRole: () => actor.role });
  return { actor, api };
}

it('protects project data and allows a single staff decision with feedback', async () => {
  const { api, actor } = demo();
  const project = await api.submitProject(input, '1');
  expect(await api.submitProject(input, '1')).toEqual(project);
  expect(project.items[0]).toMatchObject({ name: 'Digital multimeter', qty: 2 });
  const decision = { status: 'APPROVED' as const, feedback: 'Bring your ID' };
  await expect(api.reviewProject(project.id, decision)).rejects.toMatchObject({ code: 'FORBIDDEN' });
  actor.id = 'stu-3';
  expect(await api.listProjects()).toEqual([]);
  await expect(api.getNote(project.id)).rejects.toMatchObject({ code: 'FORBIDDEN' });
  actor.role = 'ASSISTANT';
  expect(await api.listProjects()).toEqual([project]);
  await expect(api.submitProject(input, '2')).rejects.toMatchObject({ code: 'FORBIDDEN' });
  await api.reviewProject(project.id, decision);
  await expect(api.reviewProject(project.id, decision)).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  actor.role = 'STUDENT';
  actor.id = 'stu-1';
  expect((await api.listProjects())[0]).toMatchObject(decision);
  expect((await api.getItemType('multimeter')).availableQty).toBe(2);
});

it('fetches a PDF separately and records a decline', async () => {
  const { api, actor } = demo();
  const note = { kind: 'pdf' as const, name: 'proposal.pdf', base64: 'JVBERi0xLjQ=' };
  const project = await api.submitProject({ ...input, note }, '1');
  expect(project.note).not.toHaveProperty('base64');
  actor.role = 'ASSISTANT';
  expect(await api.getNote(project.id)).toEqual(note);
  expect(await api.reviewProject(project.id, { status: 'DECLINED', feedback: 'Add a budget' })).toMatchObject({
    status: 'DECLINED',
  });
});

it('rejects incomplete projects, duplicates and unavailable quantities', async () => {
  const { api } = demo();
  for (const invalid of [
    { members: [] },
    { members: ['Abebe Kebede'] },
    { members: ['Hana', ' hana '] },
    { note: { kind: 'text' as const, text: ' ' } },
    { items: [] },
    { items: [...input.items, ...input.items] },
    { items: [{ itemTypeId: 'multimeter', qty: 3 }] },
    { items: [{ itemTypeId: 'multimeter', qty: 0 }] },
  ]) {
    await expect(api.submitProject({ ...input, ...invalid }, '1')).rejects.toThrow();
  }
  expect(await api.listProjects()).toEqual([]);
});
