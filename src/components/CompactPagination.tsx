import { Pagination } from './Pagination';
import '../styles/components/CompactPagination.css';

interface CompactPaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  label?: string;
  /** Оформление контейнера: задачи — рамка со всех сторон, финансы — только сверху. */
  variant?: 'tasks' | 'finance';
}

/** Компактная полоса переключения страниц (без рамки у кнопок). */
export function CompactPagination({
  page,
  totalPages,
  onPageChange,
  label,
  variant,
}: CompactPaginationProps) {
  const className = ['app-pagination--compact', variant && `app-pagination--compact--${variant}`]
    .filter(Boolean)
    .join(' ');

  return (
    <Pagination
      className={className}
      page={page}
      totalPages={totalPages}
      onPageChange={onPageChange}
      label={label}
    />
  );
}