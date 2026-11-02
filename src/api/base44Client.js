import { createClient } from '@base44/sdk';
import { appParams } from '@/lib/app-params';
import { withDisplayName, normalizeUserResult } from '@/lib/userNames';

const { appId, serverUrl, token, functionsVersion } = appParams;

//Create a client with authentication required
const client = createClient({
  appId,
  serverUrl,
  token,
  functionsVersion,
  requiresAuth: false
});

/**
 * The platform's account full_name is built from the login email and cannot be
 * overwritten, so it often reads as an email username. Every User read and every
 * auth.me() is normalized here so the rest of the app receives the real name from
 * the profile editor's first_name / last_name.
 */
const users = new Proxy(client.entities.User, {
  get(target, prop) {
    const value = target[prop];
    if (typeof value !== 'function') return value;
    if (prop === 'list' || prop === 'filter') {
      return async (...args) => normalizeUserResult(await target[prop](...args));
    }
    if (prop === 'get') {
      return async (...args) => withDisplayName(await target.get(...args));
    }
    return value.bind(target);
  }
});

const entities = new Proxy(client.entities, {
  get(target, prop) {
    if (prop === 'User') return users;
    const value = target[prop];
    return typeof value === 'function' ? value.bind(target) : value;
  }
});

const auth = new Proxy(client.auth, {
  get(target, prop) {
    const value = target[prop];
    if (typeof value !== 'function') return value;
    if (prop === 'me') {
      return async (...args) => withDisplayName(await target.me(...args));
    }
    return value.bind(target);
  }
});

export const base44 = new Proxy(client, {
  get(target, prop) {
    if (prop === 'entities') return entities;
    if (prop === 'auth') return auth;
    const value = target[prop];
    return typeof value === 'function' ? value.bind(target) : value;
  }
});