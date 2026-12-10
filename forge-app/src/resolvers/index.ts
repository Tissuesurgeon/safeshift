import Resolver from '@forge/resolver';
import { registerSetup } from './setup';
import { registerWard } from './ward';
import { registerIncidents } from './incidents';
import { registerHandover } from './handover';

const resolver = new Resolver();

resolver.define('ping', async ({ context }) => ({
  ok: true,
  accountId: context.accountId,
  at: new Date().toISOString(),
}));

registerSetup(resolver);
registerWard(resolver);
registerIncidents(resolver);
registerHandover(resolver);

export const handler = resolver.getDefinitions();
