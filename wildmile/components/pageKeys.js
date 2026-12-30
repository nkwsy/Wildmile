"use client";

// In Mantine 9, Page Up and Page Down change a focused number by 10. This leaves
// them to the browser, which scrolls the page. app/layout.js passes it to every
// NumberInput as onKeyDownCapture.
export function leavePageKeysToBrowser(event) {
  if (event.key === "PageUp" || event.key === "PageDown") {
    event.stopPropagation();
  }
}
