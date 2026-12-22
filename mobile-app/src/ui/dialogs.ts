export interface DialogOptions {
  mode: 'confirm' | 'prompt' | 'dual';
  kicker?: string;
  title: string;
  message?: string;
  confirmText?: string;
  danger?: boolean;
  label1?: string;
  defaultValue1?: string;
  placeholder1?: string;
  label2?: string;
  defaultValue2?: string;
  placeholder2?: string;
}

type DialogResult = boolean | string | [string, string] | null;

let activeCancelFn: (() => void) | null = null;

export function isDialogOpen(): boolean {
  const el = document.getElementById('modal-dialog');
  return Boolean(el && !el.classList.contains('hidden'));
}

export function dismissActiveDialog(): boolean {
  if (activeCancelFn) {
    activeCancelFn();
    return true;
  }
  return false;
}

export function openAppDialog(opts: DialogOptions, onErrorToast: (msg: string) => void): Promise<DialogResult> {
  return new Promise((resolve) => {
    const overlay = document.getElementById('modal-dialog')!;
    const kickerEl = document.getElementById('dialog-kicker')!;
    const titleEl = document.getElementById('dialog-title')!;
    const msgEl = document.getElementById('dialog-message')!;
    const inputsWrap = document.getElementById('dialog-inputs')!;
    const label1 = document.getElementById('dialog-label-1')!;
    const input1 = document.getElementById('dialog-input-1') as HTMLInputElement;
    const group2 = document.getElementById('dialog-group-2')!;
    const label2 = document.getElementById('dialog-label-2')!;
    const input2 = document.getElementById('dialog-input-2') as HTMLInputElement;
    const cancelBtn = document.getElementById('btn-dialog-cancel')!;
    const confirmBtn = document.getElementById('btn-dialog-confirm')!;

    kickerEl.textContent = opts.kicker || (opts.mode === 'confirm' ? 'CONFIRMATION' : 'INPUT ARCHIVE');
    titleEl.textContent = opts.title || '确认操作';
    confirmBtn.textContent = opts.confirmText || '确认';
    confirmBtn.classList.toggle('danger-fill', Boolean(opts.danger));

    if (opts.message) {
      msgEl.textContent = opts.message;
      msgEl.classList.remove('hidden');
    } else {
      msgEl.classList.add('hidden');
    }

    if (opts.mode === 'prompt' || opts.mode === 'dual') {
      inputsWrap.classList.remove('hidden');
      label1.textContent = opts.label1 || '名称';
      input1.value = opts.defaultValue1 || '';
      input1.placeholder = opts.placeholder1 || '';
      if (opts.mode === 'dual') {
        group2.classList.remove('hidden');
        label2.textContent = opts.label2 || '二级名称';
        input2.value = opts.defaultValue2 || '';
        input2.placeholder = opts.placeholder2 || '';
      } else {
        group2.classList.add('hidden');
      }
    } else {
      inputsWrap.classList.add('hidden');
    }

    overlay.classList.remove('hidden');
    if (opts.mode === 'prompt' || opts.mode === 'dual') {
      setTimeout(() => {
        input1.focus();
        input1.select();
      }, 40);
    }

    const cleanup = () => {
      activeCancelFn = null;
      overlay.classList.add('hidden');
      cancelBtn.removeEventListener('click', onCancel);
      confirmBtn.removeEventListener('click', onConfirm);
      overlay.removeEventListener('click', onBackdrop);
      document.removeEventListener('keydown', onKey);
    };

    const onCancel = () => {
      cleanup();
      resolve(null);
    };
    activeCancelFn = onCancel;

    const onConfirm = () => {
      if (opts.mode === 'confirm') {
        cleanup();
        resolve(true);
      } else if (opts.mode === 'prompt') {
        const val = input1.value.trim();
        if (!val) {
          onErrorToast('请输入内容');
          input1.focus();
          return;
        }
        cleanup();
        resolve(val);
      } else {
        const v1 = input1.value.trim();
        const v2 = input2.value.trim();
        if (!v1) {
          onErrorToast('请填写一级空间名称');
          input1.focus();
          return;
        }
        if (!v2) {
          onErrorToast('请填写二级分区名称');
          input2.focus();
          return;
        }
        cleanup();
        resolve([v1, v2]);
      }
    };

    const onBackdrop = (e: MouseEvent) => {
      if (e.target === overlay) onCancel();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
      if (e.key === 'Enter') {
        e.preventDefault();
        onConfirm();
      }
    };

    cancelBtn.addEventListener('click', onCancel);
    confirmBtn.addEventListener('click', onConfirm);
    overlay.addEventListener('click', onBackdrop);
    document.addEventListener('keydown', onKey);
  });
}
