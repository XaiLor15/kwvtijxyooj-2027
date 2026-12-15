// Records toasts instead of rendering them.
export const toasts: { kind: string; message: string }[] = [];
const push = (kind: string) => (message: unknown) => {
  toasts.push({ kind, message: String(message) });
};
export const toast = {
  error: push("error"),
  success: push("success"),
  info: push("info"),
  warning: push("warning"),
};
