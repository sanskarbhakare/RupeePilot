import React from 'react';

/**
 * Safe, zero-XSS Markdown renderer using pure React elements (no raw HTML injection).
 * Supports **bold**, *italic*, bullet lists (- / *), and paragraphs.
 */
function renderInline(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={key++} className="font-semibold text-white">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      parts.push(
        <em key={key++} className="italic text-[#D0D7DE]">
          {token.slice(1, -1)}
        </em>
      );
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

export function SafeMarkdown({ content }: { content: string }) {
  const lines = content.split('\n');
  const blocks: React.ReactNode[] = [];
  let bulletBuffer: string[] = [];
  let blockKey = 0;

  const flushBullets = () => {
    if (bulletBuffer.length === 0) return;
    blocks.push(
      <ul key={`ul-${blockKey++}`} className="space-y-2 my-2.5 pl-4 list-disc marker:text-[#00D084]">
        {bulletBuffer.map((item, idx) => (
          <li key={idx} className="text-[13.5px] leading-relaxed text-[#D8DEE6]">
            {renderInline(item)}
          </li>
        ))}
      </ul>
    );
    bulletBuffer = [];
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      flushBullets();
      continue;
    }

    if (/^[-•*]\s+/.test(trimmed)) {
      bulletBuffer.push(trimmed.replace(/^[-•*]\s+/, ''));
      continue;
    }

    flushBullets();

    // Standalone educational disclaimer line
    if (/^educational only/i.test(trimmed)) {
      blocks.push(
        <p
          key={`disc-${blockKey++}`}
          className="mt-3 pt-2.5 border-t border-white/[0.08] text-[11.5px] text-[#8B95A5]"
        >
          {trimmed}
        </p>
      );
      continue;
    }

    blocks.push(
      <p key={`p-${blockKey++}`} className="text-[13.5px] leading-relaxed text-[#E6ECF2] my-1.5">
        {renderInline(trimmed)}
      </p>
    );
  }

  flushBullets();

  return <div className="space-y-1">{blocks}</div>;
}
