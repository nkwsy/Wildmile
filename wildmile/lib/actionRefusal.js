import { notifications } from "@mantine/notifications";

/**
 * For forms that call server actions.
 *
 * An action that will not act for the caller (not signed in, or missing the
 * role it needs) returns { success: false, error } rather than throwing. It is
 * JSON-encoded when the action normally returns a JSON string.
 */

// The reason an action gave for refusing, or null if `result` is not a refusal.
export function refusalMessage(result) {
  let value = result;
  if (typeof value === "string") {
    try {
      value = JSON.parse(value);
    } catch {
      return null;
    }
  }
  if (value && typeof value === "object" && value.success === false) {
    return String(value.error || "That could not be saved.");
  }
  return null;
}

// Tells the user why and returns true if the action was refused.
export function notifyIfRefused(result) {
  const message = refusalMessage(result);
  if (!message) return false;
  notifications.show({
    // One notice per reason, however many times the action is retried.
    id: `refused:${message}`,
    color: "red",
    title: "Not saved",
    message:
      message === "Unauthorized" ? "Please log in and try again." : message,
  });
  return true;
}
