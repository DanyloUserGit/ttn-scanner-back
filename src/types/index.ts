export type ScanStatus = "pending" | "success" | "error";
export interface Pagination {
    currentPage: number;
    pageCount: number;
    perPage: number;
}