export interface DeletePaginationInput {
  contentsLength: number;
  page: number;
  totalItems: number;
  limit?: number;
}

export interface DeletePaginationResult {
  nextPage: number;
  nextTotalItems: number;
  nextTotalPages: number;
  shouldRefetch: boolean;
}

/**
 * Computes the next pagination state after deleting a single item from the current page.
 * Prevents empty-page traps when deleting the sole remaining item on page > 1.
 */
export function computePaginationAfterDelete({
  contentsLength,
  page,
  totalItems,
  limit = 10,
}: DeletePaginationInput): DeletePaginationResult {
  const safeLimit = Math.max(1, limit);
  const nextTotalItems = Math.max(0, totalItems - 1);
  const nextTotalPages = Math.max(1, Math.ceil(nextTotalItems / safeLimit));

  if (contentsLength <= 1 && page > 1) {
    return {
      nextPage: page - 1,
      nextTotalItems,
      nextTotalPages,
      shouldRefetch: true,
    };
  }

  return {
    nextPage: Math.min(page, nextTotalPages),
    nextTotalItems,
    nextTotalPages,
    shouldRefetch: page < Math.max(1, Math.ceil(totalItems / safeLimit)),
  };
}
