import React, { useEffect, useId, useRef, useState } from 'react';
import { X, DownloadSimple, UploadSimple, Trash, CheckCircle, Warning } from '@phosphor-icons/react';
import type { UserProgress } from '../types';
import { exportProgressJson, parseImportedProgress } from '../utils/storage';

interface BackupModalProps {
  open: boolean;
  progress: UserProgress;
  onClose: () => void;
  onImport: (next: UserProgress) => void;
  onReset: () => void;
}

export const BackupModal: React.FC<BackupModalProps> = ({
  open,
  progress,
  onClose,
  onImport,
  onReset,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [statusMsg, setStatusMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      setStatusMsg(null);
      setConfirmReset(false);
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const onCloseEvt = () => onClose();
    dialog.addEventListener('close', onCloseEvt);

    const hasClosedBy = 'closedBy' in HTMLDialogElement.prototype;
    const handleBackdropClick = (event: MouseEvent) => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      const inside =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;
      if (!inside) dialog.close();
    };
    if (!hasClosedBy) dialog.addEventListener('click', handleBackdropClick);

    return () => {
      dialog.removeEventListener('close', onCloseEvt);
      if (!hasClosedBy) dialog.removeEventListener('click', handleBackdropClick);
    };
  }, [onClose]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseImportedProgress(text);
      if (!parsed) {
        setStatusMsg({ kind: 'err', text: '檔案格式錯誤，請選擇由本網站匯出的 JSON 進度檔。' });
        return;
      }
      onImport(parsed);
      setStatusMsg({ kind: 'ok', text: `已成功匯入 ${Object.keys(parsed.attempts).length} 筆作答紀錄。` });
    } catch {
      setStatusMsg({ kind: 'err', text: '讀取檔案失敗，請再試一次。' });
    } finally {
      e.target.value = '';
    }
  };

  const attemptTotal = Object.keys(progress.attempts).length;
  const wrongActive = Object.values(progress.wrongbook).filter((w) => !w.mastered).length;

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby={titleId}
      className="w-[min(92vw,30rem)]"
    >
      <div className="p-5">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 id={titleId} className="text-lg font-bold text-[var(--text-primary)]">
            讀書進度備份與同步
          </h2>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label="關閉備份視窗"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
          >
            <X size={18} weight="bold" aria-hidden="true" />
          </button>
        </div>

        <p className="mb-4 text-sm leading-relaxed text-[var(--text-secondary)]">
          所有作答紀錄與錯題本皆自動儲存於此瀏覽器。你可以匯出 JSON 檔案，方便在筆電、iPad 或手機間轉移進度。
        </p>

        <div className="mb-4 grid grid-cols-3 gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-3 text-center">
          <div>
            <div className="font-mono text-lg font-bold text-[var(--text-primary)]">{attemptTotal}</div>
            <div className="text-xs text-[var(--text-secondary)]">已刷題數</div>
          </div>
          <div>
            <div className="font-mono text-lg font-bold text-[var(--status-danger)]">{wrongActive}</div>
            <div className="text-xs text-[var(--text-secondary)]">待消錯題</div>
          </div>
          <div>
            <div className="font-mono text-lg font-bold text-[var(--brand-primary)]">{progress.examHistory.length}</div>
            <div className="text-xs text-[var(--text-secondary)]">模考次數</div>
          </div>
        </div>

        {statusMsg && (
          <div
            className={`mb-4 flex items-start gap-2 rounded-lg border px-3 py-2.5 text-sm ${
              statusMsg.kind === 'ok'
                ? 'border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success)]'
                : 'border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger)]'
            }`}
          >
            {statusMsg.kind === 'ok' ? (
              <CheckCircle size={18} weight="fill" className="mt-0.5 shrink-0" aria-hidden="true" />
            ) : (
              <Warning size={18} weight="fill" className="mt-0.5 shrink-0" aria-hidden="true" />
            )}
            <span>{statusMsg.text}</span>
          </div>
        )}

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => {
              exportProgressJson(progress);
              setStatusMsg({ kind: 'ok', text: '已下載進度備份 JSON 檔案。' });
            }}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[var(--brand-solid)] px-4 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-solid-hover)]"
          >
            <DownloadSimple size={18} weight="bold" aria-hidden="true" />
            匯出進度 JSON
          </button>

          <label className="flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-card)] px-4 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-muted)]">
            <UploadSimple size={18} weight="bold" aria-hidden="true" />
            匯入進度 JSON
            <input
              type="file"
              accept="application/json,.json"
              onChange={handleFileChange}
              className="sr-only"
            />
          </label>

          <div className="border-t border-[var(--border-subtle)] pt-3">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg text-sm font-medium text-[var(--status-danger)] transition-colors hover:bg-[var(--status-danger-bg)]"
              >
                <Trash size={16} aria-hidden="true" />
                重設所有作答紀錄
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onReset();
                    setConfirmReset(false);
                    setStatusMsg({ kind: 'ok', text: '已清除所有本地作答與錯題紀錄。' });
                  }}
                  className="flex min-h-[40px] flex-1 items-center justify-center rounded-lg bg-[var(--status-danger)] px-3 text-sm font-semibold text-white hover:opacity-90"
                >
                  確認清除
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="flex min-h-[40px] flex-1 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]"
                >
                  取消
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </dialog>
  );
};
