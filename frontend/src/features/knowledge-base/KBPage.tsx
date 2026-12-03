import React, { useState, useEffect } from 'react';
import { apiFetch } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { KBArticle } from '../../types';
import {
  Search,
  BookOpen,
  ThumbsUp,
  ThumbsDown,
  Eye,
  Plus,
  Trash2,
  X,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { formatDate } from '../../lib/utils';

interface ArticleFormState {
  title: string;
  content: string;
  tags: string;
  status: string;
}

const emptyArticleForm: ArticleFormState = {
  title: '',
  content: '',
  tags: '',
  status: 'PUBLISHED',
};

export const KBPage: React.FC = () => {
  const { hasPermission } = useAuth();
  const canManageKB = hasPermission('kb.manage');

  const [articles, setArticles] = useState<KBArticle[]>([]);
  const [search, setSearch] = useState('');
  const [selectedArticle, setSelectedArticle] = useState<KBArticle | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [form, setForm] = useState<ArticleFormState>(emptyArticleForm);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const fetchArticles = async () => {
    try {
      const queryStr = search ? `?search=${encodeURIComponent(search)}` : '';
      const data = await apiFetch<KBArticle[]>(`/knowledge-base${queryStr}`);
      setArticles(data || []);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to load articles');
    }
  };

  useEffect(() => {
    void fetchArticles();
  }, [search]);

  const handleRate = async (articleId: number, isHelpful: boolean) => {
    setErrorMsg(null);
    try {
      const updated = await apiFetch<KBArticle>(`/knowledge-base/${articleId}/feedback`, {
        method: 'POST',
        body: JSON.stringify({ is_helpful: isHelpful }),
      });
      setSelectedArticle(updated);
      setSuccessMsg('Thanks for your feedback!');
      await fetchArticles();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to submit feedback');
    }
  };

  const handleCreateArticle = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await apiFetch<KBArticle>('/knowledge-base', {
        method: 'POST',
        body: JSON.stringify({
          title: form.title,
          content: form.content,
          tags: form.tags || null,
          status: form.status,
        }),
      });
      setShowCreateModal(false);
      setForm(emptyArticleForm);
      setSuccessMsg('Knowledge base article published.');
      await fetchArticles();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to create article');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteArticle = async (articleId: number) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await apiFetch(`/knowledge-base/${articleId}`, { method: 'DELETE' });
      setSelectedArticle(null);
      setSuccessMsg('Article deleted.');
      await fetchArticles();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to delete article');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text-primary tracking-tight">
            Self-Service Knowledge Base
          </h1>
          <p className="text-xs text-text-secondary mt-0.5">
            Find solutions, setup guides, and IT troubleshooting articles
          </p>
        </div>

        {canManageKB && (
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center space-x-2 px-4 py-2 rounded-xl bg-brand text-white text-xs font-semibold hover:bg-brand-600 shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>New Article</span>
          </button>
        )}
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="flex items-center space-x-2 px-4 py-3 rounded-xl border border-danger/30 bg-danger-light text-danger-dark text-xs font-medium"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          className="flex items-center space-x-2 px-4 py-3 rounded-xl border border-success/30 bg-success-light text-success-dark text-xs font-medium"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* KB Search Bar */}
      <div className="relative">
        <Search className="w-5 h-5 absolute left-4 top-3.5 text-text-tertiary" />
        <input
          type="text"
          aria-label="Search Knowledge Base"
          placeholder="Search Knowledge Base articles (e.g. VPN, Wi-Fi, Password reset)..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-12 pr-4 py-3 bg-surface border border-border rounded-2xl text-sm focus:outline-none focus:border-brand shadow-card"
        />
      </div>

      {selectedArticle ? (
        /* Selected Article Reader */
        <div className="bg-surface p-6 rounded-2xl border border-border shadow-card space-y-4">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setSelectedArticle(null)}
              className="text-xs font-semibold text-brand-600 hover:underline"
            >
              ← Back to Articles
            </button>
            {canManageKB && (
              <button
                type="button"
                onClick={() => handleDeleteArticle(selectedArticle.id)}
                className="inline-flex items-center space-x-1 px-3 py-1 rounded-lg bg-danger-light text-danger-dark text-xs font-semibold hover:bg-danger/20"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Article</span>
              </button>
            )}
          </div>

          <h2 className="text-xl font-bold text-text-primary">{selectedArticle.title}</h2>
          <div className="flex items-center space-x-4 text-xs text-text-tertiary border-b border-border pb-3">
            <span>By {selectedArticle.author_name}</span>
            <span>•</span>
            <span className="flex items-center">
              <Eye className="w-3.5 h-3.5 mr-1" /> {selectedArticle.view_count} views
            </span>
            <span>•</span>
            <span>{formatDate(selectedArticle.created_at)}</span>
          </div>

          <div className="prose prose-sm text-text-primary max-w-none whitespace-pre-line leading-relaxed">
            {selectedArticle.content}
          </div>

          <div className="pt-4 border-t border-border flex items-center justify-between">
            <span className="text-xs text-text-secondary">Was this article helpful?</span>
            <div className="flex space-x-2">
              <button
                type="button"
                onClick={() => handleRate(selectedArticle.id, true)}
                className="px-3 py-1.5 rounded-xl bg-success-light text-success-dark text-xs font-semibold hover:bg-success/20 flex items-center"
              >
                <ThumbsUp className="w-3.5 h-3.5 mr-1" /> Yes ({selectedArticle.helpful_count})
              </button>
              <button
                type="button"
                onClick={() => handleRate(selectedArticle.id, false)}
                className="px-3 py-1.5 rounded-xl bg-surface-subtle text-text-secondary text-xs font-semibold hover:bg-surface-hover flex items-center border border-border"
              >
                <ThumbsDown className="w-3.5 h-3.5 mr-1" /> No ({selectedArticle.unhelpful_count})
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* Articles List Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {articles.map((article) => (
            <div
              key={article.id}
              onClick={() => setSelectedArticle(article)}
              className="bg-surface p-5 rounded-2xl border border-border shadow-card hover:shadow-card-hover cursor-pointer space-y-3 transition-all"
            >
              <div className="flex items-center space-x-2 text-brand-600">
                <BookOpen className="w-4 h-4" />
                <span className="text-xs font-bold">{article.category_name || 'General'}</span>
              </div>
              <h3 className="text-sm font-bold text-text-primary line-clamp-2">{article.title}</h3>
              <p className="text-xs text-text-secondary line-clamp-3">
                {article.content.replace(/[#*]/g, '')}
              </p>
              <div className="flex items-center justify-between text-[11px] text-text-tertiary pt-2 border-t border-border/60">
                <span>{article.view_count} views</span>
                <span className="flex items-center text-success-dark font-medium">
                  <ThumbsUp className="w-3 h-3 mr-1" /> {article.helpful_count}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {showCreateModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="kb-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="bg-surface rounded-2xl border border-border shadow-dropdown w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 id="kb-modal-title" className="text-base font-bold text-text-primary">
                Create Knowledge Base Article
              </h2>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setShowCreateModal(false)}
                className="text-text-tertiary hover:text-text-primary"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateArticle} className="space-y-3 text-xs">
              <div>
                <label htmlFor="kb-title" className="block font-semibold text-text-secondary mb-1">
                  Title
                </label>
                <input
                  id="kb-title"
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-border bg-surface-subtle focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="kb-content" className="block font-semibold text-text-secondary mb-1">
                  Article Content
                </label>
                <textarea
                  id="kb-content"
                  rows={5}
                  required
                  value={form.content}
                  onChange={(e) => setForm({ ...form, content: e.target.value })}
                  className="w-full p-3 rounded-xl border border-border bg-surface-subtle focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="kb-tags" className="block font-semibold text-text-secondary mb-1">
                    Tags
                  </label>
                  <input
                    id="kb-tags"
                    type="text"
                    placeholder="vpn, network"
                    value={form.tags}
                    onChange={(e) => setForm({ ...form, tags: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-border bg-surface-subtle focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="kb-status" className="block font-semibold text-text-secondary mb-1">
                    Status
                  </label>
                  <select
                    id="kb-status"
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-border bg-surface-subtle focus:outline-none"
                  >
                    <option value="PUBLISHED">PUBLISHED</option>
                    <option value="DRAFT">DRAFT</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-border">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-xl border border-border text-text-secondary font-semibold hover:bg-surface-subtle"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl bg-brand text-white font-semibold hover:bg-brand-600 disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : 'Publish Article'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
