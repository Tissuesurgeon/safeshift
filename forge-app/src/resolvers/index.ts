import Resolver from '@forge/resolver';
import { registerSetup } from './setup';
import { registerWard } from './ward';
import { registerIncidents } from './incidents';
import { registerHandover } from './handover';
import { registerPatterns } from './patterns';
import { registerLead } from './lead';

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
registerPatterns(resolver);
registerLead(resolver);

export const handler = resolver.getDefinitions();
