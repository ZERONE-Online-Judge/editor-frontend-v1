import { NavLink } from 'react-router-dom';
import './EditorSupportTabs.css';

export default function EditorSupportTabs() {
  return (
    <nav className="editor-support-nav" aria-label="에디터 지원">
      <NavLink to="/help" end>
        제작 가이드
      </NavLink>
      <NavLink to="/judge-status" end>
        채점 안내
      </NavLink>
      <NavLink to="/help/contact" end>
        에디터 문의
      </NavLink>
    </nav>
  );
}
