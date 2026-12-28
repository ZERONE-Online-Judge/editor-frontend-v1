// Shared source in core_services_v1/tools/site_ui. Publish with sync_site_ui.py.
import messages from "./guideMessages.json";

type Translator = (
  label: string,
  language: string,
  previous?: string,
) => string | undefined;
const translations: Record<string, string[]> = messages;
const columns = new Map([
  ["en", 0],
  ["ja", 1],
  ["zh-CN", 2],
]);

export const translateGuide: Translator = (label, language) => {
  const column = columns.get(language);
  if (column === undefined) return;
  const lookup = (key: string) => translations[key]?.[column];
  const exact = lookup(label);
  if (exact !== undefined) return exact;

  const clock = /^(\d{1,2})시\s*(\d{1,2})분\s*(\d{1,2})초$/.exec(label);
  if (clock)
    return clock
      .slice(1)
      .map((n) => n.padStart(2, "0"))
      .join(":");

  if (/^(?:AC|MLE) \d+회(?: · (?:AC|MLE) \d+회)*$/.test(label)) {
    return label.replace(/회/g, [" runs", " 回", " 次"][column]);
  }
  const runs = /^([\d,]+)회 (반복|탐색)$/.exec(label);
  if (runs) {
    const units =
      runs[2] === "탐색"
        ? [" searches", " 回の探索", " 次查找"]
        : [" iterations", " 回の反復", " 次循环"];
    return runs[1] + units[column];
  }
  if (/^\d+(?:\.\d+)?초(?: · \d+(?:\.\d+)?초)*$/.test(label)) {
    return label.replace(/초/g, column === 0 ? " s" : " 秒");
  }
  // The benchmark joins the environment description and calibration note
  // into one text node for both current and historical results.
  for (const prefix of [
    "현재 카탈로그의 언어·작업별 실측입니다.",
    "2026-12-04 이전 실행 환경의 측정값입니다. 현재 환경의 성능을 나타내지 않습니다.",
  ]) {
    if (!label.startsWith(prefix + " ")) continue;
    const note = lookup(label.slice(prefix.length + 1));
    if (note) return lookup(prefix) + " " + note;
  }

  const adjustment =
    /^(기본 시간|기본 메모리) × ([\d.]+) \+ ([\d.]+)(초| MiB)$/.exec(label);
  if (adjustment) {
    const [, base, factor, bonus, unit] = adjustment;
    const suffix = unit === "초" ? (column === 0 ? " s" : " 秒") : unit;
    return `${lookup(base)} × ${factor} + ${bonus}${suffix}`;
  }
};

export function installGuideTranslations(service?: Translator) {
  const host = window as Window & {
    zojRegisterTranslations?: (translate: Translator) => void;
  };
  host.zojRegisterTranslations?.(
    (label, language, previous) =>
      service?.(label, language, previous) ??
      translateGuide(label, language, previous),
  );
}
