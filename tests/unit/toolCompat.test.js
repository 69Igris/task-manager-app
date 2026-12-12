import { describe, expect, it } from 'vitest';
import { allowNullOptionals } from '@/lib/ai/providers/groq';
import { resolveProjectName, ToolError } from '@/lib/ai/tools/shared';
import { toolSpecs } from '@/lib/ai/tools';

describe('allowNullOptionals (Groq tool schemas)', () => {
  it('lets optional fields be null and leaves required ones alone', () => {
    const s = allowNullOptionals({
      type: 'object',
      required: ['title'],
      properties: {
        title: { type: 'string' },
        project: { type: 'string', minLength: 1 },
        status: { type: 'string', enum: ['open', 'completed'] },
        dueDate: { anyOf: [{ type: 'string' }, { type: 'null' }] },
        tasks: { type: 'array', items: { type: 'object', required: ['title'], properties: { title: { type: 'string' }, area: { type: 'string' } } } },
      },
    });
    expect(s.properties.title).toEqual({ type: 'string' });
    expect(s.properties.project.type).toEqual(['string', 'null']);
    expect(s.properties.status.enum).toEqual(['open', 'completed', null]);
    expect(s.properties.dueDate.anyOf).toHaveLength(2);
    expect(s.properties.tasks.items.properties.area.type).toEqual(['string', 'null']);
    expect(s.properties.tasks.items.properties.title).toEqual({ type: 'string' });
  });

  it('converts every real tool schema without errors', () => {
    for (const t of toolSpecs()) expect(() => JSON.stringify(allowNullOptionals(t.inputSchema))).not.toThrow();
  });
});

describe('resolveProjectName', () => {
  const projects = ['[DEMO] Paint Shop Line', '[DEMO] CNC Lathe L-36', 'All IH machine', 'All machine'];
  const ctx = { user: { id: 'u1' }, prisma: { task: { findMany: async () => projects.map((equipment) => ({ equipment })) } } };

  it('matches exact, case-insensitive and unique partial names', async () => {
    expect(await resolveProjectName(ctx, 'All machine')).toBe('All machine');
    expect(await resolveProjectName(ctx, 'all ih  MACHINE')).toBe('All IH machine');
    expect(await resolveProjectName(ctx, 'Paint Shop Line')).toBe('[DEMO] Paint Shop Line');
  });

  it('explains ambiguous and unknown names with real options', async () => {
    await expect(resolveProjectName(ctx, 'machine')).rejects.toThrow(/matches several projects/);
    await expect(resolveProjectName(ctx, 'Robot arm')).rejects.toBeInstanceOf(ToolError);
    expect(await resolveProjectName(ctx, 'Robot arm', { allowNew: true })).toBe('Robot arm');
  });
});
