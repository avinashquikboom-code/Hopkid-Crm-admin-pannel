import React from 'react';

export const DataTableLoading: React.FC<{ colSpan: number; rows?: number }> = ({ colSpan, rows = 5 }) => (
  <>
    {Array.from({ length: rows }).map((_, rIdx) => (
      <tr key={rIdx} className="border-b border-[#E5E7EB] bg-white">
        <td colSpan={colSpan} className="px-4 py-3">
          <div className="h-4 w-full animate-pulse rounded-md bg-[#EAF6F2]" />
        </td>
      </tr>
    ))}
  </>
);
