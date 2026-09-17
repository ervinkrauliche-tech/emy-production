import * as memoryV2 from '../../../supabase/functions/_shared/emyMemory.ts';
import * as skillV2 from '../../../supabase/functions/_shared/emySkills.ts';
import { createMemoryStore } from '../../../supabase/functions/_shared/emyMemoryStore.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { normalizeEmyBehavior, normalizeEmySparksIntro } from '../../../supabase/functions/_shared/emyBehavior.ts';
import { EMY_PERSONALITY_PROMPT } from '../../../supabase/functions/emy-chat/emyPersonality.ts';
// Exercise the real Edge Function normalizers without auth, network or usage charges.
const source = readFileSync(new URL('../../../supabase/functions/emy-chat/index.ts', import.meta.url), 'utf8');
const code = ts.transpileModule(source.replace(/^import[^\n]*\n/gm, ''), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
}).outputText;
/** @type {Record<string, any>} Dynamic globals populated by the isolated VM. */
const sandbox = {
  Deno: { env: { get: () => undefined }, serve: () => undefined },
  createClient: () => ({}),
  ...memoryV2, ...skillV2, createMemoryStore,
  normalizeEmyBehavior, normalizeEmySparksIntro, EMY_PERSONALITY_PROMPT,
  console, TextEncoder, TextDecoder, URL, Request, Response, Headers,
  crypto: globalThis.crypto,
  fetch: () => { throw new Error('Network is forbidden in these tests'); },
};
vm.runInNewContext(`${code}\nglobalThis.emyTestApi = {buildSystemPrompt, normalizeOpenAIResult, shouldSparkResponseHaveOptions, getMaxSparkOptions, isNaturalMemoryCommand, extractNaturalMemoryText, getExplicitSelectedMemoryText};`, sandbox, { timeout: 2000 });
const api = sandbox.emyTestApi;
const behavior = { version: 1, intent: 'tease', emotion: 'teasing', pose: 'default', gazeTarget: 'user', intensity: 0.5, holdMs: 2600, serious: false };
const options = [{ text: 'Adorei conversar com vc hoje.' }, { text: 'Vamos continuar esse papo depois?' }, { text: 'Gostei de saber disso, me conta mais.' }];
for (const mode of ['sparks', 'mind', 'insight']) {
  test(`${mode} shares the identity without losing mode and memory rules`, () => {
    const prompt = api.buildSystemPrompt({ mode, message: 'Oi Emy' }, []);
    assert.ok(prompt.includes(EMY_PERSONALITY_PROMPT));
    assert.ok(prompt.includes(`Modo atual: ${mode}.`));
    assert.ok(prompt.includes('Nenhuma memoria foi selecionada.'));
    assert.ok(prompt.includes('Contrato JSON esperado:'));
  });
}
for (const mode of ['mind', 'insight']) {
  test(`${mode} rejects a model attempt to turn it into Sparks`, () => {
    const result = api.normalizeOpenAIResult({ message: 'Vamos entender isso.', resolvedMode: 'sparks', sparkResponseType: 'generate', options, behavior }, { mode }, []);
    assert.equal(result.resolvedMode, mode); assert.equal(result.options.length, 0);
    assert.equal(result.behavior.emotion, 'teasing');
  });
}
for (const sparkResponseType of ['chat', 'needs_context', 'analyze']) {
  test(`Spark ${sparkResponseType} never gains copyable buttons from personality`, () => {
    const result = api.normalizeOpenAIResult({ message: 'Me conta um pouco mais.', sparkResponseType, options, behavior }, { mode: 'sparks', message: 'Oi Emy' }, []);
    assert.equal(result.options.length, 0);
    assert.equal(api.shouldSparkResponseHaveOptions(sparkResponseType), false);
  });
}
for (const sparkResponseType of ['generate', 'refine']) {
  test(`Spark ${sparkResponseType} preserves commentary and option limits`, () => {
    const message = 'Aham... vamos deixar isso natural.';
    const result = api.normalizeOpenAIResult({ message, sparkResponseType, options, behavior }, { mode: 'sparks', message: 'Me de mensagens leves para conversar.', withoutContext: true }, []);
    assert.equal(result.message, message); assert.equal(result.reply, message);
    assert.ok(result.options.length > 0 && result.options.length <= api.getMaxSparkOptions('free'));
    assert.equal(api.shouldSparkResponseHaveOptions(sparkResponseType), true);
    assert.equal(result.behavior.intent, 'tease');
  });
}
test('bad behavior cannot invalidate a valid backend response', () => {
  const result = api.normalizeOpenAIResult({ message: 'Estou aqui.', behavior: { version: 99 } }, { mode: 'mind' }, []);
  assert.equal(result.success, true); assert.equal(result.message, 'Estou aqui.');
  assert.equal(result.behavior, null);
});

test('conversation key is initialized before the new scene hooks read it', () => {
  const home = readFileSync(new URL('../../pages/Home.jsx', import.meta.url), 'utf8');
  const ast = ts.createSourceFile('Home.jsx', home, ts.ScriptTarget.Latest, true, ts.ScriptKind.JSX);
  const component = ast.statements.find((node) => ts.isFunctionDeclaration(node) && node.name?.text === 'Home');
  assert.ok(component && ts.isFunctionDeclaration(component) && component.body);
  const statements = component.body.statements;
  const declaration = statements.find((node) => ts.isVariableStatement(node) &&
    node.declarationList.declarations.some((item) => ts.isIdentifier(item.name) && item.name.text === 'activeConversationKey'));
  assert.ok(declaration, 'The conversation key must have an initializer');
  for (const name of ['useEmyPerformance', 'useEmyIdleCycle']) {
    const call = statements.find((node) => ts.isVariableStatement(node) &&
      node.declarationList.declarations.some((item) => item.initializer && ts.isCallExpression(item.initializer) &&
        ts.isIdentifier(item.initializer.expression) && item.initializer.expression.text === name));
    assert.ok(call, `${name} must remain connected to the scene`);
    assert.ok(declaration.getStart(ast) < call.getStart(ast), `${name} reads a key before initialization`);
  }
});

test('model output cannot claim a database write or invent a learning proposal', () => {
  const result = api.normalizeOpenAIResult({ message: 'Olá.', memoryCommand: true, memorySaved: true, memoryUsed: true, memory: { text: 'inventado' }, learningProposal: { status: 'accepted' } }, { mode: 'mind' }, []);
  assert.equal(result.memorySaved, false); assert.equal(result.memoryCommand, false); assert.equal(result.memoryUsed, false);
  assert.equal(result.memory, null); assert.equal(result.learningProposal, null);
});
test('backend routes negated/quoted memory commands as conversation, not writes', () => {
  for (const message of ['Não salve na memória que prefiro respostas curtas.', 'Ela disse: salve na memória isto']) assert.equal(api.isNaturalMemoryCommand({ message }), false);
  assert.equal(api.isNaturalMemoryCommand({ message: 'Salve na memória que gosto de café.' }), true);
});
test('raw text fields cannot become a verified memory topic', () => {
  assert.equal(api.getExplicitSelectedMemoryText({ memoryMode: 'single', selectedMemoryText: 'cinema', memory: 'cinema' }), '');
});
