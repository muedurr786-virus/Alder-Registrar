import { Check, Clock, Minus, X } from 'lucide-react';
import type { AttendanceStatus, StudentStatus } from '../types/models';

export function AttendanceStatusLabel({ status }: { status: AttendanceStatus }) {
  switch (status) {
    case 'present':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#15803D] whitespace-nowrap">
          <Check className="w-3.5 h-3.5" aria-hidden="true" />
          Present
        </span>
      );
    case 'late':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B45309] whitespace-nowrap">
          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
          Late
        </span>
      );
    case 'absent':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B91C1C] whitespace-nowrap">
          <X className="w-3.5 h-3.5" aria-hidden="true" />
          Absent
        </span>
      );
    case 'excused':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#475569] whitespace-nowrap">
          <Minus className="w-3.5 h-3.5" aria-hidden="true" />
          Excused
        </span>
      );
  }
}

export function StudentStatusLabel({ status }: { status: StudentStatus }) {
  const colorMap: Record<StudentStatus, string> = {
    active: 'text-[#15803D]',
    inactive: 'text-[#B45309]',
    graduated: 'text-[#1E3A5F]',
  };
  const labelMap: Record<StudentStatus, string> = {
    active: 'Active',
    inactive: 'Inactive',
    graduated: 'Graduated',
  };
  return (
    <span className={`text-xs font-medium whitespace-nowrap ${colorMap[status]}`}>
      {labelMap[status]}
    </span>
  );
}
