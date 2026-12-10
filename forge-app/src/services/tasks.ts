/** Tasks: complete / reopen (asUser). Transitions the Jira issue when the workflow allows it. */
import { AppError } from '../lib/errors';
import { getProperty, setProperty, transitionTo } from '../lib/jira';
import { assertKey } from '../lib/jql';

function key(input: { key?: unknown }) {
  try {
    return assertKey(input.key);
  } catch {
    throw new AppError('BAD_INPUT', 'That task key is not valid.');
  }
}

export async function completeTask(input: { key?: unknown }): Promise<{ key: string; transitioned: boolean }> {
  const k = key(input);
  const props = await getProperty(k);
  if (!props || props.kind !== 'task') throw new AppError('NOT_FOUND', 'That is not a SafeShift task.');
  await setProperty(k, { ...props, taskState: 'done' });
  let transitioned = false;
  try {
    transitioned = await transitionTo(k, 'done');
  } catch {
    transitioned = false;
  }
  return { key: k, transitioned };
}

export async function reopenTask(input: { key?: unknown }): Promise<{ key: string; transitioned: boolean }> {
  const k = key(input);
  const props = await getProperty(k);
  if (!props || props.kind !== 'task') throw new AppError('NOT_FOUND', 'That is not a SafeShift task.');
  const next = { ...props };
  delete next.taskState;
  await setProperty(k, next);
  let transitioned = false;
  try {
    transitioned = (await transitionTo(k, 'new')) || (await transitionTo(k, 'indeterminate'));
  } catch {
    transitioned = false;
  }
  return { key: k, transitioned };
}
