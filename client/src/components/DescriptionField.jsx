import { useLayoutEffect, useRef, useState } from 'react';
import { pasteAsLink } from '../links.js';
import FieldLinks from './FieldLinks.jsx';
import { useLinkMenu } from './LinkMenu.jsx';

const MARKDOWN_HINT = 'Markdown: **жирный**, *курсив*, ~~зачёркнутый~~, `код`, [текст](адрес), '
  + 'строки «- пункт» и «1. пункт», «> цитата», «# заголовок»';

/** Description grows with content; `onCollapse` is called when it loses focus while empty. */
export default function DescriptionField({ value, onChange, onCollapse, rows = 1, inTabs = false }) {
  const input = useRef(null);
  // Caret to set once the pasted text is rendered.
  const [caret, setCaret] = useState(null);
  const linkMenu = useLinkMenu();

  useLayoutEffect(() => {
    const el = input.current;
    if (!el) return;
    const fit = () => {
      el.style.height = 'auto';
      el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`;
    };
    fit();
    let width = el.clientWidth;
    const observer = new ResizeObserver(() => {
      if (el.clientWidth === width) return;
      width = el.clientWidth;
      fit();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [value]);

  useLayoutEffect(() => {
    if (caret == null || !input.current) return;
    input.current.setSelectionRange(caret, caret);
    setCaret(null);
  }, [caret]);

  return (
    <div className="description-field">
      <label className="field">
        <span className="field-label" title={MARKDOWN_HINT}>Описание</span>
        <textarea
          ref={input}
          className="description-input"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onPaste={(e) => {
            const next = pasteAsLink(e.currentTarget, e.clipboardData.getData('text/plain'));
            if (!next) return;
            e.preventDefault();
            onChange(next.value);
            setCaret(next.caret);
          }}
          onContextMenu={linkMenu.onContextMenu}
          onBlur={() => !inTabs && !value && onCollapse?.()}
          rows={rows}
          maxLength={10000}
          autoFocus={!inTabs && !value}
        />
      </label>
      {linkMenu.menu}
      <FieldLinks text={value} />
    </div>
  );
}