module.exports = {
  plugins: {
    "postcss-preset-mantine": {},
    "postcss-simple-vars": {
      // Mantine's default breakpoints
      variables: {
        "mantine-breakpoint-xs": "36em",
        "mantine-breakpoint-sm": "48em",
        "mantine-breakpoint-md": "62em",
        "mantine-breakpoint-lg": "75em",
        "mantine-breakpoint-xl": "88em",
      },
    },
    // This file replaces Next.js's own PostCSS setup, which adds browser
    // prefixes that Safari needs. Keep them, for the same browsers as Next.js.
    autoprefixer: {
      flexbox: "no-2009",
      overrideBrowserslist: [
        "chrome 64",
        "edge 79",
        "firefox 67",
        "opera 51",
        "safari 12",
      ],
    },
  },
};
