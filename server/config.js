export function getEnv() {
  return globalThis.__movietownEnv || globalThis.process?.env || {};
}

export function isProduction() {
  return getEnv().NODE_ENV === 'production';
}
