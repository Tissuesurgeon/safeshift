import type Resolver from '@forge/resolver';
import { wrap } from '../lib/errors';
import { addNote, updateNote } from '../services/notes';
import { completeTask, reopenTask } from '../services/tasks';
import { getShiftBundle } from '../services/ward';

type P = Record<string, unknown>;

export function registerWard(r: Resolver) {
  r.define('ward.bundle', ({ payload }) =>
    wrap(() => getShiftBundle({ ward: (payload as P)?.ward as string, shiftDate: (payload as P)?.shiftDate as string })),
  );
  r.define('notes.add', ({ payload }) => wrap(() => addNote(payload as P)));
  r.define('notes.update', ({ payload }) => wrap(() => updateNote(payload as P)));
  r.define('tasks.complete', ({ payload }) => wrap(() => completeTask(payload as P)));
  r.define('tasks.reopen', ({ payload }) => wrap(() => reopenTask(payload as P)));
}
