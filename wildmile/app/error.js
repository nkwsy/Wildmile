"use client";
import { useEffect } from "react";
import { Button, Center, Stack, Text, Title } from "@mantine/core";

// Shown when a page fails to render (for example, the database could not be
// reached), in place of the framework's blank "Application error" screen.
export default function PageError({ error, reset }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <Center h="60vh">
      <Stack align="center" gap="sm">
        <Title order={3}>Something went wrong</Title>
        <Text c="dimmed">
          This page could not be loaded. The problem may be temporary.
        </Text>
        <Button onClick={reset}>Try again</Button>
      </Stack>
    </Center>
  );
}
