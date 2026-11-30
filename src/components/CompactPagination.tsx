import { Pagination } from './Pagination';
import '../styles/components/CompactPagination.css';

interface CompactPaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  label?: string;
}

/** Компактная полоса переключения страниц (без рамки контейнера и кнопок). */
export function CompactPagination({
  page,
  totalPages,
  onPageChange,
  label,
}: CompactPaginationProps) {
  return (
    <Pagination
      className="app-pagination--compact"
      page={page}
      totalPages={totalPages}
      onPageChange={onPageChange}
      label={label}
    />
  );
}