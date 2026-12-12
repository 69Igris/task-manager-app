'use client';

/**
 * Renders the assistant's reply from a small markdown subset: paragraphs,
 * headings, "- " / "1." lists, tables, **bold**, *italic* and `code`, plus the
 * "Facts" / "Recommendations" labels. Builds React nodes only (no HTML
 * injection), since replies can echo user-written task text.
 */

// **bold**, `code`, *italic* (single asterisks, not touching whitespace inside).
const INLINE = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*\s](?:[^*]*[^*\s])?\*)/g;

function renderInline(text, keyPrefix) {
  return text.split(INLINE).filter((part) => part !== '').map((part, i) => {
    const key = `${keyPrefix}-${i}`;
    if (part.length > 4 && part.startsWith('**') && part.endsWith('**')) {
      return <strong key={key} className="font-medium text-[color:var(--color-text-strong)]">{renderInline(part.slice(2, -2), key)}</strong>;
    }
    if (part.length > 2 && part.startsWith('`') && part.endsWith('`')) {
      return <code key={key} className="rounded bg-[color:var(--color-bg-inset)] px-1 py-0.5 text-[12.5px]">{part.slice(1, -1)}</code>;
    }
    if (part.length > 2 && part.startsWith('*') && part.endsWith('*')) {
      return <em key={key}>{part.slice(1, -1)}</em>;
    }
    return <span key={key}>{part}</span>;
  });
}

const LABEL = /^(\*\*)?(facts|recommendations|suggested next actions|next steps?)(\*\*)?:?(\*\*)?$/i;
const TABLE_ROW = /^\s*\|.*\|\s*$/;
const TABLE_DIVIDER = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;
const splitRow = (line) => line.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());

function parseBlocks(content) {
  const blocks = [];
  let list = null;
  let table = null;

  content.split('\n').forEach((rawLine) => {
    const line = rawLine.trimEnd();

    if (TABLE_ROW.test(line)) {
      list = null;
      if (TABLE_DIVIDER.test(line)) return; // the |---|---| row under the header
      if (!table) {
        table = { type: 'table', header: splitRow(line), rows: [] };
        blocks.push(table);
      } else {
        table.rows.push(splitRow(line));
      }
      return;
    }
    table = null;

    const bullet = line.match(/^(\s*)[-*•]\s+(.*)$/) || line.match(/^(\s*)\d+[.)]\s+(.*)$/);
    if (bullet) {
      if (!list) {
        list = { type: 'list', ordered: /^\s*\d/.test(line), items: [] };
        blocks.push(list);
      }
      list.items.push({ text: bullet[2], nested: bullet[1].length >= 2 });
      return;
    }
    list = null;

    const trimmed = line.trim();
    if (!trimmed || /^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) return;
    const headingMatch = trimmed.match(/^(#{1,6})\s+(.*)$/);
    const text = headingMatch ? headingMatch[2] : trimmed;
    if (LABEL.test(text)) blocks.push({ type: 'label', text: text.replace(/[*:]/g, '') });
    else if (headingMatch) blocks.push({ type: 'heading', text: text.replace(/^\*\*(.*)\*\*$/, '$1') });
    else blocks.push({ type: 'p', text: line });
  });
  return blocks;
}

export default function MessageContent({ content }) {
  const blocks = parseBlocks(content);

  return (
    <div className="space-y-2 text-[14px] leading-relaxed text-[color:var(--color-text)] break-words">
      {blocks.map((b, i) => {
        if (b.type === 'label') {
          return (
            <p key={i} className="pt-1 text-[12px] font-medium text-[color:var(--color-text-muted)]">
              {b.text}
            </p>
          );
        }
        if (b.type === 'heading') {
          return (
            <p key={i} className="pt-1.5 text-[14.5px] font-semibold text-[color:var(--color-text-strong)]">
              {renderInline(b.text, String(i))}
            </p>
          );
        }
        if (b.type === 'list') {
          const Tag = b.ordered ? 'ol' : 'ul';
          return (
            <Tag key={i} className={`space-y-1 pl-5 ${b.ordered ? 'list-decimal' : 'list-disc'}`}>
              {b.items.map((item, j) => (
                <li key={j} className={item.nested ? 'ml-5 list-[circle]' : undefined}>{renderInline(item.text, `${i}-${j}`)}</li>
              ))}
            </Tag>
          );
        }
        if (b.type === 'table') {
          return (
            <div key={i} className="overflow-x-auto rounded-lg border" style={{ borderColor: 'var(--color-border)' }}>
              <table className="w-full text-left text-[13px] border-collapse">
                <thead className="bg-[color:var(--color-bg-inset)]">
                  <tr>
                    {b.header.map((cell, c) => (
                      <th key={c} className="px-3 py-2 font-medium text-[color:var(--color-text-strong)] whitespace-nowrap">
                        {renderInline(cell, `${i}-h${c}`)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {b.rows.map((row, r) => (
                    <tr key={r} className="border-t" style={{ borderColor: 'var(--color-divider)' }}>
                      {b.header.map((_, c) => (
                        <td key={c} className="px-3 py-2 align-top">{renderInline(row[c] ?? '', `${i}-${r}-${c}`)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        return <p key={i}>{renderInline(b.text, String(i))}</p>;
      })}
    </div>
  );
}
