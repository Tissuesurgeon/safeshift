import type Resolver from '@forge/resolver';
import { wrap } from '../lib/errors';
import { approve, dismiss, list, scanNow, undo, watch } from '../services/patternReview';

type P = Record<string, unknown>;

export function registerPatterns(r: Resolver) {
  r.define('patterns.list', ({ payload }) => wrap(() => list((payload ?? {}) as P)));
  r.define('patterns.approve', ({ payload }) => wrap(() => approve((payload ?? {}) as P)));
  r.define('patterns.dismiss', ({ payload }) => wrap(() => dismiss((payload ?? {}) as P)));
  r.define('patterns.watch', ({ payload }) => wrap(() => watch((payload ?? {}) as P)));
  r.define('patterns.undo', ({ payload }) => wrap(() => undo((payload ?? {}) as P)));
  r.define('patterns.scanNow', () => wrap(() => scanNow()));
}
