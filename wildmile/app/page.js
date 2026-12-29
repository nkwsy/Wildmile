// "use client";
import {
  Title,
  Text,
  Container,
  Box,
  Paper,
  Grid,
  GridCol,
  Fieldset,
  LoadingOverlay,
} from "@mantine/core";
import {
  IconTrash,
  IconPlant2,
  IconListDetails,
  IconUsers,
  IconCameraDollar,
  IconMap,
} from "@tabler/icons-react";

import { IconCardGrid } from "../components/icon_card_grid";
import classes from "/styles/card.module.css";
import RandomPlant from "../components/plants/RandomPlant";
import { Suspense } from "react";

// The page is prerendered, which would otherwise freeze "A Random Plant" at
// whatever was picked during the last deploy. Regenerate it hourly instead.
export const revalidate = 3600;

export default function HomePage() {
  const cards = [
    {
      icon: IconTrash,
      title: "Trash",
      href: "/trash",
      description: "Check Trash Info",
    },
    {
      icon: IconPlant2,
      title: "Plants",
      href: "/plants",
      description: "Manage the plants on the wild mile",
    },
    // Projects is broken for the moment
    {
      icon: IconListDetails,
      title: "B.U.R.P.",
      href: "/burp",
      description: "See the Current Wild Mile Projects",
    },
    {
      icon: IconCameraDollar,
      title: "Camera Traps",
      href: "/cameratrap",
      description: "WM Camera Trap Data",
    },
    {
      icon: IconMap,
      title: "Locations",
      href: "/projects",
      description: "Plant maps & Install plans",
    },
  ];

  return (
    <>
      <Container maw="85%" my="5rem">
        <Title order={2} className={classes.title} ta="center" mt="sm">
          Home Page
        </Title>
        <Text c="dimmed" className={classes.description} ta="center" mt="md">
          Collecting and sharing data about Urban River's projects.
        </Text>
        <Box mt="lg">
          <Grid>
            <GridCol span={{ base: 12, md: 6, lg: 6 }}>
              {/* <Box> */}
              <IconCardGrid cards={cards} />
              {/* </Box> */}
            </GridCol>
            <GridCol span={{ base: 12, md: 6, lg: 6 }}>
              <Fieldset legend="A Random Plant">
                <Suspense>
                  <RandomPlant />
                </Suspense>
              </Fieldset>
            </GridCol>
          </Grid>
        </Box>
      </Container>
    </>
  );
}
