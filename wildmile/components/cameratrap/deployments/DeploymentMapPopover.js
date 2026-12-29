"use client";
import dynamic from "next/dynamic";
import { Button, Center, Loader, Popover } from "@mantine/core";
import { useDeploymentMap } from "./DeploymentMapContext";

// The map, and the large map library behind it, is downloaded the first time
// the popover is opened instead of with every page that shows the button.
const DeploymentMapObject = dynamic(
  () => import("./DeploymentMap").then((mod) => mod.DeploymentMapObject),
  {
    ssr: false,
    loading: () => (
      <Center h={400}>
        <Loader />
      </Center>
    ),
  }
);

export function DeploymentMapPopover({ handleFilterChange }) {
  const { selectedLocation, setSelectedLocation } = useDeploymentMap();

  if (selectedLocation) {
    handleFilterChange(selectedLocation);
  }
  return (
    <Popover
      width={600}
      position="bottom"
      clickOutsideEvents={["mouseup", "touchend"]}
    >
      <Popover.Target>
        <Button>Open Map</Button>
      </Popover.Target>
      <Popover.Dropdown>
        <DeploymentMapObject />
      </Popover.Dropdown>
    </Popover>
  );
}
