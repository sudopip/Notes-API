/** Shape of every paginated list response. */
export interface Paginated<T> {
  data: T[];
  meta: {
    total: number; // how many items match in total (all pages)
    page: number; // current page, starting at 1
    limit: number; // items per page
    totalPages: number;
  };
}
