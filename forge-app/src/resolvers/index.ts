import Resolver from '@forge/resolver';

const resolver = new Resolver();

resolver.define('ping', async ({ context }) => ({
  ok: true,
  accountId: context.accountId,
  at: new Date().toISOString(),
}));

export const handler = resolver.getDefinitions();
