export const singleVerificationLanguages = [
  'c99',
  'cpp17',
  'python3',
  'pypy3',
  'java8',
  'kotlin',
] as const;
export type SingleVerificationLanguage =
  (typeof singleVerificationLanguages)[number];
export const singleVerificationTags = [
  'OK',
  'RJ',
  'TL',
  'TO',
  'TM',
  'WA',
  'ML',
  'RE',
] as const;
export type SingleVerificationTag = (typeof singleVerificationTags)[number];
const extensions: Record<SingleVerificationLanguage, string> = {
  c99: '.c',
  cpp17: '.cpp',
  python3: '.py',
  pypy3: '.py',
  java8: '.java',
  kotlin: '.kt',
};

export const singleVerificationFileAccept = [
  ...new Set([...Object.values(extensions), '.cc', '.cxx']),
].join(',');

export async function readSingleVerificationFile(
  file: File,
  preferredLanguage: SingleVerificationLanguage,
) {
  const dot = file.name.lastIndexOf('.');
  const suffix = dot < 0 ? '' : file.name.slice(dot).toLowerCase();
  const extension = suffix === '.cc' || suffix === '.cxx' ? '.cpp' : suffix;
  const language =
    extension === extensions[preferredLanguage]
      ? preferredLanguage
      : singleVerificationLanguages.find(
          (key) => extensions[key] === extension,
        );
  if (!language)
    throw new Error(
      'Java, Kotlin, Python/PyPy, C, C++ 소스 파일을 선택하세요.',
    );

  const base = file.name.slice(0, dot).trim();
  filenameWithExtension(base, extension);
  if (file.size > 1024 * 1024)
    throw new Error('단일 검증 코드는 파일당 1MiB까지 불러올 수 있습니다.');
  const bytes = await file.arrayBuffer();
  let code: string;
  try {
    code = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new Error('UTF-8로 저장된 소스 파일을 선택하세요.');
  }
  if (code.includes('\0')) throw new Error('텍스트 소스 파일을 선택하세요.');
  if (!code.trim()) throw new Error('코드가 들어 있는 소스 파일을 선택하세요.');
  return { base, language, code };
}

export function singleVerificationFilename(
  base: string,
  language: SingleVerificationLanguage,
) {
  if (!extensions[language])
    throw new Error('ZOJ 채점기에서 지원하는 언어를 선택하세요.');
  const stem = base.trim().replace(/\.(?:c|cc|cpp|cxx|py|java|kt)$/i, '');
  return filenameWithExtension(stem, extensions[language]);
}

function filenameWithExtension(stem: string, extension: string) {
  if (!stem) throw new Error('확장자를 제외한 파일명을 입력하세요.');
  if (!/^[A-Za-z0-9_][A-Za-z0-9_-]*$/.test(stem))
    throw new Error(
      '파일명에는 영문·숫자·밑줄·하이픈만 사용하세요. 폴더 경로와 점은 사용할 수 없습니다.',
    );
  const filename = stem + extension;
  if (filename.length > 100)
    throw new Error('확장자를 포함한 파일명은 100자 이내로 입력하세요.');
  return filename;
}
