import { Icon } from "./Icon";

interface PaginationProps {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onLimitChange: (limit: number) => void;
}

export function Pagination({
  page,
  limit,
  totalItems,
  totalPages,
  onPageChange,
  onLimitChange,
}: PaginationProps) {
  return (
    <div className="pagination">
      <div className="pagination-info">
        Hiển thị{" "}
        <select
          className="limit-select"
          value={limit}
          onChange={(event) => onLimitChange(Number(event.target.value))}
          aria-label="Số dòng mỗi trang"
        >
          <option value={5}>5</option>
          <option value={10}>10</option>
          <option value={20}>20</option>
        </select>{" "}
        dòng/trang · Tổng <strong>{totalItems}</strong> mục
      </div>

      <div className="pagination-controls">
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
        >
          <Icon name="chevronLeft" size={16} /> Trước
        </button>
        <span className="page-indicator">
          Trang <strong>{page}</strong> / {totalPages}
        </span>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
        >
          Sau <Icon name="chevronRight" size={16} />
        </button>
      </div>
    </div>
  );
}
