export function accountHandleLabel(handle?: string | null) {
  return handle?.trim() || '아이디 미등록';
}
