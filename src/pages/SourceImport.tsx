import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { post } from '../lib/api';
import { Notice } from '../components/ui';

type Opened = {
  id: string;
  source: 'contest' | 'published' | 'managed' | 'review' | 'revision';
};

export default function SourceImport() {
  const navigate = useNavigate();
  const [source] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    const contest = params.get('contest');
    const problem = params.get('problem');
    const token = sessionStorage.getItem('zoj:problem-transfer');
    return contest && problem
      ? { kind: 'contest', contest_id: contest, problem_id: problem }
      : token
        ? { kind: 'problems', token }
        : null;
  });
  const [error, setError] = useState(
    source
      ? ''
      : '전송 정보가 없습니다. 문제를 선택한 화면에서 다시 열어 주세요.',
  );
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    sessionStorage.removeItem('zoj:problem-transfer');
    if (!source) return;
    post<Opened>('/imports/source', source)
      .then((opened) => {
        const tab = ['review', 'revision'].includes(opened.source)
          ? 'review'
          : opened.source === 'managed'
            ? 'statements'
            : 'overview';
        void navigate('/problems/' + opened.id + '/' + tab, { replace: true });
      })
      .catch((reason: Error) => setError(reason.message));
  }, [navigate, source]);

  return (
    <div className="page-container">
      {error ? (
        <div role="alert">
          <Notice>{error}</Notice>
          <Link to="/problems" className="button">
            내 문제
          </Link>
        </div>
      ) : (
        <div className="loading" role="status">
          지문과 채점 자료를 에디터에서 열고 있습니다.
        </div>
      )}
    </div>
  );
}
