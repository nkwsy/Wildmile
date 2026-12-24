import { Center, Loader } from "@mantine/core";

// Shown in place of a page while the server is still rendering it, so that
// following a link responds straight away instead of appearing to do nothing.
export default function Loading() {
  return (
    <Center h="60vh">
      <Loader />
    </Center>
  );
}
