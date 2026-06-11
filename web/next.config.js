// @ts-check
const { composePlugins, withNx } = require('@nx/next');

/** @type {any} */
const nextConfig = {
  nx: {},
  output: 'export',
  trailingSlash: true,
  images: { unoptimized: true },
};

module.exports = composePlugins(withNx)(nextConfig);
