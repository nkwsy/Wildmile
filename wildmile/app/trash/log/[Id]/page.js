import {
  Stepper,
  Button,
  Group,
  Textarea,
  NumberInput,
  Paper,
  Title,
  Container,
  Select,
  LoadingOverlay,
  Affix,
  Space,
} from "@mantine/core";
// import { DateTimePicker } from "@mantine/dates";
// import TrashItemTable from '../../components/trash_item_table'
import TrashItemAccordian from "components/trash_item_accordian";
import { Suspense } from "react";
import { getItemsFromLog, getTrashLogById } from "app/actions/TrashActions";
import { revalidatePath } from "next/cache";
import TrashForm from "components/trash/trash_form";

import Link from "components/Link";
import { AlertLogin } from "components/alert";
import { getSession } from "lib/getSession";

export async function renderAccordian(logId, readOnly) {
  const props = await getItemsFromLog(logId);
  // console.log("Props:", props);
  return <TrashItemAccordian props={props} readOnly={readOnly} />;
}

export async function renderTrashForm(logId) {
  const props = await getTrashLogById(logId);
  console.log("Props:", props);
  return <TrashForm props={props} />;
}

export default async function page(props) {
  const params = await props.params;
  console.log("Params:", params);
  const session = await getSession();

  return (
    <>
      <Container>
        <Paper withBorder shadow="md" py={"md"} px={"xl"} mt={30} radius="md">
          <Title mb={30} ta="center">
            Create a new trash log
          </Title>
          {/* <Suspense>{renderTrashForm(params.Id)}</Suspense> */}
          <Group>
            <Button
              component={Link}
              color="yellow"
              href={`/trash/log/${params.Id}/edit`}
            >
              Edit Form
            </Button>
          </Group>
          <Space h="md" />
          {!session && (
            <>
              <AlertLogin>Please login to change these counts.</AlertLogin>
              <Space h="md" />
            </>
          )}
          <Suspense>{renderAccordian(params.Id, !session)}</Suspense>

          <Button component={Link} href="/trash">
            Done
          </Button>
        </Paper>
      </Container>
    </>
  );
}
