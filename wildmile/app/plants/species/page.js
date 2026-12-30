import {
  SimpleGrid,
  Text,
  Card,
  Image,
  Badge,
  Modal,
  Title,
  Container,
  TextInput,
  Textarea,
  Button,
} from "@mantine/core";
import { Suspense } from "react";

import dbConnect from "/lib/db/setup";
import Plant from "/models/Plant";
import { useDisclosure } from "@mantine/hooks";
import { useForm } from "@mantine/form";
import classes from "/styles/imagecard.module.css";
// import plants from "pages/api/plants";
import { get } from "mongoose";
import Species from "./species";
import { getPlants } from "/app/actions/PlantActions";
import NewPlant from "../new";

export default async function Page() {
  return (
    <>
      <Container maw="95%" my="5rem">
        <Title order={2} className={classes.title} ta="center" mt="sm">
          Urban River Plants Resources
        </Title>
        <Text
          c="dimmed"
          className={classes.description}
          ta="center"
          mt="md"
        >
          Collecting and sharing data about Urban River's projects.
        </Text>

        <NewPlant />
        <SimpleGrid
          mt={40}
          cols={{ base: 1, xs: 2, sm: 3, lg: 5, xl: 4 }}
          spacing={{ base: "sm", sm: "md" }}
        >
          {/* <Suspense fallback={<div>Loading...</div>}> */}
          <Species />
          {/* </Suspense> */}
        </SimpleGrid>
      </Container>
    </>
  );
}
