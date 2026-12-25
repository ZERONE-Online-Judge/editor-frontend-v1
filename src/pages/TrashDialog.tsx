import { useEffect, useState } from 'react';
import { Modal, Notice } from '../components/ui';
import { post } from '../lib/api';

export type TrashTarget = { ids: string[] | null; name?: string };
type Preview = {
  snapshot: string;
  count: number;
  busy: number;
  published: number;
};

export default function TrashDialog({
  target,
  onClose,
  onDeleted,
}: {
  target: TrashTarget;
  onClose: () => void;
  onDeleted: (count: number) => void;
}) {
  const { ids, name } = target;
  const [preview, setPreview] = useState<Preview>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    post<Preview>('/problems/trash/preview', { ids }, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setPreview(result);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message);
      });
    return () => controller.abort();
  }, [ids]);

  async function purge() {
    if (busy || error || !preview?.count) return;
    setBusy(true);
    try {
      const result = await post<{ deleted: number }>('/problems/trash/purge', {
        ids,
        snapshot: preview.snapshot,
      });
      onDeleted(result.deleted);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : '삭제 결과를 확인할 수 없습니다. 목록을 다시 확인해 주세요.',
      );
      setBusy(false);
    }
  }

  return (
    <Modal
      className="trash-dialog"
      title={ids === null ? '휴지통 비우기' : '문제 영구 삭제'}
      onClose={() => {
        if (!busy) onClose();
      }}
      footer={
        <>
          <button
            type="button"
            className="button"
            disabled={busy}
            onClick={onClose}
          >
            {error || preview?.count === 0 ? '닫기' : '취소'}
          </button>
          {!error && !!preview?.count && (
            <button
              type="button"
              className="button danger"
              disabled={busy}
              onClick={() => void purge()}
            >
              {busy
                ? '삭제 중'
                : preview.count.toLocaleString() + '개 영구 삭제'}
            </button>
          )}
        </>
      }
    >
      {error ? (
        <Notice tone="error">{error}</Notice>
      ) : !preview ? (
        <p role="status">삭제할 문제를 확인하고 있습니다.</p>
      ) : (
        <>
          {ids === null && (
            <p>
              현재 폴더와 검색 조건에 관계없이 모든 페이지에서 내가 소유한
              휴지통 문제를 대상으로 합니다.
            </p>
          )}
          {name && (
            <p className="trash-name">
              <strong>{name}</strong>
            </p>
          )}
          {preview.count > 0 ? (
            <Notice tone="warning">
              문제 {preview.count.toLocaleString()}개와 해당 문제의 수정 이력,
              검증 기록을 영구 삭제합니다. 이 작업은 되돌릴 수 없습니다.
            </Notice>
          ) : (
            <p role="status">지금 삭제할 수 있는 문제가 없습니다.</p>
          )}
          {preview.published > 0 && (
            <p>
              대회 전송 이력이 있는 문제 {preview.published.toLocaleString()}
              개는 휴지통에 남습니다.
            </p>
          )}
          {preview.busy > 0 && (
            <p>
              작업이 진행 중인 문제 {preview.busy.toLocaleString()}개는 작업이
              끝난 뒤 다시 삭제해 주세요.
            </p>
          )}
        </>
      )}
    </Modal>
  );
}
