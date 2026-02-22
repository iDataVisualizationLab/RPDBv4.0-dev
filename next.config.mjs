/** @type {import('next').NextConfig} */
const isProduction = process.env.NEXT_PUBLIC_DEPLOYMENT === 'PRODUCTION';
const isGithubActions = process.env.GITHUB_ACTIONS === 'true';

// Default values
let assetPrefix = '';
let basePath = '';
let apiBaseUrl = 'http://127.0.0.1:8000';
// let apiBaseUrl = 'https://txrpdb-dwdga4grcgapg4cx.canadacentral-01.azurewebsites.net/';

if (isProduction || isGithubActions) {
  const repo = process.env.GITHUB_REPOSITORY ?.replace(/.*?\//, '') || process.env.NEXT_PUBLIC_REPO_NAME;

  // // Get the version from environment variable (set in GitHub Actions)
  // const version = process.env.NEXT_PUBLIC_VERSION || 'latest';

  // // Ensure correct paths for each version
  // assetPrefix = `/${repo}/${version}/`;
  // basePath = `/${repo}/${version}`;
  assetPrefix = `/${repo}`;
  basePath = `/${repo}`;
  // apiBaseUrl = 'https://txrpdb-backend-file-based.azurewebsites.net';
  apiBaseUrl = 'https://txrpdb-dwdga4grcgapg4cx.canadacentral-01.azurewebsites.net/';
}

const nextConfig = {
  reactStrictMode: true,
  // Only use static export in production/GitHub Actions - API routes need server mode
  ...(isProduction || isGithubActions ? { output: 'export' } : {}),
  images: {
    unoptimized: true,
  },
  basePath: basePath,
  assetPrefix: assetPrefix,
  trailingSlash: true,
  env: {
    API_BASE_URL: apiBaseUrl,
    BASE_PATH: basePath,
  },
  // Enable Turbopack (Next.js 16 default). Remove custom webpack config for dev compatibility.
  turbopack: {},

  async headers() {
    return [{
      source: '/(.*)',
      headers: [{
        key: 'Access-Control-Allow-Origin',
        value: '*',
      }, ],
    }, ];
  },
  async redirects() {
    return [{
      source: '/home',
      destination: '/',
      permanent: true,
    }, ];
  },
};

export default nextConfig;