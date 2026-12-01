"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Archive,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Edit3,
  FolderUp,
  History,
  Loader2,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import type {
  AdminAuditLog,
  AdminContentItem,
  AdminLesson,
  ContentItemType,
  ContentStatus,
  RightsStatus,
} from "@/lib/api-types";
import { ApiError } from "@/lib/api";
import { Badge, Button, Card, Modal, buttonClass, useToast } from "@/components/ui";
import { ContentForm } from "@/components/admin/content-form";
import { ImportWizard } from "@/components/admin/import-wizard";
import { formatRelativeTime } from "@/lib/utils";

type AdminTab = "lessons" | "content" | "import" | "audit";

const statusTone: Record<ContentStatus, "neutral" | "warning" | "success" | "danger"> = {
  draft: "neutral",
  review: "warning",
  published: "success",
  archived: "danger",
};

const contentTypeLabels: Record<ContentItemType, string> = {
  vocabulary: "Từ vựng",
  grammar: "Ngữ pháp",
  exercise: "Bài tập",
  reading: "Reading",
  listening: "Listening",
  writing: "Writing",
  speaking: "Speaking",
};

export default function AdminPage() {
  const router = useRouter();
  const { status, user, isAdmin, logout, authFetch } = useAuth();
  const { notify } = useToast();

  const [tab, setTab] = useState<AdminTab>("lessons");
  const [lessons, setLessons] = useState<AdminLesson[]>([]);
  const [items, setItems] = useState<AdminContentItem[]>([]);
  const [itemsTotal, setItemsTotal] = useState(0);
  const [logs, setLogs] = useState<AdminAuditLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [filterLesson, setFilterLesson] = useState("");
  const [filterType, setFilterType] = useState<"" | ContentItemType>("");
  const [filterStatus, setFilterStatus] = useState<"" | ContentStatus>("");
  const [filterQuery, setFilterQuery] = useState("");

  // Lesson modal
  const [lessonModalOpen, setLessonModalOpen] = useState(false);
  const [lessonForm, setLessonForm] = useState({
    publicId: "lektion-5",
    number: 5,
    level: "A1",
    title: "",
    subtitle: "",
    bookReference: "",
  });

  // Content create/edit modal
  const [contentModalOpen, setContentModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<AdminContentItem | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (status === "anonymous") {
      router.replace("/login?next=/admin");
    }
  }, [status, router]);

  const loadLessons = useCallback(async () => {
    const res = await authFetch<{ lessons: AdminLesson[] }>("/v1/admin/lessons");
    setLessons(res.lessons);
  }, [authFetch]);

  const loadContent = useCallback(async () => {
    const params = new URLSearchParams();
    if (filterLesson) params.set("lessonId", filterLesson);
    if (filterType) params.set("type", filterType);
    if (filterStatus) params.set("status", filterStatus);
    if (filterQuery.trim()) params.set("q", filterQuery.trim());
    params.set("limit", "100");
    const res = await authFetch<{ items: AdminContentItem[]; total: number }>(
      `/v1/admin/content?${params.toString()}`,
    );
    setItems(res.items);
    setItemsTotal(res.total);
  }, [authFetch, filterLesson, filterType, filterStatus, filterQuery]);

  const loadAudit = useCallback(async () => {
    const res = await authFetch<{ logs: AdminAuditLog[] }>("/v1/admin/audit?limit=50");
    setLogs(res.logs);
  }, [authFetch]);

  const refreshCurrent = useCallback(async () => {
    if (status !== "authenticated" || !isAdmin) return;
    setLoading(true);
    setError(null);
    try {
      if (tab === "lessons" || tab === "import") {
        await loadLessons();
      } else if (tab === "content") {
        await Promise.all([loadLessons(), loadContent()]);
      } else {
        await loadAudit();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không tải được dữ liệu quản trị.");
    } finally {
      setLoading(false);
    }
  }, [status, isAdmin, tab, loadLessons, loadContent, loadAudit]);

  useEffect(() => {
    void refreshCurrent();
  }, [refreshCurrent]);

  const signOut = async () => {
    await logout();
    router.replace("/");
  };

  const handleCreateLesson = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      await authFetch("/v1/admin/lessons", {
        method: "POST",
        body: JSON.stringify({
          publicId: lessonForm.publicId.trim() || `lektion-${lessonForm.number}`,
          number: Number(lessonForm.number),
          level: lessonForm.level.trim() || "A1",
          title: lessonForm.title.trim(),
          subtitle: lessonForm.subtitle.trim(),
          bookReference: lessonForm.bookReference.trim() || null,
          available: false,
          sortOrder: Number(lessonForm.number),
        }),
      });
      notify("Đã tạo bài học mới (draft).");
      setLessonModalOpen(false);
      await loadLessons();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "Không tạo được bài học.");
    } finally {
      setSaving(false);
    }
  };

  const handlePublishLesson = async (publicId: string) => {
    try {
      await authFetch(`/v1/admin/lessons/${encodeURIComponent(publicId)}/publish`, {
        method: "POST",
      });
      notify(`Đã publish ${publicId}.`);
      await loadLessons();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "Không publish được bài học.");
    }
  };

  const openCreateContent = () => {
    setEditingItem(null);
    setContentModalOpen(true);
  };

  const openEditContent = (item: AdminContentItem) => {
    setEditingItem(item);
    setContentModalOpen(true);
  };

  const handleSaveContent = async (payload: {
    publicId: string;
    lessonPublicId: string;
    type: ContentItemType;
    rightsStatus: RightsStatus;
    sortOrder: number;
    contentVersion: string;
    data: Record<string, unknown>;
  }) => {
    setSaving(true);
    try {
      if (editingItem) {
        await authFetch(`/v1/admin/content/${encodeURIComponent(editingItem.id)}`, {
          method: "PATCH",
          body: JSON.stringify({
            rightsStatus: payload.rightsStatus,
            sortOrder: payload.sortOrder,
            contentVersion: payload.contentVersion,
            data: payload.data,
          }),
        });
        notify(`Đã cập nhật ${editingItem.publicId}.`);
      } else {
        await authFetch("/v1/admin/content", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        notify(`Đã tạo bản nháp ${payload.publicId}.`);
      }
      setContentModalOpen(false);
      await loadContent();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "Lưu nội dung thất bại.");
    } finally {
      setSaving(false);
    }
  };

  const handlePublishContent = async (item: AdminContentItem) => {
    try {
      await authFetch(`/v1/admin/content/${encodeURIComponent(item.id)}/publish`, {
        method: "POST",
      });
      notify(`Đã publish ${item.publicId}.`);
      await loadContent();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "Không publish được nội dung.");
    }
  };

  const handleArchiveContent = async (item: AdminContentItem) => {
    try {
      await authFetch(`/v1/admin/content/${encodeURIComponent(item.id)}/archive`, {
        method: "POST",
      });
      notify(`Đã archive ${item.publicId}.`);
      await loadContent();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "Không archive được nội dung.");
    }
  };

  if (status === "loading") {
    return (
      <div className="flex items-center justify-center gap-2 py-20 text-sm text-muted">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        Đang kiểm tra quyền truy cập…
      </div>
    );
  }

  if (status === "anonymous") {
    return <div className="py-20 text-center text-sm text-muted">Đang chuyển đến trang đăng nhập…</div>;
  }

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-lg py-16">
        <Card className="p-6 text-center">
          <Badge tone="danger">403</Badge>
          <h1 className="mt-3 text-xl font-extrabold text-navy">Không có quyền admin</h1>
          <p className="mt-2 text-sm leading-6 text-muted">
            Tài khoản {user?.email ?? ""} chưa được cấp role admin.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Link href="/" className={buttonClass({ variant: "secondary" })}>
              Về trang học
            </Link>
            <button type="button" onClick={signOut} className={buttonClass()}>
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Đăng xuất
            </button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Badge tone="primary">
            <ShieldCheck className="h-3 w-3" aria-hidden="true" />
            Admin
          </Badge>
          <h1 className="mt-2 text-[28px] font-extrabold tracking-[-0.03em] text-ink">
            Quản trị học liệu
          </h1>
          <p className="mt-1 text-sm text-muted">
            Đăng nhập với {user?.email} · Quản lý bài học, nhập liệu trực quan và xuất bản.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={() => void refreshCurrent()}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Làm mới
          </Button>
          <Link href="/" className={buttonClass({ variant: "secondary", size: "sm" })}>
            Về trang học
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-line pb-3">
        <Button
          size="sm"
          variant={tab === "lessons" ? "primary" : "secondary"}
          onClick={() => setTab("lessons")}
        >
          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
          Bài học ({lessons.length})
        </Button>
        <Button
          size="sm"
          variant={tab === "content" ? "primary" : "secondary"}
          onClick={() => setTab("content")}
        >
          <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
          Nội dung ({itemsTotal})
        </Button>
        <Button
          size="sm"
          variant={tab === "import" ? "primary" : "secondary"}
          onClick={() => setTab("import")}
        >
          <FolderUp className="h-3.5 w-3.5" aria-hidden="true" />
          Import file (CSV/JSON)
        </Button>
        <Button
          size="sm"
          variant={tab === "audit" ? "primary" : "secondary"}
          onClick={() => setTab("audit")}
        >
          <History className="h-3.5 w-3.5" aria-hidden="true" />
          Audit log
        </Button>
      </div>

      {error ? (
        <Card className="border-[#f3c1ba] bg-danger-soft p-4 text-sm text-danger">
          <p className="font-semibold">Không tải được dữ liệu</p>
          <p className="mt-1 text-xs">{error}</p>
        </Card>
      ) : null}

      {loading ? (
        <div className="flex items-center gap-2 py-12 text-sm text-muted">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          Đang tải dữ liệu…
        </div>
      ) : null}

      {/* Tab Lessons */}
      {!loading && tab === "lessons" ? (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Button size="sm" onClick={() => setLessonModalOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Tạo bài học
            </Button>
          </div>
          <div className="grid gap-3">
            {lessons.map((l) => (
              <Card key={l.id} className="flex flex-wrap items-center justify-between gap-4 p-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="primary">{l.level}</Badge>
                    <span className="text-xs font-mono text-muted">{l.publicId}</span>
                    <Badge tone={statusTone[l.status]}>{l.status}</Badge>
                    {l.available ? (
                      <Badge tone="success">Đang mở</Badge>
                    ) : (
                      <Badge tone="neutral">Sắp có</Badge>
                    )}
                  </div>
                  <h2 className="mt-1.5 text-[15px] font-bold text-navy">
                    Lektion {l.number}: {l.title}
                  </h2>
                  <p className="mt-0.5 text-xs text-muted">{l.subtitle}</p>
                  <p className="mt-1 text-[11px] text-muted">
                    {l.itemCount ?? 0} mục nội dung
                    {l.bookReference ? ` · ${l.bookReference}` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setFilterLesson(l.publicId);
                      setTab("content");
                    }}
                  >
                    Xem nội dung
                  </Button>
                  {l.status !== "published" || !l.available ? (
                    <Button size="sm" onClick={() => void handlePublishLesson(l.publicId)}>
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Publish
                    </Button>
                  ) : null}
                </div>
              </Card>
            ))}
          </div>
        </div>
      ) : null}

      {/* Tab Content */}
      {!loading && tab === "content" ? (
        <div className="space-y-4">
          <Card className="p-4">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={filterLesson}
                onChange={(e) => setFilterLesson(e.target.value)}
                className="h-9 rounded-lg border border-line bg-white px-3 text-xs text-navy"
                aria-label="Lọc theo bài học"
              >
                <option value="">Tất cả bài học</option>
                {lessons.map((l) => (
                  <option key={l.publicId} value={l.publicId}>
                    Lektion {l.number}: {l.title}
                  </option>
                ))}
              </select>
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value as "" | ContentItemType)}
                className="h-9 rounded-lg border border-line bg-white px-3 text-xs text-navy"
                aria-label="Lọc theo loại"
              >
                <option value="">Tất cả loại</option>
                {Object.entries(contentTypeLabels).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value as "" | ContentStatus)}
                className="h-9 rounded-lg border border-line bg-white px-3 text-xs text-navy"
                aria-label="Lọc theo trạng thái"
              >
                <option value="">Tất cả trạng thái</option>
                <option value="draft">Bản nháp (draft)</option>
                <option value="review">Chờ duyệt (review)</option>
                <option value="published">Đã xuất bản (published)</option>
                <option value="archived">Đã lưu trữ (archived)</option>
              </select>
              <div className="relative flex-1 min-w-[180px]">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
                <input
                  value={filterQuery}
                  onChange={(e) => setFilterQuery(e.target.value)}
                  placeholder="Tìm theo mã..."
                  className="h-9 w-full rounded-lg border border-line bg-white pl-8 pr-3 text-xs text-navy"
                />
              </div>
              <Button size="sm" onClick={openCreateContent}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Thêm nội dung
              </Button>
            </div>
          </Card>

          <div className="space-y-2">
            {items.map((item) => {
              const title =
                (item.data.title as string | undefined) ??
                (item.data.lemma as string | undefined) ??
                (item.data.text as string | undefined) ??
                item.publicId;

              return (
                <Card
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 p-3.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone="primary">{contentTypeLabels[item.type]}</Badge>
                      <Badge tone={statusTone[item.status]}>{item.status}</Badge>
                      <Badge tone={item.publishable ? "success" : "warning"}>
                        {item.rightsStatus}
                      </Badge>
                      <span className="font-mono text-[11px] text-muted">{item.publicId}</span>
                      {item.lessonPublicId ? (
                        <span className="text-[11px] text-muted">· {item.lessonPublicId}</span>
                      ) : null}
                    </div>
                    <p className="mt-1 truncate text-[13px] font-bold text-navy">{title}</p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Button size="sm" variant="secondary" onClick={() => openEditContent(item)}>
                      <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                      Sửa
                    </Button>
                    {item.status !== "published" ? (
                      <Button
                        size="sm"
                        disabled={!item.publishable}
                        onClick={() => void handlePublishContent(item)}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Publish
                      </Button>
                    ) : null}
                    {item.status !== "archived" ? (
                      <Button
                        size="sm"
                        variant="soft"
                        onClick={() => void handleArchiveContent(item)}
                      >
                        <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                        Archive
                      </Button>
                    ) : null}
                  </div>
                </Card>
              );
            })}
            {items.length === 0 ? (
              <Card className="p-8 text-center text-sm text-muted">
                Không có mục nội dung nào khớp bộ lọc.
              </Card>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Tab Import */}
      {!loading && tab === "import" ? (
        <ImportWizard
          lessons={lessons}
          onCommitted={() => {
            setFilterStatus("draft");
            setTab("content");
          }}
        />
      ) : null}

      {/* Tab Audit */}
      {!loading && tab === "audit" ? (
        <Card className="divide-y divide-line">
          {logs.map((log) => (
            <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 p-3.5 text-xs">
              <div>
                <span className="font-mono font-semibold text-navy">{log.action}</span>{" "}
                <span className="text-muted">
                  ({log.entityType}: {log.entityId})
                </span>
                <p className="mt-0.5 text-[11px] text-muted">
                  Bởi {log.actorEmail ?? "system"}
                </p>
              </div>
              <span className="text-[11px] text-muted">{formatRelativeTime(log.createdAt)}</span>
            </div>
          ))}
          {logs.length === 0 ? (
            <p className="p-6 text-center text-sm text-muted">Chưa có lịch sử thao tác.</p>
          ) : null}
        </Card>
      ) : null}

      {/* Modal tạo lesson */}
      <Modal
        open={lessonModalOpen}
        onClose={() => setLessonModalOpen(false)}
        title="Tạo bài học mới"
        description="Bài học mới mặc định ở trạng thái bản nháp (draft)."
      >
        <form onSubmit={handleCreateLesson} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="font-semibold text-navy">Số bài (Lektion)</span>
              <input
                required
                type="number"
                min={1}
                value={lessonForm.number}
                onChange={(e) => {
                  const num = Number(e.target.value);
                  setLessonForm((f) => ({
                    ...f,
                    number: num,
                    publicId: `lektion-${num}`,
                  }));
                }}
                className="mt-1 h-9 w-full rounded-lg border border-line px-3"
              />
            </label>
            <label className="block">
              <span className="font-semibold text-navy">Mã bài học (tự gợi ý)</span>
              <input
                required
                value={lessonForm.publicId}
                onChange={(e) => setLessonForm((f) => ({ ...f, publicId: e.target.value }))}
                placeholder="lektion-5"
                className="mt-1 h-9 w-full rounded-lg border border-line px-3 font-mono"
              />
            </label>
          </div>
          <label className="block">
            <span className="font-semibold text-navy">Tiêu đề bài học *</span>
            <input
              required
              value={lessonForm.title}
              onChange={(e) => setLessonForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="Ví dụ: Mein Tag"
              className="mt-1 h-9 w-full rounded-lg border border-line px-3"
            />
          </label>
          <label className="block">
            <span className="font-semibold text-navy">Mô tả ngắn</span>
            <input
              value={lessonForm.subtitle}
              onChange={(e) => setLessonForm((f) => ({ ...f, subtitle: e.target.value }))}
              placeholder="Chủ đề chính của bài học..."
              className="mt-1 h-9 w-full rounded-lg border border-line px-3"
            />
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setLessonModalOpen(false)}>
              Hủy
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Đang lưu…" : "Tạo bài học"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal tạo/sửa content trực quan */}
      <Modal
        open={contentModalOpen}
        onClose={() => setContentModalOpen(false)}
        title={editingItem ? `Chỉnh sửa: ${editingItem.publicId}` : "Thêm học liệu mới"}
        description="Điền trực tiếp các trường tiếng Việt bên dưới."
      >
        <ContentForm
          key={editingItem?.id ?? "new"}
          editingItem={editingItem}
          lessons={lessons}
          defaultLessonPublicId={filterLesson || lessons[0]?.publicId || "lektion-1"}
          saving={saving}
          onCancel={() => setContentModalOpen(false)}
          onSubmit={handleSaveContent}
        />
      </Modal>
    </div>
  );
}
