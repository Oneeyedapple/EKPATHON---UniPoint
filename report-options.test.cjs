const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { AppRouterContext } = require('next/dist/shared/lib/app-router-context.shared-runtime');
const { NextRequest } = require('next/server');

function load(file, aliases = {}) {
  const { outputText } = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    fileName: file,
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  });
  const compiled = { exports: {} };
  new Function('require', 'module', 'exports', outputText)(
    (name) => Object.hasOwn(aliases, name) ? aliases[name] : require(name),
    compiled,
    compiled.exports,
  );
  return compiled.exports;
}

const texts = load('lib/text.ts');
const { DetailsForm } = load('components/DetailsForm.tsx', { '@/lib/text': texts });
function renderForm(category) {
  return renderToStaticMarkup(React.createElement(
    AppRouterContext.Provider, { value: {} },
    React.createElement(DetailsForm, { category, code: 'EKPA-DI-AMPH' }),
  ));
}

test('room form offers access barriers and optional notes, without intermittent failure', () => {
  const room = renderForm('room');
  assert.match(room, /Κάτι εμποδίζει την πρόσβαση/);
  assert.match(room, /αναπηρικό αμαξίδιο/);
  assert.doesNotMatch(room, /Δεν λειτουργεί καθόλου|Λειτουργεί με διακοπές/);
  assert.match(room, /Περιγραφή \(προαιρετικό\)/);
});

test('other form requires a description and has no canned checkboxes', () => {
  const other = renderForm('other');
  assert.doesNotMatch(other, /type="checkbox"|Γρήγορες επιλογές/);
  assert.match(other, /<textarea[^>]*required/);
});

test('escalator form still offers failure, intermittent operation, and blocked access', () => {
  const escalator = renderForm('escalator');
  assert.match(escalator, /Δεν λειτουργεί καθόλου/);
  assert.match(escalator, /Λειτουργεί με διακοπές/);
  assert.match(escalator, /Κάτι εμποδίζει την πρόσβαση/);
});

const calls = [];
const crypto = load('lib/crypto.ts');
process.env.APP_SECRET = 'local-test-secret-not-used-in-deployment';
const { POST } = load('app/api/reports/route.ts', {
  '@/lib/text': texts,
  '@/lib/crypto': crypto,
  '@/lib/supabase': { db: () => ({ rpc: async (functionName, args) => {
    calls.push({ functionName, args });
    return { data: { ok: true }, error: null };
  } }) },
});

function request(body) {
  return new NextRequest('https://unipoint.test/api/reports', {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie: `up_rt=${'a'.repeat(64)}` },
    body: JSON.stringify({ kind: 'problem', code: 'EKPA-DI-AMPH', ...body }),
  });
}

test('server saves only quick details from the selected category', async () => {
  const response = await POST(request({ category: 'room', details: [
    'Δεν λειτουργεί καθόλου', 'Κάτι εμποδίζει την πρόσβαση',
  ] }));
  assert.equal(response.status, 200);
  assert.equal(calls.at(-1).functionName, 'submit_report');
  assert.deepEqual(calls.at(-1).args.p_details, ['Κάτι εμποδίζει την πρόσβαση']);
});

test('server rejects a whitespace-only other report before recording it', async () => {
  const before = calls.length;
  const response = await POST(request({ category: 'other', body: '  \n ' }));
  assert.equal(response.status, 400);
  assert.equal((await response.json()).error, 'description_required');
  assert.equal(calls.length, before);
});

test('server accepts an other report with a description and ignores canned details', async () => {
  const response = await POST(request({
    category: 'other', body: '  Κλειστή δίοδος δίπλα στην αίθουσα.  ', details: ['Κάτι εμποδίζει την πρόσβαση'],
  }));
  assert.equal(response.status, 200);
  assert.equal(calls.at(-1).args.p_body, 'Κλειστή δίοδος δίπλα στην αίθουσα.');
  assert.deepEqual(calls.at(-1).args.p_details, []);
});
