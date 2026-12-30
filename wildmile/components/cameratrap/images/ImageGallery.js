"use client";
import {
  Grid,
  Paper,
  Text,
  Stack,
  Group,
  Badge,
  Image,
  Pagination,
  Modal,
  Tooltip,
  ActionIcon,
  Box,
  NumberInput,
  Skeleton,
} from "@mantine/core";
import {
  IconEye,
  IconHeart,
  IconLink,
  IconPlayerPlay,
} from "@tabler/icons-react";
import Link from "next/link";

import { SpeciesConsensusBadges } from "../SpeciesConsensusBadges";
import { TransformWrapper, TransformComponent } from "react-zoom-pan-pinch";

import { LoadingOverlay } from "@mantine/core";
import { useState } from "react";
import { ObservationHistoryPopover } from "../ObservationHistory";

export function ImageGallery({
  images = [],
  loading = false,
  page = 1,
  totalImages = 0,
  imagesPerPage = 12,
  totalPages = null,
  onPageChange,
  emptyMessage = "No images found",
  imageHeight = 200,
}) {
  if (images.length === 0 && !loading) {
    return (
      <Text color="dimmed" align="center" py="xl">
        {emptyMessage}
      </Text>
    );
  }
  // First load: placeholders the size of the cards that are on their way.
  if (images.length === 0) {
    return (
      <>
        {/* Stands in for the pager so the grid does not jump when it appears */}
        <Skeleton height={36} width={260} radius="sm" />
        <Grid aria-busy="true" aria-label="Loading images">
          {Array.from({ length: imagesPerPage }, (_, index) => (
            <Grid.Col key={index} span={{ base: 12, sm: 6, md: 4, lg: 3 }}>
              <Skeleton height={imageHeight + 50} radius="sm" />
            </Grid.Col>
          ))}
        </Grid>
      </>
    );
  }
  if (!totalPages) {
    totalPages = Math.ceil(totalImages / imagesPerPage);
  }

  return (
    <>
      {totalPages > 1 && (
        <Group justify="flex-start">
          <Pagination
            total={totalPages}
            value={page}
            onChange={onPageChange}
            position="top"
            // mt="md"
          />
          <NumberInput
            clampBehavior="strict"
            value={page}
            onChange={onPageChange}
            min={1}
            max={totalPages}
            w={80}
          />
        </Group>
      )}
      {/* Dimmed while another page is on its way, so a click visibly registers */}
      <Grid
        aria-busy={loading}
        style={{ opacity: loading ? 0.45 : 1, transition: "opacity 150ms" }}
      >
        {images.map((image) => (
          <Grid.Col key={image._id} span={{ base: 12, sm: 6, md: 4, lg: 3 }}>
            <ImageCard image={image} imageHeight={imageHeight} />
          </Grid.Col>
        ))}
      </Grid>

      {totalPages > 1 && (
        <Pagination
          total={totalPages}
          value={page}
          onChange={onPageChange}
          position="center"
          mt="md"
        />
      )}
    </>
  );
}

export function ImageCard({ image, imageHeight }) {
  const [opened, setOpened] = useState(false);
  const [videoOpened, setVideoOpened] = useState(false);

  return (
    <Paper p="xs" withBorder>
      <Stack spacing="xs">
        <Image
          src={image.publicURL}
          alt={image.relativePath?.[image.relativePath.length - 1] || "Image"}
          radius="sm"
          height={imageHeight}
          fit="cover"
          // withPlaceholder
          style={{ cursor: "pointer" }}
          onClick={() => setOpened(true)}
        />
        <ImageInfo image={image} onVideoClick={() => setVideoOpened(true)} />

        <Modal
          opened={opened}
          onClose={() => setOpened(false)}
          size="xl"
          padding="xs"
        >
          <TransformWrapper
            defaultScale={1}
            wheel={{ step: 0.1 }} // how fast you zoom with the mouse wheel
            pinch={{ step: 0.2 }} // how fast you zoom with pinch gesture
            doubleClick={{ disabled: true }} // optional: disable double-click zoom
          >
            <TransformComponent>
              <Image
                src={image.publicURL}
                alt={
                  image.relativePath?.[image.relativePath.length - 1] || "Image"
                }
                fit="cover"
                height="90%"
              />
            </TransformComponent>
          </TransformWrapper>
          <Group justify="space-between" mt="md">
            <ObservationHistoryPopover mediaID={image.mediaID} />
            <Text size="sm" color="dimmed">
              Location:{" "}
              {image.deploymentId?.locationId?.locationName || "Unknown"}
            </Text>
            <ImageInfo image={image} onVideoClick={() => setVideoOpened(true)} />
          </Group>
        </Modal>
        <Modal
          opened={videoOpened}
          onClose={() => setVideoOpened(false)}
          title="Attached Video"
          size="lg"
        >
          {image?.videoUrl && (
            <video
              src={image.videoUrl}
              controls
              autoPlay
              style={{ width: "100%", maxHeight: "80vh" }}
            >
              Your browser does not support the video tag.
            </video>
          )}
        </Modal>
      </Stack>
    </Paper>
  );
}

function ImageInfo({ image, onVideoClick }) {
  return (
    <Stack justify="flex-start" gap={1}>
      <Group position="apart" wrap="nowrap">
        {image.reviewCount > 0 && (
          <Badge size="sm" variant="light" leftSection={<IconEye size={10} />}>
            {image.reviewCount}
          </Badge>
        )}
        {image.speciesConsensus && (
          <SpeciesConsensusBadges speciesConsensus={image.speciesConsensus} />
        )}
        {image.favoriteCount > 0 && (
          <Badge size="sm" variant="light" color="pink">
            <IconHeart size={10} /> {image.favoriteCount}
          </Badge>
        )}
      </Group>
      <Group wrap="nowrap" justify="space-between">
        <Text size="xs" mb={0} color="dimmed">
          {new Date(image.timestamp).toLocaleDateString("en-US", {
            timeZone: "UTC",
            year: "2-digit",
            month: "numeric",
            day: "numeric",
            hour: "numeric",
            minute: "2-digit",
          })}
        </Text>
        <Group gap={4} wrap="nowrap">
          {image?.videoUrl && (
            <Tooltip label="Play Video">
              <ActionIcon
                onClick={onVideoClick}
                variant="subtle"
                size="xs"
                color="teal"
              >
                <IconPlayerPlay size={14} />
              </ActionIcon>
            </Tooltip>
          )}
          <Tooltip label="Go to image">
            <ActionIcon
              component={Link}
              href={`/cameratrap/identify/${image.mediaID}`}
              variant="subtle"
              size="xs"
              justify="flex-end"
            >
              <IconLink size={14} />
            </ActionIcon>
          </Tooltip>
        </Group>
      </Group>
    </Stack>
  );
}
