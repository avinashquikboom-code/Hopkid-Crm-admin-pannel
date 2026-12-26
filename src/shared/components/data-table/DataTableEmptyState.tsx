import React from 'react';
import { RiInboxLine } from '@remixicon/react';

export const DataTableEmptyState: React.FC<{ message?: string; colSpan: number }> = ({
  message = 'No data found',
  colSpan,
}) => (
  <tr>
    <td colSpan={colSpan} className="px-4 py-12 text-center">
      <div className="flex flex-col items-center justify-center gap-2 text-[#6B7280]">
        <RiInboxLine className="h-7 w-7 text-[#3C9F89]/60" />
        <p className="text-xs font-semibold">{message}</p>
      </div>
    </td>
  </tr>
);
