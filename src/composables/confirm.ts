/** Promise-based confirmation, rendered by ConfirmHost.vue (one instance, in App.vue). */
import { reactive } from 'vue';

export const confirmState = reactive<{
  open: boolean;
  title: string;
  message: string;
  okLabel: string;
  danger: boolean;
  resolve: ((ok: boolean) => void) | null;
}>({ open: false, title: '', message: '', okLabel: 'OK', danger: false, resolve: null });

export function confirm(opts: { title: string; message: string; okLabel?: string; danger?: boolean }): Promise<boolean> {
  confirmState.resolve?.(false);
  return new Promise((resolve) => {
    Object.assign(confirmState, {
      open: true,
      title: opts.title,
      message: opts.message,
      okLabel: opts.okLabel ?? 'OK',
      danger: opts.danger ?? false,
      resolve,
    });
  });
}

export function settleConfirm(ok: boolean) {
  const r = confirmState.resolve;
  confirmState.open = false;
  confirmState.resolve = null;
  r?.(ok);
}
