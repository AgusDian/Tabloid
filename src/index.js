import * as state from '../functions/api/state.js';
import * as editions from '../functions/api/editions.js';
import * as photos from '../functions/api/photos.js';
import * as slots from '../functions/api/slots.js';
import * as submissions from '../functions/api/submissions.js';

const routes = {
  '/api/state': state,
  '/api/editions': editions,
  '/api/photos': photos,
  '/api/slots': slots,
  '/api/submissions': submissions
};

const methods = {
  GET: 'onRequestGet',
  POST: 'onRequestPost',
  PATCH: 'onRequestPatch',
  DELETE: 'onRequestDelete'
};

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const mod = routes[url.pathname.replace(/\/$/, '')];

    if (mod) {
      const handler = mod[methods[request.method]];
      if (!handler) {
        return new Response(JSON.stringify({ error: 'Method tidak didukung.' }), {
          status: 405,
          headers: { 'Content-Type': 'application/json' }
        });
      }
      return handler({ request, env, ctx });
    }

    return env.ASSETS.fetch(request);
  }
};
