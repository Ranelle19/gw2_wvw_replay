// Sends pressure labels to Ranelle.
import { Show, createMemo, createSignal } from 'solid-js';
import { labelRows, sendLabels, wasSent } from '../../fight/pressure-labels.ts';
import { state } from '../../state.ts';
import { alertBox } from '../../toast.ts';
import { readSetting, saveSetting } from '../../util/settings.ts';
import { Dialog } from '../components/dialog.tsx';

const s = (n: number) => (n === 1 ? '' : 's');
const moments = (n: number) => `${n} marked moment${s(n)}`;

export function SendLabels() {
  return (
    <Dialog name="labels" id="psend" label="Send labels" title="Send your labels" close="Close">
      <LabelForm />
    </Dialog>
  );
}

function LabelForm() {
  const rows = createMemo(labelRows);
  const pending = () => rows().filter(r => r.st === 'pending');
  const unconfirmed = () => rows().filter(r => r.st === 'unconf' && !r.removed);
  const confirmed = () => rows().filter(r => r.st === 'acked' && !r.removed);
  // null: whatever there is to send
  const [chosen, setAgain] = createSignal<boolean | null>(null);
  const again = () => chosen() ?? !pending().length;
  const [sending, setSending] = createSignal(false);
  let name!: HTMLInputElement;
  let comment!: HTMLTextAreaElement;

  const toSend = () => [...pending(), ...(again() ? rows().filter(r => r.st === 'unconf') : [])];
  const send = async () => {
    const who = name.value.trim().slice(0, 60);
    saveSetting('gw2r_pname', who);
    setSending(true);
    const { confirmed, failed, error } = await sendLabels(toSend(), who, comment.value.trim());
    setSending(false);
    if (failed) {
      alertBox(
        `${moments(failed)} could not be sent${error ? ` (${error})` : ''}. They are still saved here: try again later, or use Export.`,
      );
      return;
    }
    if (state.dialog === 'labels') state.dialog = null;
    alertBox(`Sent and confirmed ${moments(confirmed)}. Thank you!`);
  };

  const changes = () => {
    const removed = pending().filter(r => r.removed).length;
    const changed = pending().filter(r => !r.removed && wasSent(r)).length;
    if (!changed && !removed) return '';
    const parts = [changed && `${changed} changed`, removed && `${removed} removed`].filter(Boolean);
    return ` (${parts.join(', ')} since you sent ${changed + removed === 1 ? 'it' : 'them'})`;
  };
  const commanders = () => {
    const names = [...new Set([...pending(), ...unconfirmed()].flatMap(r => r.cmd ?? []))];
    return names.slice(0, 3).join(', ') + (names.length > 3 ? '…' : '');
  };

  return (
    <>
      <div id="psInfo" class="note">
        <Show when={pending().length} fallback="No new or changed marks.">
          <b>{pending().length}</b> marked moment{s(pending().length)} ready to send{changes()}.
        </Show>
        <Show when={unconfirmed().length}>
          <br />
          <label style={{ display: 'flex', gap: '6px', 'align-items': 'flex-start', 'margin-top': '6px' }}>
            <input type="checkbox" id="psUnc" checked={again()} onChange={e => setAgain(e.currentTarget.checked)} />{' '}
            <span>
              Also send again the <b>{unconfirmed().length}</b> sent before but <b>not confirmed</b> (from an older
              version or a failed reply). Sending again is safe: the newest copy of each moment replaces the older one.
            </span>
          </label>
        </Show>
        <Show when={confirmed().length}>
          <br />
          {confirmed().length} confirmed as received.
        </Show>
        <Show when={pending().length || unconfirmed().length}>
          <br />
          <span style={{ opacity: '.85' }}>
            Each one holds: the log file name, the time, your call (focused / not / unsure), the commander's character
            name ({commanders()}) and the pressure numbers from the card.
          </span>
        </Show>
      </div>
      <label class="field">
        Your name or Discord name (optional)
        <input ref={name} id="psName" maxlength="60" defaultValue={readSetting('gw2r_pname', '')} />
      </label>
      <label class="field">
        Comment (optional): anything the numbers got wrong?
        <textarea ref={comment} id="psCom" rows="3" maxlength="1500" />
      </label>
      <div class="row dialog-actions">
        <button id="psGo" class="sm" disabled={sending() || !toSend().length} onClick={send}>
          {sending() ? 'Sending…' : 'Send'}
        </button>
      </div>
      <div class="note privacy">
        Goes to a Google Sheet run by Ranelle, which confirms what it saved. Only what is listed above is sent: no
        account names, no other log data.
      </div>
    </>
  );
}
