import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { ContentItem } from '../types';
import { getApiErrorMessage } from '../utils/apiError';
import { computePaginationAfterDelete } from '../utils/contentPagination';
import { useNotification } from '../context/NotificationContext';
import {
  FileText,
  PlusCircle,
  Search,
  Trash2,
  Edit,
  AlertCircle,
  Tag,
} from 'lucide-react';

export const ContentListPage: React.FC = () => {
  const { notifySuccess, notifyError } = useNotification();
  const [contents, setContents] = useState<ContentItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Search and Filter states
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fetchContents = async (targetPage: number = page, searchTerm: string = appliedSearch) => {
    setLoading(true);
    setError(null);
    try {
      const params: Record<string, string | number> = {
        page: targetPage,
        limit: 10,
      };
      if (searchTerm) params.search = searchTerm;
      if (category) params.category = category;
      if (status) params.status = status;

      const res = await api.get('/content', { params });
      if (res.data.success) {
        setContents(res.data.contents);
        if (res.data.pagination) {
          setTotalPages(Math.max(1, res.data.pagination.totalPages || 1));
          setTotalItems(res.data.pagination.total || 0);
        }
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load content library. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchContents(page, appliedSearch);
  }, [category, status, appliedSearch, page]);

  const handleCategoryChange = (value: string) => {
    setCategory(value);
    setPage(1);
  };

  const handleStatusChange = (value: string) => {
    setStatus(value);
    setPage(1);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchInput.trim();
    if (trimmed === appliedSearch && page === 1) {
      fetchContents(1, trimmed);
    } else {
      setAppliedSearch(trimmed);
      setPage(1);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this content item?')) return;

    setDeletingId(id);
    try {
      const res = await api.delete(`/content/${id}`);
      if (res.data.success) {
        const next = computePaginationAfterDelete({
          contentsLength: contents.length,
          page,
          totalItems,
          limit: 10,
        });
        setTotalItems(next.nextTotalItems);
        setTotalPages(next.nextTotalPages);

        if (next.nextPage !== page) {
          setPage(next.nextPage);
        } else if (next.shouldRefetch) {
          await fetchContents(page, appliedSearch);
        } else {
          setContents((prev) => prev.filter((item) => item._id !== id));
        }
        notifySuccess('Content deleted successfully.');
      }
    } catch (err) {
      notifyError(getApiErrorMessage(err, 'We could not delete your content. Please try again.'));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <FileText className="w-6 h-6 text-indigo-400" />
            Content Library
          </h1>
          <p className="text-xs text-slate-400 mt-1">Manage, search, and edit your creator posts and drafts</p>
        </div>

        <Link
          to="/content/new"
          className="px-4 py-2.5 rounded-xl font-semibold text-white bg-indigo-600 hover:bg-indigo-500 shadow-md shadow-indigo-600/25 flex items-center gap-2 transition-all text-sm"
        >
          <PlusCircle className="w-4 h-4" />
          Create New Post
        </Link>
      </div>

      {/* Search & Filter Bar */}
      <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col md:flex-row items-center gap-3">
        <form onSubmit={handleSearchSubmit} className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search content by title, body, or tags..."
            className="w-full pl-10 pr-4 py-2 bg-slate-950 border border-slate-800 rounded-xl text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors"
          />
        </form>

        <div className="flex items-center gap-3 w-full md:w-auto">
          <select
            value={category}
            onChange={(e) => handleCategoryChange(e.target.value)}
            className="px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
          >
            <option value="">All Categories</option>
            <option value="Social Media">Social Media</option>
            <option value="Blog Post">Blog Post</option>
            <option value="Video Script">Video Script</option>
            <option value="Newsletter">Newsletter</option>
            <option value="Ad Copy">Ad Copy</option>
            <option value="Other">Other</option>
          </select>

          <select
            value={status}
            onChange={(e) => handleStatusChange(e.target.value)}
            className="px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
          >
            <option value="">All Statuses</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
          </select>
        </div>
      </div>

      {/* Content List */}
      {loading ? (
        <div className="p-12 text-center text-slate-400 text-sm">Loading content library...</div>
      ) : error ? (
        <div className="p-8 rounded-2xl bg-red-500/10 border border-red-500/30 text-center space-y-3">
          <div className="flex items-center justify-center gap-2 text-red-400 text-sm font-semibold">
            <AlertCircle className="w-5 h-5" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => fetchContents(page)}
            className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 text-xs font-semibold transition-colors"
          >
            Retry
          </button>
        </div>
      ) : contents.length > 0 ? (
        <div className="grid gap-4">
          {contents.map((item) => (
            <div
              key={item._id}
              className="p-5 rounded-2xl bg-slate-900 border border-slate-800 hover:border-slate-700 transition-all space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider ${
                      item.status === 'published'
                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                        : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                    }`}
                  >
                    {item.status}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-md bg-slate-800 text-slate-300 text-xs font-medium">
                    {item.category}
                  </span>
                  <span className="text-xs text-slate-400">• {item.platform}</span>
                </div>

                <div className="flex items-center gap-2">
                  <Link
                    to={`/content/edit/${item._id}`}
                    className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors flex items-center gap-1 text-xs font-semibold"
                  >
                    <Edit className="w-3.5 h-3.5" /> Edit
                  </Link>
                  <button
                    onClick={() => handleDelete(item._id)}
                    disabled={deletingId === item._id}
                    className="p-2 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 transition-colors flex items-center gap-1 text-xs font-semibold"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div>
                <h3 className="text-lg font-bold text-white">{item.title}</h3>
                <p className="text-xs text-slate-300 mt-1 line-clamp-2 leading-relaxed">{item.body}</p>
              </div>

              {item.tags && item.tags.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <Tag className="w-3 h-3 text-indigo-400" />
                  {item.tags.map((tag, idx) => (
                    <span key={idx} className="text-[10px] px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-300 border border-indigo-500/20">
                      #{tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}

          {/* Pagination Controls */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
            <p className="text-xs text-slate-400">
              Page <span className="font-semibold text-slate-200">{page}</span> of{' '}
              <span className="font-semibold text-slate-200">{totalPages}</span> ({totalItems} total)
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1 || loading}
                className="px-3.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs font-semibold text-slate-200 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                Previous
              </button>
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages || loading}
                className="px-3.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs font-semibold text-slate-200 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="p-12 text-center rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
          <p className="text-sm text-slate-400">No content posts match your search filters.</p>
          <Link
            to="/content/new"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-400 hover:text-indigo-300"
          >
            <PlusCircle className="w-4 h-4" /> Create a new post now
          </Link>
        </div>
      )}
    </div>
  );
};
