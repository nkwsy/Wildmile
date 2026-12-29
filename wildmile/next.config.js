// const withBundleAnalyzer = require("@next/bundle-analyzer")({
//   enabled: process.env.ANALYZE === "true",
// });

// module.exports = withBundleAnalyzer({});

// module.exports = {
//   // Experimental features configuration
//   experimental: {
//     esmExternals: "loose", // Allows importing ESM packages as CommonJS
//     serverComponentsExternalPackages: ["mongoose"], // Prevents bundling for certain server packages
//   },

//   // Webpack configuration adjustments
//   webpack: (
//     config,
//     { buildId, dev, isServer, defaultLoaders, nextRuntime, webpack }
//   ) => {
//     config.experiments = config.experiments || {};
//     config.experiments.topLevelAwait = true; // Enabling top-level await in modules
//     config.experiments.layers = true; // Enable layers experiment
//     // Configuration for file watching, useful in development environments
//     config.watchOptions = {
//       poll: 1000, // Polling interval in milliseconds
//       aggregateTimeout: 300, // Delay before rebuilding once the first file changed
//     };

//     // Adding 'canvas' to webpack externals to prevent it from being bundled
//     config.externals = [...config.externals, "canvas"];

//     // Optionally disable 'canvas' in webpack resolution if necessary
//     // config.resolve.alias = {
//     //   ...config.resolve.alias,
//     //   canvas: false,
//     // };

//     return config;
//   },
// };

const nextConfig = {
  experimental: {
    // Import only the Mantine components each page uses instead of the whole
    // library (recommended by Mantine for the app router).
    optimizePackageImports: [
      "@mantine/core",
      "@mantine/hooks",
      "@mantine/charts",
      "@mantine/dates",
    ],
  },
  webpack: (config) => {
    config.externals = [...config.externals, { canvas: "canvas" }]; // required to make Konva & react-konva work
    // Next.js doesn't rebuild cached CSS when the PostCSS config or its plugins
    // change, so without this Vercel keeps shipping the old CSS.
    config.cache?.buildDependencies?.config?.push(
      require.resolve("./postcss.config.cjs"),
      require.resolve("./package-lock.json")
    );
    return config;
  },
};

module.exports = nextConfig;
