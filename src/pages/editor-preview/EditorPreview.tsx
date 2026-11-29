import type { PropsWithChildren } from 'react';
import { Icon } from '../../components/ui';
import './EditorPreview.css';

// The hairline window is adapted from Stageshow's MIT-licensed window kit.
function PreviewWindow({ children }: PropsWithChildren) {
  return (
    <div className="ss-window" data-chrome="hairline">
      <div className="ss-window__bar">
        <span className="ss-window__lights">
          <span className="ss-window__dot" />
          <span className="ss-window__dot" />
          <span className="ss-window__dot" />
        </span>
        <span className="ss-window__url">editor.zoj.kr</span>
      </div>
      <div className="ss-window__body">{children}</div>
    </div>
  );
}

export default function EditorPreview() {
  return (
    <div className="editor-home-preview ss-stage" aria-hidden="true">
      <PreviewWindow>
        <div className="editor-preview-toolbar">
          <Icon name="file" size={16} />
          <span>지문</span>
          <span>테스트</span>
          <span>패키지</span>
        </div>
        <div className="editor-preview-workspace">
          <aside className="editor-preview-rail">
            <span>
              <Icon name="file" size={16} />
            </span>
            <span>
              <Icon name="code" size={16} />
            </span>
            <span>
              <Icon name="tests" size={16} />
            </span>
            <span>
              <Icon name="box" size={16} />
            </span>
          </aside>
          <div className="editor-preview-statement">
            <div className="editor-preview-title">두 수의 합</div>
            <p>두 정수 A와 B를 입력받아, A+B를 출력하세요.</p>
            <div className="editor-preview-samples">
              <div>
                <span>예제 입력</span>
                <code>3 5</code>
              </div>
              <div>
                <span>예제 출력</span>
                <code>8</code>
              </div>
            </div>
          </div>
          <aside className="editor-preview-results">
            <div className="editor-preview-check">
              <span>
                <Icon name="check" size={16} />
              </span>
              <div>
                <small>테스트 검증</small>
                <strong>4개 모두 통과</strong>
              </div>
            </div>
            <div className="editor-preview-package">
              <span>
                <Icon name="box" size={16} />
              </span>
              <div>
                <small>패키지 생성 완료</small>
                <strong>two-sums.zip</strong>
              </div>
            </div>
          </aside>
        </div>
      </PreviewWindow>
    </div>
  );
}
