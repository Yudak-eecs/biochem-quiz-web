import React from 'react';

/**
 * Safely renders inline **bold** segments and strips stray leading status emojis
 * without using dangerouslySetInnerHTML.
 */
export function renderRichText(text: string): React.ReactNode {
  if (!text) return null;
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*\n]+\*|\$C_t\$|\$T_m\$|\$A_\{260\}\$)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[var(--text-primary)]">
          {renderRichText(part.slice(2, -2))}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={idx} className="italic">
          {part.slice(1, -1)}
        </em>
      );
    }
    if (part === '$C_t$') return <span key={idx}>C<sub>t</sub></span>;
    if (part === '$T_m$') return <span key={idx}>T<sub>m</sub></span>;
    if (part === '$A_{260}$') return <span key={idx}>A<sub>260</sub></span>;
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export function cleanLeadingEmoji(text: string): string {
  return text.replace(/^[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\s]+/u, '').trim();
}
