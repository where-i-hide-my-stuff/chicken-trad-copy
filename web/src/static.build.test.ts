import { fileURLToPath } from 'node:url';
import { build, type Rolldown } from 'vite';
import { expect, test } from 'vitest';
import { headers, tags } from '../static-page';

test('the built test version has its headers and tags, and no text about accounts or missing facts', async () => {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const { output } = (await build({
    root,
    mode: 'static',
    logLevel: 'silent',
    build: { write: false },
  })) as Rolldown.RolldownOutput;
  const text = (name: string) => {
    const file = output.find(({ fileName }) => fileName === name)!;
    return String(file.type === 'asset' ? file.source : file.code);
  };
  expect(text('_headers')).toBe(headers);
  expect(text('index.html')).toMatch('property="og:title"');
  const code = output.map((file) => (file.type === 'chunk' ? file.code : '')).join('');
  expect(code).toMatch('هالموقع ما بيحفظ عنك شي');
  expect(code).not.toMatch('PLACEHOLDER: ');
  expect(code).not.toMatch('من «حسابي»');
});

test('a shared link shows the picture once the address of the site is known', () => {
  const contents = (address: string) => tags(address).map(({ attrs }) => attrs?.content);
  expect(contents('https://example.com')).toContain('https://example.com/og-image.jpg?v=1');
  expect(JSON.stringify(tags(''))).not.toMatch('og:image');
});
