import { describe, it, expect } from 'vitest';
import { computePaginationAfterDelete } from '../../../src/utils/contentPagination.js';

describe('Content Pagination After Delete Helper', () => {
  it('should step back to previous page and refetch when deleting the only item on page > 1', () => {
    const result = computePaginationAfterDelete({
      contentsLength: 1,
      page: 2,
      totalItems: 11,
      limit: 10,
    });

    expect(result).toEqual({
      nextPage: 1,
      nextTotalItems: 10,
      nextTotalPages: 1,
      shouldRefetch: true,
    });
  });

  it('should stay on current page without refetch when multiple items remain on the last page', () => {
    const result = computePaginationAfterDelete({
      contentsLength: 4,
      page: 1,
      totalItems: 4,
      limit: 10,
    });

    expect(result).toEqual({
      nextPage: 1,
      nextTotalItems: 3,
      nextTotalPages: 1,
      shouldRefetch: false,
    });
  });

  it('should stay on current page and refetch when subsequent pages still have items', () => {
    const result = computePaginationAfterDelete({
      contentsLength: 10,
      page: 1,
      totalItems: 15,
      limit: 10,
    });

    expect(result).toEqual({
      nextPage: 1,
      nextTotalItems: 14,
      nextTotalPages: 2,
      shouldRefetch: true,
    });
  });
});
