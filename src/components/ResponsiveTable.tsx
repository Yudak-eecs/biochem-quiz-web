import React, { useId } from 'react';
import { renderRichText } from '../utils/richText';

interface ResponsiveTableProps {
  title: string;
  headers: string[];
  rows: string[][];
}

export const ResponsiveTable: React.FC<ResponsiveTableProps> = ({
  title,
  headers,
  rows,
}) => {
  const captionId = useId();

  return (
    <div
      tabIndex={0}
      role="region"
      aria-labelledby={captionId}
      className="table-wrapper"
    >
      <table className="responsive-table">
        <caption id={captionId} className="sr-only">
          {title}
        </caption>
        <thead>
          <tr>
            {headers.map((header, i) => (
              <th key={i} scope="col">
                {renderRichText(header)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rIdx) => (
            <tr key={rIdx}>
              {row.map((cell, cIdx) =>
                cIdx === 0 ? (
                  <th key={cIdx} scope="row">
                    {renderRichText(cell)}
                  </th>
                ) : (
                  <td key={cIdx} data-label={headers[cIdx] ?? ''}>
                    {renderRichText(cell)}
                  </td>
                )
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
