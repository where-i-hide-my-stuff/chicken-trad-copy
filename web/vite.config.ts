import react from '@vitejs/plugin-react';
import { defineConfig, Plugin } from 'vite';
import { siteAddress } from './src/brand.ts';
import { headers, tags } from './static-page.ts';

const cloudflare: Plugin = {
  name: 'cloudflare',
  generateBundle() {
    if (!siteAddress) this.warn('siteAddress in web/src/brand.ts is empty: a shared link shows no picture');
    this.emitFile({ type: 'asset', fileName: '_headers', source: headers });
  },
  transformIndexHtml: () => tags(siteAddress),
};

// Cloudflare sets this when it builds from GitHub. There is no server there, so it always gets the test version
const onCloudflare = Boolean(process.env.WORKERS_CI);

export default defineConfig(({ mode, command }) => {
  const isStatic = mode === 'static' || (command === 'build' && onCloudflare);
  return {
    mode: isStatic ? 'static' : mode,
    plugins: [react(), isStatic && cloudflare],
    server: { proxy: { '/api': 'http://localhost:3000' } },
  };
});
