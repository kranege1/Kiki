import apiHandler from '../netlify/functions/api.mjs';
import { setCloudflareEnv } from '../lib/store.mjs';

const PRETTY_ROUTES = new Set([
  '/admin',
  '/how-to',
  '/help',
  '/programmieren',
  '/3d',
  '/musik',
  '/lernkarten',
  '/lesetrainer',
  '/sprache',
]);

export default {
  async fetch(request, env) {
    setCloudflareEnv(env);
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      return apiHandler(request);
    }
    if (url.pathname === '/') {
      const assetUrl = new URL(url);
      assetUrl.pathname = '/index.html';
      return env.ASSETS.fetch(new Request(assetUrl, request));
    }
    if (PRETTY_ROUTES.has(url.pathname)) {
      const assetUrl = new URL(url);
      assetUrl.pathname = `${url.pathname}.html`;
      return env.ASSETS.fetch(new Request(assetUrl, request));
    }
    return env.ASSETS.fetch(request);
  },
};
