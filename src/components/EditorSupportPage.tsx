import { useId, type ReactNode } from 'react';
import { Icon } from './ui';
import './EditorSupportPage.css';

export default function EditorSupportPage({
  title,
  description,
  contentId,
  action,
  illustration,
  className = '',
  children,
}: {
  title: string;
  description: string;
  contentId: string;
  action: string;
  illustration: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const titleId = useId();
  return (
    <div className={`editor-support-page ${className}`}>
      <section className="editor-support-hero" aria-labelledby={titleId}>
        <div className="editor-support-orbit is-one" aria-hidden="true" />
        <div className="editor-support-orbit is-two" aria-hidden="true" />
        <div className="editor-support-container editor-support-hero-grid">
          <div className="editor-support-hero-copy">
            <p className="editor-support-eyebrow">ZOJ EDITOR</p>
            <h1 id={titleId}>{title}</h1>
            <p className="editor-support-lead">{description}</p>
            <a className="editor-support-action" href={`#${contentId}`}>
              {action} <Icon name="arrow" size={18} />
            </a>
          </div>
          <div className="editor-support-illustration">{illustration}</div>
        </div>
      </section>
      <div
        id={contentId}
        className="editor-support-container editor-support-content"
      >
        {children}
      </div>
    </div>
  );
}

export function EditorSupportArtwork({
  icon,
  title,
  topics,
}: {
  icon: string;
  title: string;
  topics: string[];
}) {
  return (
    <div className="editor-support-art" aria-hidden="true">
      <div className="editor-support-art-top">
        <span /> <span /> <span />
      </div>
      <span className="editor-support-art-icon">
        <Icon name={icon} size={52} />
      </span>
      <strong>{title}</strong>
      <div className="editor-support-art-topics">
        {topics.map((topic) => (
          <span key={topic}>{topic}</span>
        ))}
      </div>
    </div>
  );
}
