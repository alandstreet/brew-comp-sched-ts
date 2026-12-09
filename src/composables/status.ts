/**
 * One line of transient status in the header ("Saved to x.json", "Entry deleted").
 * Replaces pop-up notifications: the message sits where the eye already is and fades.
 */
import { reactive } from 'vue';

export interface StatusAction {
  label: string;
  run: () => void;
}

export const status = reactive<{ text: string; kind: 'info' | 'good' | 'bad'; action: StatusAction | null }>({
  text: '',
  kind: 'info',
  action: null,
});

let timer: ReturnType<typeof setTimeout> | undefined;

/** Shows a message. ms = 0 keeps it until replaced. */
export function say(text: string, kind: 'info' | 'good' | 'bad' = 'info', ms = 5000, action: StatusAction | null = null) {
  clearTimeout(timer);
  status.text = text;
  status.kind = kind;
  status.action = action;
  if (ms > 0) {
    timer = setTimeout(() => {
      status.text = '';
      status.action = null;
    }, ms);
  }
}
