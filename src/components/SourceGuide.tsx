import { Link } from 'react-router-dom';
import type { WorkspaceData } from '../lib/types';
import './SourceGuide.css';

export default function SourceGuide({ data }: { data: WorkspaceData }) {
  const source = data.import_source;
  if (!source) return null;
  const review = source.kind === 'review' || source.kind === 'revision';
  const managed = source.kind === 'managed';
  const reviewPath = source.kind === 'review' ? 'review' : 'revision-requests';
  const path = '/problems/' + data.problem.id;
  return (
    <aside className="source-guide" aria-label="가져온 문제 안내">
      <div>
        <strong>
          {review
            ? '심사용 사본'
            : source.kind === 'contest'
              ? '대회 문제 사본'
              : (managed ? '관리자 수정 · 문제 ' : '문제 ') +
                source.reference.padStart(5, '0') +
                ' · r' +
                source.revision +
                ' 수정본'}
        </strong>
        <span>
          {review
            ? '여기서 수정하거나 검증해도 제출된 원본은 유지됩니다.'
            : source.kind === 'contest'
              ? '수정 후 커밋하고 검증된 패키지로 문제집 공개를 신청하세요.'
              : managed
                ? '커밋 후 검증된 패키지로 수정을 요청하세요. 승인되면 같은 문제 번호에 반영됩니다.'
                : '수정 후 커밋하고 검증된 패키지로 같은 번호에 수정 검토를 요청하세요.'}
        </span>
      </div>
      <nav aria-label="작업 바로가기">
        <Link to={path + '/statements'}>지문</Link>
        <Link to={path + '/tests'}>테스트</Link>
        <Link to={path + '/verification'}>검증</Link>
        {review ? (
          <a
            href={
              'https://admin.zoj.kr/problems/' +
              reviewPath +
              '/' +
              source.reference
            }
          >
            심사로 돌아가기
          </a>
        ) : (
          <Link to={path + '/packages'}>
            {source.kind === 'contest'
              ? '패키지 · 공개 신청'
              : '패키지 · 수정 요청'}
          </Link>
        )}
        {managed && (
          <a href={'https://admin.zoj.kr/problems/manage/' + source.reference}>
            문제 관리로 돌아가기
          </a>
        )}
      </nav>
    </aside>
  );
}
