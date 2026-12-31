// Presentation and same-provider routing only. Authentication stays with the existing plugins.
const providerID = 'google';
const order = ['low', 'medium', 'high', 'xhigh'];
const tierPattern = /^(antigravity-.+)-(low|medium|high|xhigh)$/;

function friendlyName(id, fallback) {
  const base = id.replace(/^antigravity-/, '').replace(/-(low|medium|high|xhigh)$/, '');
  const known = {
    'gemini-3.5-flash-lite': 'Gemini · 3.5 Flash Lite',
    'gemini-3.8-flash': 'Gemini · 3.8 Flash',
    'gemini-4-argon': 'Gemini · 4 Argon',
    'gemini-4-hydrogen': 'Gemini · 4 Hydrogen',
    'claude-opus-5-5': 'Claude · Opus 5.5 (Google)',
    'claude-sonnet-5-5': 'Claude · Sonnet 5.5 (Google)',
    'gpt-oss-120b': 'Open model · GPT-OSS 120B',
  };
  return known[base] ?? fallback.replace(/\s*\((?:Antigravity|Low|Medium|High|XHigh)\)/gi, '').trim();
}

export default {
  id: 'local-model-categories',
  async setup(ctx) {
    const registrations = [];
    let routes = new Map();
    let legacy = new Map();

    registrations.push(await ctx.provider.transform((editor) => {
      for (const [id, name] of [
        ['openai', 'ChatGPT · OpenAI'],
        ['google', 'Google · Gemini / Claude'],
        ['strata', '로컬 · Qwen'],
        ['opencode', 'OpenCode · 기본 제공'],
      ]) {
        if (editor.get(id)) editor.update(id, provider => { provider.name = name; });
      }
    }));

    registrations.push(await ctx.model.transform((editor) => {
      const source = editor.provider.get(providerID);
      const groups = new Map();
      const nextRoutes = new Map();
      const nextLegacy = new Map();
      for (const model of editor.list(providerID)) {
        const id = String(model.id);
        if (!id.startsWith('antigravity-') || !source?.models.has(id)) continue;
        const match = id.match(tierPattern);
        if (!match) {
          editor.update(providerID, id, draft => { draft.name = friendlyName(id, model.name); });
          continue;
        }
        const [, base, tier] = match;
        if (!groups.has(base)) groups.set(base, new Map());
        groups.get(base).set(tier, model);
      }
      for (const [base, members] of groups) {
        const preferred = members.get('medium') ?? members.get('high') ?? members.get('low') ?? members.values().next().value;
        const representative = String(preferred.id);
        const choices = order.filter(tier => members.has(tier));
        editor.update(providerID, representative, draft => {
          draft.name = friendlyName(base, preferred.name);
          if (choices.length > 1) draft.variants = choices.map(id => ({ id, settings: {} }));
        });
        if (choices.length < 2) continue;
        const mapping = new Map(choices.map(tier => [tier, String(members.get(tier).id)]));
        nextRoutes.set(representative, mapping);
        for (const [tier, member] of members) {
          const id = String(member.id);
          if (id === representative) continue;
          nextLegacy.set(id, { providerID, id: representative, variant: tier });
          editor.update(providerID, id, draft => { draft.enabled = false; });
        }
      }
      routes = nextRoutes;
      legacy = nextLegacy;
    }));

    // Old sessions retain their tier through the supported session model switch API.
    registrations.push(await ctx.session.hook('prompt', async (event) => {
      await ctx.model.list();
      const result = await ctx.session.get({ sessionID: event.sessionID });
      const ref = result.data?.model ?? result.model;
      const replacement = ref?.providerID === providerID ? legacy.get(String(ref.id)) : undefined;
      if (replacement) await ctx.session.switchModel({ sessionID: event.sessionID, model: { ...replacement } });
    }));

    // OpenCode explicitly supports resolving a visible model to a hidden same-provider model.
    registrations.push(await ctx.session.hook('experimental.model.resolve', (event) => {
      const mapping = routes.get(String(event.model.id));
      if (!mapping || !event.model.variant) return;
      const target = mapping.get(String(event.model.variant));
      if (target) event.model = { providerID, id: target };
    }, { providerID }));

    return async () => {
      for (const registration of registrations.reverse()) await registration.dispose();
    };
  },
};
