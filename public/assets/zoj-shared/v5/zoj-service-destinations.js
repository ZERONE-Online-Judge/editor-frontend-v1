export const serviceDestinations = [
  { product: 'home', label: '홈', href: 'https://zoj.kr/' },
  { product: 'contest', label: '대회', href: 'https://contest.zoj.kr/' },
  { product: 'editor', label: '에디터', href: 'https://editor.zoj.kr/' },
  { product: 'problems', label: '문제집', href: 'https://zoj.kr/services/problems/' },
];

export function serviceUrl(product, path = '') {
  const service = serviceDestinations.find((item) => item.product === product);
  return new URL(path, service.href).href;
}
