/** Deterministic shift summary (used when the LLM isn't involved). */
import type { NoteDTO, PatientDTO, TaskDTO } from '../shared/types';

const KIND_WORD: Record<string, string> = { fall: 'fall', med: 'late or wrong medicine', near: 'near miss' };

export function deterministicSummary(args: { patients: PatientDTO[]; notes: NoteDTO[]; tasks: TaskDTO[] }): {
  text: string;
  source: 'rules';
} {
  const { patients, notes, tasks } = args;
  const watch = patients.filter((p) => p.risk === 'critical' || p.risk === 'high');
  const open = notes.filter((n) => n.flag?.status === 'open');
  const overdue = tasks.filter((t) => t.state === 'overdue');
  const parts: string[] = [];
  parts.push(
    watch.length
      ? `${watch.length} ${watch.length === 1 ? 'patient needs' : 'patients need'} close watching (starting with Bed ${watch[0].bed}).`
      : 'No patients are on close watch.',
  );
  if (open.length) {
    const kinds = open.map((n) => KIND_WORD[n.flag!.kind] ?? n.flag!.kind);
    const counts = kinds.reduce<Record<string, number>>((a, k) => ((a[k] = (a[k] ?? 0) + 1), a), {});
    const list = Object.entries(counts).map(([k, c]) => `${c} ${k}`).join(', ');
    parts.push(`${open.length} ${open.length === 1 ? 'note looks' : 'notes look'} like an incident (${list}).`);
  } else if (notes.some((n) => n.flag)) {
    parts.push('All flagged notes are checked.');
  }
  parts.push(overdue.length ? `${overdue.length} ${overdue.length === 1 ? 'task is' : 'tasks are'} overdue.` : 'No tasks are overdue.');
  return { text: parts.join(' '), source: 'rules' };
}
