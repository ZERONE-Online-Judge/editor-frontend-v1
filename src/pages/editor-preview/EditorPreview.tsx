import type { PropsWithChildren } from 'react';
import { CheckCircle2, FileArchive } from 'lucide-react';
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

export default function EditorPreview({ step }: { step: number }) {
  return (
    <div
      className="editor-home-preview"
      id="workflow-example"
      aria-live="polite"
      aria-atomic="true"
    >
      <PreviewWindow>
        <div className="editor-example">
          <div className="editor-example-heading">
            두 수의 합 <span>예시</span>
          </div>
          {step === 0 ? (
            <>
              <p>두 정수 A와 B를 입력받아 A+B를 출력하세요.</p>
              <div className="editor-sample">
                <div>
                  예제 입력<code>3 5</code>
                </div>
                <div>
                  예제 출력<code>8</code>
                </div>
              </div>
            </>
          ) : step === 1 ? (
            <>
              <p>정답 풀이 · 테스트 3개 통과</p>
              {['3 5', '0 0', '-4 2'].map((input, index) => (
                <div className="editor-test-line" key={input}>
                  <span>테스트 {index + 1}</span>
                  <code>{input}</code>
                  <code>{[8, 0, -2][index]}</code>
                  <CheckCircle2 size={17} aria-label="통과" />
                </div>
              ))}
            </>
          ) : (
            <>
              <p>검증한 지문과 풀이, 테스트를 하나의 파일로 모았어요.</p>
              <div className="editor-archive">
                <FileArchive size={33} />
                <code>sum.zip</code>
                <span>생성 완료</span>
              </div>
            </>
          )}
        </div>
      </PreviewWindow>
    </div>
  );
}
