import { UserRoleManager } from "components/admin/UserRoleManager";
import { AlertLogin } from "components/alert";
import { getSession } from "lib/getSession";
import { canManageUsers } from "lib/userAccess";

export default async function Page() {
  const session = await getSession();
  if (!canManageUsers(session)) {
    return <AlertLogin />;
  }

  return <UserRoleManager />;
}
