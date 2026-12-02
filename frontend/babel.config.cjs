// @ts-check
// only used by jest, vite builds the app on its own

/** @type {import('@babel/core').InputOptions} */
const config = {
  presets: [
    ['@babel/preset-env', { targets: { node: 'current' } }],
    ['@babel/preset-react', { runtime: 'automatic' }],
    '@babel/preset-typescript',
  ],
};

module.exports = config;
