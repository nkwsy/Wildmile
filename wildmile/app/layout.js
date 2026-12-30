// import { Html, Main, NextScript } from "next/document";
// import "@mantine/core/styles/global.css";
import "@mantine/core/styles.css";
import "@mantine/dates/styles.css";
import "@mantine/notifications/styles.css";
import "@mantine/charts/styles.css";

import { SpeedInsights } from "@vercel/speed-insights/next";
import { Analytics } from "@vercel/analytics/react";

// import dayjs from "dayjs";
// import customParseFormat from "dayjs/plugin/customParseFormat";

// import Hydration from "/lib/hydration"; // (c)

// import Head from "next/head";
import {
  MantineProvider,
  //   AppShell,
  ColorSchemeScript,
  createTheme,
  DirectionProvider,
  v8CssVariablesResolver,
} from "@mantine/core";
import { Notifications } from "@mantine/notifications";

import { HeaderNav } from "/components/nav_bar";
import collapseClasses from "/styles/collapse.module.css";
// import Footer from "../components/footer";

export const metadata = {
  title: "Urban Rivers",
  description: "",
};

const theme = createTheme({
  /** Put your mantine theme override here */
  lineHeights: {
    xs: 0.7,
    sm: 1,
    md: 1.2,
    lg: 1.5,
    xl: 1.6,
  },
  // Mantine 9 made corners rounder and medium text bolder
  defaultRadius: "sm",
  fontWeights: { medium: "500" },
  // Keep how these looked and behaved before Mantine 8 and 9 changed them.
  components: {
    Switch: { defaultProps: { withThumbIndicator: false } },
    // Mantine 9 also keeps an open dropdown on one side when its size changes
    Popover: {
      defaultProps: {
        hideDetached: false,
        preventPositionChangeWhenVisible: false,
      },
    },
    Tooltip: { defaultProps: { hideDetached: false } },
    Portal: { defaultProps: { reuseTargetNode: false } },
    // Without this, photos in the galleries grow from 138px to 200px high
    Image: { styles: { root: { flex: 0 } } },
    // Mantine 9 stops the effects of hidden content and runs them again when it
    // shows. That would reset filters and load data again.
    Tabs: { defaultProps: { keepMountedMode: "display-none" } },
    Accordion: { defaultProps: { keepMountedMode: "display-none" } },
    Collapse: {
      defaultProps: {
        keepMountedMode: "display-none",
        // A closed section keeps the gap around it
        className: collapseClasses.root,
      },
    },
    // Mantine 9 ties the weight of buttons to medium text, which would make them
    // thinner, and cuts the space above and below their text
    Button: {
      styles: {
        root: { "--mantine-font-weight-medium": "600" },
        label: { textBoxTrim: "none" },
      },
    },
    Chip: { styles: { label: { textBoxTrim: "none" } } },
    // Mantine 8 made these 2 to 6px lower, and Mantine 9 gave the selected option
    // sharper corners
    SegmentedControl: {
      styles: {
        indicator: { borderRadius: "var(--mantine-radius-default)" },
        label: { borderRadius: "var(--mantine-radius-default)" },
        root: {
          "--sc-padding-xs": "3px 6px",
          "--sc-padding-sm": "5px 10px",
          "--sc-padding-md": "7px 14px",
          "--sc-padding-lg": "9px 16px",
          "--sc-padding-xl": "12px 20px",
        },
      },
    },
    // Recharts 3 sorts legends by name. A chart with its own legendProps has to
    // repeat this.
    BarChart: { defaultProps: { legendProps: { itemSorter: null } } },
    LineChart: { defaultProps: { legendProps: { itemSorter: null } } },
    CompositeChart: { defaultProps: { legendProps: { itemSorter: null } } },
  },
});

// import { WebVitals } from "./_components/web-vitals";
export default function RootLayout({ children }) {
  // dayjs.extend(customParseFormat);
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <ColorSchemeScript />
      </head>
      <body>
        {/* <WebVitals /> */}

        {/* <Hydration /> */}

        <MantineProvider
          theme={theme}
          cssVariablesResolver={v8CssVariablesResolver}
        >
          <Notifications pauseResetOnHover="notification" />
          <HeaderNav>{children}</HeaderNav>
          <SpeedInsights />
          <Analytics />
        </MantineProvider>
      </body>
    </html>
  );
}

// export default function RootLayout({ children }) {
//   //   const { Component, pageProps } = props;

//   return (
//     <MantineProvider withGlobalStyles withNormalizeCSS theme={theme}>
//       <Html lang="en">
//         <Head>
//           <title>Urban River Management Page</title>
//           <meta
//             name="viewport"
//             content="minimum-scale=1, initial-scale=1, width=device-width"
//           />
//           <ColorSchemeScript defaultColorScheme="auto" />
//         </Head>
//         <body>
//           <AppShell>
//             <AppShell.Header>{/* <HeaderNav /> */}</AppShell.Header>
//             children
//             <AppShell.Footer>
//               <Footer />
//             </AppShell.Footer>
//           </AppShell>
//           <Main />
//           <NextScript />
//         </body>
//       </Html>
//     </MantineProvider>
//   );
// }
