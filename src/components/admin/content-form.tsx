"use client";

import { useState } from "react";
import { Code2, Plus, Trash2 } from "lucide-react";
import type {
  AdminContentItem,
  AdminLesson,
  ContentItemType,
  RightsStatus,
} from "@/lib/api-types";
import { Button } from "@/components/ui";

const posOptions = [
  { value: "noun", label: "Danh từ (Nomen)" },
  { value: "verb", label: "Động từ (Verb)" },
  { value: "phrase", label: "Cụm từ / Mẫu câu" },
  { value: "adjective", label: "Tính từ (Adjektiv)" },
  { value: "adverb", label: "Trạng từ (Adverb)" },
  { value: "pronoun", label: "Đại từ (Pronomen)" },
];

const posLabelMap: Record<string, string> = {
  noun: "Danh từ",
  verb: "Động từ",
  phrase: "Cụm từ",
  adjective: "Tính từ",
  adverb: "Trạng từ",
  pronoun: "Đại từ",
};

const contentTypeLabels: Record<ContentItemType, string> = {
  vocabulary: "Từ vựng",
  grammar: "Ngữ pháp",
  exercise: "Bài tập",
  reading: "Bài đọc (Reading)",
  listening: "Bài nghe (Listening)",
  writing: "Đề viết (Writing)",
  speaking: "Luyện nói (Speaking)",
};

function slugifyId(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/gu, "")
    .replace(/ß/gu, "ss")
    .replace(/ä/giu, "ae")
    .replace(/ö/giu, "oe")
    .replace(/ü/giu, "ue")
    .toLowerCase()
    .replace(/[^a-z0-9]+/gu, "-")
    .replace(/^-+|-+$/gu, "")
    .slice(0, 40);
}

function defaultDataForType(type: ContentItemType): Record<string, unknown> {
  switch (type) {
    case "vocabulary":
      return {
        lemma: "",
        pos: "noun",
        posLabel: "Danh từ",
        meaningVi: "",
        phonetic: "",
        article: "der",
        gender: "m",
        plural: "",
        examples: [{ de: "", vi: "" }],
        topicIds: [],
      };
    case "grammar":
      return {
        title: "",
        subtitle: "",
        rule: [""],
        formula: "",
        exception: "",
        examples: [{ de: "", vi: "" }],
        linkedExerciseIds: [],
        linkedVocabularyIds: [],
      };
    case "exercise":
      return {
        category: "custom",
        title: "",
        description: "",
        topicIds: [],
        sourceKind: "original",
        reference: "Tự biên soạn",
        estimatedMinutes: 5,
        questions: [
          {
            id: "q1",
            type: "mcq",
            instruction: "Chọn đáp án đúng",
            prompt: "",
            options: [
              { id: "a", label: "" },
              { id: "b", label: "" },
            ],
            answer: "a",
            explanation: "",
          },
        ],
      };
    case "reading":
      return {
        title: "",
        subtitle: "",
        paragraphs: [{ de: "", vi: "" }],
        tip: "",
        questions: [],
      };
    case "listening":
      return {
        title: "",
        subtitle: "",
        transcript: "",
        translation: "",
        notes: [],
      };
    case "writing":
      return {
        type: "sentence",
        title: "",
        instruction: "",
        requirements: [""],
        targetVocabulary: [],
        targetGrammar: [],
        wordGuidance: "20–40 từ",
        sample: "",
      };
    case "speaking":
      return {
        kind: "shadowing",
        text: "",
        translation: "",
        topic: "",
      };
  }
}

interface ContentFormProps {
  editingItem: AdminContentItem | null;
  lessons: AdminLesson[];
  defaultLessonPublicId: string;
  saving: boolean;
  onCancel: () => void;
  onSubmit: (payload: {
    publicId: string;
    lessonPublicId: string;
    type: ContentItemType;
    rightsStatus: RightsStatus;
    sortOrder: number;
    contentVersion: string;
    data: Record<string, unknown>;
  }) => Promise<void>;
}

const inputCls =
  "mt-1 h-9 w-full rounded-lg border border-line bg-white px-3 text-xs text-navy focus:border-primary/50 focus:outline-none";
const textareaCls =
  "mt-1 w-full rounded-lg border border-line bg-white p-2.5 text-xs text-navy focus:border-primary/50 focus:outline-none";

export function ContentForm({
  editingItem,
  lessons,
  defaultLessonPublicId,
  saving,
  onCancel,
  onSubmit,
}: ContentFormProps) {
  const [type, setType] = useState<ContentItemType>(editingItem?.type ?? "vocabulary");
  const [lessonPublicId, setLessonPublicId] = useState(
    editingItem?.lessonPublicId ?? defaultLessonPublicId,
  );
  const [publicId, setPublicId] = useState(editingItem?.publicId ?? "");
  const [publicIdTouched, setPublicIdTouched] = useState(Boolean(editingItem));
  const [rightsStatus, setRightsStatus] = useState<RightsStatus>(
    editingItem?.rightsStatus ?? "original",
  );
  const [sortOrder, setSortOrder] = useState(editingItem?.sortOrder ?? 1);
  const [data, setData] = useState<Record<string, unknown>>(
    editingItem?.data ?? defaultDataForType("vocabulary"),
  );
  const [jsonMode, setJsonMode] = useState(false);
  const [rawJson, setRawJson] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const suggestPublicId = (nextType: ContentItemType, nextData: Record<string, unknown>) => {
    if (publicIdTouched || editingItem) return;
    const prefix =
      nextType === "vocabulary"
        ? "voc"
        : nextType === "grammar"
          ? "gram"
          : nextType === "exercise"
            ? "ex"
            : nextType;
    const lessonShort = lessonPublicId.replace(/^lektion-/u, "l");
    const rawTitle = String(
      nextData.lemma ?? nextData.title ?? nextData.text ?? "",
    );
    const slug = slugifyId(rawTitle);
    setPublicId(slug ? `${prefix}-${lessonShort}-${slug}` : "");
  };

  const updateData = (patch: Record<string, unknown>) => {
    const next = { ...data, ...patch };
    setData(next);
    suggestPublicId(type, next);
  };

  const toggleJsonMode = () => {
    if (!jsonMode) {
      setRawJson(JSON.stringify(data, null, 2));
      setJsonMode(true);
    } else {
      try {
        const parsed = JSON.parse(rawJson) as Record<string, unknown>;
        setData(parsed);
        setJsonMode(false);
        setFormError(null);
      } catch {
        setFormError("JSON không đúng cú pháp, hãy kiểm tra lại dấu ngoặc hoặc dấu phẩy.");
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    let finalData = data;
    if (jsonMode) {
      try {
        finalData = JSON.parse(rawJson) as Record<string, unknown>;
      } catch {
        setFormError("JSON không đúng cú pháp.");
        return;
      }
    }

    // Dọn các mảng ví dụ rỗng nếu cần
    if (type === "vocabulary") {
      const examples = ((finalData.examples as Array<{ de: string; vi: string }>) ?? []).filter(
        (ex) => ex.de.trim() || ex.vi.trim(),
      );
      finalData = { ...finalData, examples };
      if (finalData.pos !== "noun") {
        const cleaned = { ...finalData };
        delete cleaned.article;
        delete cleaned.gender;
        delete cleaned.plural;
        finalData = cleaned;
      }
    } else if (type === "grammar") {
      const rule = ((finalData.rule as string[]) ?? []).map((r) => r.trim()).filter(Boolean);
      const examples = ((finalData.examples as Array<{ de: string; vi: string }>) ?? []).filter(
        (ex) => ex.de.trim() || ex.vi.trim(),
      );
      finalData = {
        ...finalData,
        rule: rule.length > 0 ? rule : [""],
        examples,
        formula: String(finalData.formula ?? "").trim() || undefined,
        exception: String(finalData.exception ?? "").trim() || undefined,
      };
    }

    const finalPublicId =
      publicId.trim() ||
      `${type.slice(0, 3)}-${lessonPublicId.replace(/^lektion-/u, "l")}-${Date.now().toString(36)}`;

    await onSubmit({
      publicId: finalPublicId,
      lessonPublicId,
      type,
      rightsStatus,
      sortOrder,
      contentVersion: editingItem?.contentVersion ?? "v1",
      data: finalData,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 text-xs">
      <div className="flex items-center justify-between gap-2 rounded-lg bg-[#f6f8fd] px-3 py-2">
        <span className="text-[11px] text-muted">
          {editingItem
            ? `Đang sửa mục ${editingItem.publicId} (${contentTypeLabels[type]})`
            : "Điền các trường bên dưới. Mã định danh sẽ tự tạo theo tiêu đề."}
        </span>
        <button
          type="button"
          onClick={toggleJsonMode}
          className="inline-flex items-center gap-1 rounded-md border border-line bg-white px-2 py-1 text-[11px] font-semibold text-navy hover:bg-[#f4f7fd]"
        >
          <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
          {jsonMode ? "Về form trực quan" : "Chế độ JSON"}
        </button>
      </div>

      {/* Thông tin chung */}
      <div className="grid gap-3 sm:grid-cols-2">
        {!editingItem ? (
          <>
            <label className="block">
              <span className="font-semibold text-navy">Bài học</span>
              <select
                value={lessonPublicId}
                onChange={(e) => setLessonPublicId(e.target.value)}
                className={inputCls}
              >
                {lessons.map((l) => (
                  <option key={l.publicId} value={l.publicId}>
                    Lektion {l.number}: {l.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="font-semibold text-navy">Loại học liệu</span>
              <select
                value={type}
                onChange={(e) => {
                  const nextType = e.target.value as ContentItemType;
                  setType(nextType);
                  const fresh = defaultDataForType(nextType);
                  setData(fresh);
                  if (jsonMode) setRawJson(JSON.stringify(fresh, null, 2));
                  suggestPublicId(nextType, fresh);
                }}
                className={inputCls}
              >
                {Object.entries(contentTypeLabels).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </>
        ) : null}

        <label className="block">
          <span className="font-semibold text-navy">Nguồn / Bản quyền</span>
          <select
            value={rightsStatus}
            onChange={(e) => setRightsStatus(e.target.value as RightsStatus)}
            className={inputCls}
          >
            <option value="original">Tự biên soạn (original — cho phép publish)</option>
            <option value="licensed">Có giấy phép (licensed — cho phép publish)</option>
            <option value="reference_only">Chỉ tham khảo nội bộ (không publish)</option>
            <option value="unknown">Chưa rõ nguồn (không publish)</option>
          </select>
        </label>

        {!editingItem ? (
          <label className="block">
            <span className="font-semibold text-navy">Mã định danh (tự gợi ý)</span>
            <input
              value={publicId}
              onChange={(e) => {
                setPublicIdTouched(true);
                setPublicId(e.target.value);
              }}
              placeholder="Tự tạo theo từ vựng/tiêu đề"
              className={`${inputCls} font-mono`}
            />
          </label>
        ) : (
          <label className="block">
            <span className="font-semibold text-navy">Thứ tự hiển thị</span>
            <input
              type="number"
              value={sortOrder}
              onChange={(e) => setSortOrder(Number(e.target.value))}
              className={inputCls}
            />
          </label>
        )}
      </div>

      {/* Nội dung chi tiết */}
      {jsonMode ? (
        <label className="block">
          <span className="font-semibold text-navy">Dữ liệu JSON</span>
          <textarea
            rows={12}
            value={rawJson}
            onChange={(e) => setRawJson(e.target.value)}
            className={`${textareaCls} font-mono text-[11px]`}
          />
        </label>
      ) : (
        <div className="space-y-3 rounded-xl border border-line bg-[#fbfcff] p-3.5">
          {type === "vocabulary" ? (
            <VocabularyFields data={data} onChange={updateData} />
          ) : null}
          {type === "grammar" ? (
            <GrammarFields data={data} onChange={updateData} />
          ) : null}
          {type === "exercise" ? (
            <ExerciseFields data={data} onChange={updateData} />
          ) : null}
          {type === "reading" ? (
            <ReadingFields data={data} onChange={updateData} />
          ) : null}
          {type === "listening" ? (
            <ListeningFields data={data} onChange={updateData} />
          ) : null}
          {type === "writing" ? (
            <WritingFields data={data} onChange={updateData} />
          ) : null}
          {type === "speaking" ? (
            <SpeakingFields data={data} onChange={updateData} />
          ) : null}
        </div>
      )}

      {formError ? (
        <p className="rounded-lg bg-danger-soft px-3 py-2 text-xs text-danger">{formError}</p>
      ) : null}

      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="secondary" onClick={onCancel}>
          Hủy
        </Button>
        <Button type="submit" disabled={saving}>
          {saving ? "Đang lưu…" : editingItem ? "Lưu thay đổi" : "Tạo bản nháp (Draft)"}
        </Button>
      </div>
    </form>
  );
}

// ============================================================================
// Sub-forms cho từng loại học liệu
// ============================================================================

function VocabularyFields({
  data,
  onChange,
}: {
  data: Record<string, unknown>;
  onChange: (patch: Record<string, unknown>) => void;
}) {
  const pos = String(data.pos ?? "noun");
  const examples = (data.examples as Array<{ de: string; vi: string }>) ?? [];

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="font-semibold text-navy">Từ tiếng Đức (Lemma) *</span>
          <input
            required
            value={String(data.lemma ?? "")}
            onChange={(e) => onChange({ lemma: e.target.value })}
            placeholder="Ví dụ: der Tisch, lernen"
            className={inputCls}
          />
        </label>
        <label className="block">
          <span className="font-semibold text-navy">Loại từ *</span>
          <select
            value={pos}
            onChange={(e) =>
              onChange({
                pos: e.target.value,
                posLabel: posLabelMap[e.target.value] ?? "Từ vựng",
              })
            }
            className={inputCls}
          >
            {posOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="font-semibold text-navy">Nghĩa tiếng Việt *</span>
          <input
            required
            value={String(data.meaningVi ?? "")}
            onChange={(e) => onChange({ meaningVi: e.target.value })}
            placeholder="Ví dụ: cái bàn"
            className={inputCls}
          />
        </label>
        <label className="block">
          <span className="font-semibold text-navy">Phiên âm IPA</span>
          <input
            value={String(data.phonetic ?? "")}
            onChange={(e) => onChange({ phonetic: e.target.value })}
            placeholder="Ví dụ: /tɪʃ/"
            className={inputCls}
          />
        </label>
      </div>

      {pos === "noun" ? (
        <div className="grid gap-3 rounded-lg border border-line bg-white p-3 sm:grid-cols-3">
          <label className="block">
            <span className="font-semibold text-navy">Mạo từ</span>
            <select
              value={String(data.article ?? "der")}
              onChange={(e) => {
                const art = e.target.value;
                const gender = art === "der" ? "m" : art === "die" ? "f" : "n";
                onChange({ article: art, gender });
              }}
              className={inputCls}
            >
              <option value="der">der (giống đực)</option>
              <option value="die">die (giống cái)</option>
              <option value="das">das (giống trung)</option>
            </select>
          </label>
          <label className="block sm:col-span-2">
            <span className="font-semibold text-navy">Dạng số nhiều (Plural)</span>
            <input
              value={String(data.plural ?? "")}
              onChange={(e) => onChange({ plural: e.target.value })}
              placeholder="Ví dụ: die Tische"
              className={inputCls}
            />
          </label>
        </div>
      ) : null}

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="font-semibold text-navy">Câu ví dụ</span>
          <button
            type="button"
            onClick={() => onChange({ examples: [...examples, { de: "", vi: "" }] })}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
          >
            <Plus className="h-3.5 w-3.5" /> Thêm ví dụ
          </button>
        </div>
        {examples.map((ex, idx) => (
          <div key={idx} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
            <input
              value={ex.de}
              onChange={(e) => {
                const next = [...examples];
                next[idx] = { ...ex, de: e.target.value };
                onChange({ examples: next });
              }}
              placeholder="Câu tiếng Đức"
              className={inputCls}
            />
            <input
              value={ex.vi}
              onChange={(e) => {
                const next = [...examples];
                next[idx] = { ...ex, vi: e.target.value };
                onChange({ examples: next });
              }}
              placeholder="Nghĩa tiếng Việt"
              className={inputCls}
            />
            <button
              type="button"
              onClick={() => onChange({ examples: examples.filter((_, i) => i !== idx) })}
              className="mt-1 inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-danger-soft hover:text-danger"
              aria-label="Xóa ví dụ"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>

      <label className="block">
        <span className="font-semibold text-navy">Ghi chú thêm (tùy chọn)</span>
        <input
          value={String(data.note ?? "")}
          onChange={(e) => onChange({ note: e.target.value || undefined })}
          placeholder="Lưu ý cách dùng ở trình độ A1..."
          className={inputCls}
        />
      </label>
    </div>
  );
}

function GrammarFields({
  data,
  onChange,
}: {
  data: Record<string, unknown>;
  onChange: (patch: Record<string, unknown>) => void;
}) {
  const rules = (data.rule as string[]) ?? [""];
  const examples = (data.examples as Array<{ de: string; vi: string }>) ?? [];

  return (
    <div className="space-y-3">
      <label className="block">
        <span className="font-semibold text-navy">Tiêu đề chủ điểm *</span>
        <input
          required
          value={String(data.title ?? "")}
          onChange={(e) => onChange({ title: e.target.value })}
          placeholder="Ví dụ: Chia động từ ở hiện tại"
          className={inputCls}
        />
      </label>
      <label className="block">
        <span className="font-semibold text-navy">Mô tả ngắn</span>
        <input
          value={String(data.subtitle ?? "")}
          onChange={(e) => onChange({ subtitle: e.target.value })}
          className={inputCls}
        />
      </label>
      <label className="block">
        <span className="font-semibold text-navy">Quy tắc (mỗi dòng 1 ý) *</span>
        <textarea
          required
          rows={3}
          value={rules.join("\n")}
          onChange={(e) => onChange({ rule: e.target.value.split("\n") })}
          placeholder="Động từ đứng ở vị trí thứ 2 trong câu trần thuật."
          className={textareaCls}
        />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="font-semibold text-navy">Công thức (tùy chọn)</span>
          <input
            value={String(data.formula ?? "")}
            onChange={(e) => onChange({ formula: e.target.value })}
            placeholder="Chủ ngữ + Động từ + ..."
            className={inputCls}
          />
        </label>
        <label className="block">
          <span className="font-semibold text-navy">Ngoại lệ (tùy chọn)</span>
          <input
            value={String(data.exception ?? "")}
            onChange={(e) => onChange({ exception: e.target.value })}
            className={inputCls}
          />
        </label>
      </div>
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="font-semibold text-navy">Ví dụ minh họa</span>
          <button
            type="button"
            onClick={() => onChange({ examples: [...examples, { de: "", vi: "" }] })}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
          >
            <Plus className="h-3.5 w-3.5" /> Thêm ví dụ
          </button>
        </div>
        {examples.map((ex, idx) => (
          <div key={idx} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
            <input
              value={ex.de}
              onChange={(e) => {
                const next = [...examples];
                next[idx] = { ...ex, de: e.target.value };
                onChange({ examples: next });
              }}
              placeholder="Ví dụ tiếng Đức"
              className={inputCls}
            />
            <input
              value={ex.vi}
              onChange={(e) => {
                const next = [...examples];
                next[idx] = { ...ex, vi: e.target.value };
                onChange({ examples: next });
              }}
              placeholder="Dịch tiếng Việt"
              className={inputCls}
            />
            <button
              type="button"
              onClick={() => onChange({ examples: examples.filter((_, i) => i !== idx) })}
              className="mt-1 inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-danger-soft hover:text-danger"
              aria-label="Xóa ví dụ"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

function ExerciseFields({
  data,
  onChange,
}: {
  data: Record<string, unknown>;
  onChange: (patch: Record<string, unknown>) => void;
}) {
  const questions =
    (data.questions as Array<{
      id: string;
      type: "mcq" | "truefalse" | "fill" | "order";
      instruction: string;
      prompt: string;
      options?: Array<{ id: string; label: string }>;
      answer: string | string[];
      explanation: string;
    }>) ?? [];

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="font-semibold text-navy">Tiêu đề bài tập *</span>
          <input
            required
            value={String(data.title ?? "")}
            onChange={(e) => onChange({ title: e.target.value })}
            className={inputCls}
          />
        </label>
        <label className="block">
          <span className="font-semibold text-navy">Nhóm bài tập</span>
          <select
            value={String(data.category ?? "custom")}
            onChange={(e) =>
              onChange({
                category: e.target.value,
                sourceKind: e.target.value === "workbook" ? "workbook_reference" : "original",
              })
            }
            className={inputCls}
          >
            <option value="custom">Bài tập mở rộng (tự tạo)</option>
            <option value="workbook">Bài tập theo sách (Arbeitsbuch)</option>
          </select>
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="font-semibold text-navy">Mô tả ngắn</span>
          <input
            value={String(data.description ?? "")}
            onChange={(e) => onChange({ description: e.target.value })}
            className={inputCls}
          />
        </label>
        <label className="block">
          <span className="font-semibold text-navy">Tham chiếu nguồn</span>
          <input
            value={String(data.reference ?? "")}
            onChange={(e) => onChange({ reference: e.target.value })}
            placeholder="Ví dụ: Tự biên soạn / AB S.12"
            className={inputCls}
          />
        </label>
      </div>
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="font-semibold text-navy">Danh sách câu hỏi ({questions.length})</span>
          <button
            type="button"
            onClick={() =>
              onChange({
                questions: [
                  ...questions,
                  {
                    id: `q${questions.length + 1}`,
                    type: "fill",
                    instruction: "Điền từ thích hợp",
                    prompt: "",
                    answer: "",
                    explanation: "",
                  },
                ],
              })
            }
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
          >
            <Plus className="h-3.5 w-3.5" /> Thêm câu hỏi
          </button>
        </div>
        {questions.map((q, idx) => (
          <div key={q.id + idx} className="space-y-2 rounded-lg border border-line bg-white p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-navy">Câu {idx + 1}</span>
              <div className="flex items-center gap-2">
                <select
                  value={q.type}
                  onChange={(e) => {
                    const nextType = e.target.value as "mcq" | "truefalse" | "fill" | "order";
                    const next = [...questions];
                    next[idx] = {
                      ...q,
                      type: nextType,
                      options:
                        nextType === "mcq"
                          ? q.options ?? [
                              { id: "a", label: "" },
                              { id: "b", label: "" },
                            ]
                          : nextType === "truefalse"
                            ? [
                                { id: "true", label: "Richtig" },
                                { id: "false", label: "Falsch" },
                              ]
                            : undefined,
                    };
                    onChange({ questions: next });
                  }}
                  className="h-7 rounded border border-line bg-white px-2 text-[11px]"
                >
                  <option value="mcq">Trắc nghiệm</option>
                  <option value="truefalse">Đúng / Sai</option>
                  <option value="fill">Điền từ</option>
                  <option value="order">Sắp xếp câu</option>
                </select>
                {questions.length > 1 ? (
                  <button
                    type="button"
                    onClick={() =>
                      onChange({ questions: questions.filter((_, i) => i !== idx) })
                    }
                    className="text-muted hover:text-danger"
                    aria-label="Xóa câu hỏi"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                ) : null}
              </div>
            </div>
            <input
              required
              value={q.prompt}
              onChange={(e) => {
                const next = [...questions];
                next[idx] = { ...q, prompt: e.target.value };
                onChange({ questions: next });
              }}
              placeholder="Nội dung câu hỏi (ví dụ: Ich ___ aus Vietnam.)"
              className={inputCls}
            />
            {q.type === "mcq" && q.options ? (
              <div className="grid gap-2 sm:grid-cols-2">
                {q.options.map((opt, oIdx) => (
                  <input
                    key={opt.id}
                    value={opt.label}
                    onChange={(e) => {
                      const next = [...questions];
                      const nextOpts = [...(q.options ?? [])];
                      nextOpts[oIdx] = { ...opt, label: e.target.value };
                      next[idx] = { ...q, options: nextOpts };
                      onChange({ questions: next });
                    }}
                    placeholder={`Lựa chọn ${opt.id.toUpperCase()}`}
                    className={inputCls}
                  />
                ))}
              </div>
            ) : null}
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                required
                value={Array.isArray(q.answer) ? q.answer.join(" ") : q.answer}
                onChange={(e) => {
                  const next = [...questions];
                  next[idx] = {
                    ...q,
                    answer:
                      q.type === "order"
                        ? e.target.value.split(" ").filter(Boolean)
                        : e.target.value,
                  };
                  onChange({ questions: next });
                }}
                placeholder={
                  q.type === "mcq"
                    ? "Mã đáp án đúng (a hoặc b)"
                    : q.type === "truefalse"
                      ? "true hoặc false"
                      : "Đáp án đúng"
                }
                className={inputCls}
              />
              <input
                value={q.explanation}
                onChange={(e) => {
                  const next = [...questions];
                  next[idx] = { ...q, explanation: e.target.value };
                  onChange({ questions: next });
                }}
                placeholder="Giải thích ngắn"
                className={inputCls}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function ReadingFields({
  data,
  onChange,
}: {
  data: Record<string, unknown>;
  onChange: (patch: Record<string, unknown>) => void;
}) {
  const paragraphs = (data.paragraphs as Array<{ de: string; vi?: string }>) ?? [];
  return (
    <div className="space-y-3">
      <label className="block">
        <span className="font-semibold text-navy">Tiêu đề bài đọc *</span>
        <input
          required
          value={String(data.title ?? "")}
          onChange={(e) => onChange({ title: e.target.value })}
          className={inputCls}
        />
      </label>
      <label className="block">
        <span className="font-semibold text-navy">Đoạn văn tiếng Đức *</span>
        <textarea
          required
          rows={4}
          value={paragraphs[0]?.de ?? ""}
          onChange={(e) =>
            onChange({
              paragraphs: [{ de: e.target.value, vi: paragraphs[0]?.vi ?? "" }],
            })
          }
          className={textareaCls}
        />
      </label>
      <label className="block">
        <span className="font-semibold text-navy">Bản dịch tiếng Việt</span>
        <textarea
          rows={3}
          value={paragraphs[0]?.vi ?? ""}
          onChange={(e) =>
            onChange({
              paragraphs: [{ de: paragraphs[0]?.de ?? "", vi: e.target.value }],
            })
          }
          className={textareaCls}
        />
      </label>
      <label className="block">
        <span className="font-semibold text-navy">Mẹo đọc hiểu</span>
        <input
          value={String(data.tip ?? "")}
          onChange={(e) => onChange({ tip: e.target.value })}
          className={inputCls}
        />
      </label>
    </div>
  );
}

function ListeningFields({
  data,
  onChange,
}: {
  data: Record<string, unknown>;
  onChange: (patch: Record<string, unknown>) => void;
}) {
  return (
    <div className="space-y-3">
      <label className="block">
        <span className="font-semibold text-navy">Tiêu đề bài nghe *</span>
        <input
          required
          value={String(data.title ?? "")}
          onChange={(e) => onChange({ title: e.target.value })}
          className={inputCls}
        />
      </label>
      <label className="block">
        <span className="font-semibold text-navy">Transcript chuẩn (tiếng Đức) *</span>
        <textarea
          required
          rows={3}
          value={String(data.transcript ?? "")}
          onChange={(e) => onChange({ transcript: e.target.value })}
          className={textareaCls}
        />
      </label>
      <label className="block">
        <span className="font-semibold text-navy">Bản dịch tiếng Việt</span>
        <textarea
          rows={2}
          value={String(data.translation ?? "")}
          onChange={(e) => onChange({ translation: e.target.value })}
          className={textareaCls}
        />
      </label>
    </div>
  );
}

function WritingFields({
  data,
  onChange,
}: {
  data: Record<string, unknown>;
  onChange: (patch: Record<string, unknown>) => void;
}) {
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="font-semibold text-navy">Tiêu đề đề viết *</span>
          <input
            required
            value={String(data.title ?? "")}
            onChange={(e) => onChange({ title: e.target.value })}
            className={inputCls}
          />
        </label>
        <label className="block">
          <span className="font-semibold text-navy">Dạng bài</span>
          <select
            value={String(data.type ?? "sentence")}
            onChange={(e) => onChange({ type: e.target.value })}
            className={inputCls}
          >
            <option value="sentence">Đặt câu</option>
            <option value="paragraph">Viết đoạn văn</option>
          </select>
        </label>
      </div>
      <label className="block">
        <span className="font-semibold text-navy">Hướng dẫn / Đề bài *</span>
        <textarea
          required
          rows={2}
          value={String(data.instruction ?? "")}
          onChange={(e) => onChange({ instruction: e.target.value })}
          className={textareaCls}
        />
      </label>
      <label className="block">
        <span className="font-semibold text-navy">Bài mẫu tham khảo</span>
        <textarea
          rows={2}
          value={String(data.sample ?? "")}
          onChange={(e) => onChange({ sample: e.target.value })}
          className={textareaCls}
        />
      </label>
    </div>
  );
}

function SpeakingFields({
  data,
  onChange,
}: {
  data: Record<string, unknown>;
  onChange: (patch: Record<string, unknown>) => void;
}) {
  const kind = String(data.kind ?? "shadowing");
  return (
    <div className="space-y-3">
      <label className="block">
        <span className="font-semibold text-navy">Dạng luyện nói</span>
        <select
          value={kind}
          onChange={(e) => {
            const next = e.target.value;
            if (next === "shadowing") {
              onChange({ kind: "shadowing", text: "", translation: "", topic: "" });
            } else {
              onChange({
                kind: "exam",
                title: "",
                topic: "",
                instructions: [],
                keywords: [],
                template: [],
              });
            }
          }}
          className={inputCls}
        >
          <option value="shadowing">Câu mẫu Shadowing</option>
          <option value="exam">Đề luyện nói A1</option>
        </select>
      </label>
      {kind === "shadowing" ? (
        <>
          <label className="block">
            <span className="font-semibold text-navy">Câu tiếng Đức *</span>
            <input
              required
              value={String(data.text ?? "")}
              onChange={(e) => onChange({ text: e.target.value })}
              className={inputCls}
            />
          </label>
          <label className="block">
            <span className="font-semibold text-navy">Nghĩa tiếng Việt</span>
            <input
              value={String(data.translation ?? "")}
              onChange={(e) => onChange({ translation: e.target.value })}
              className={inputCls}
            />
          </label>
        </>
      ) : (
        <label className="block">
          <span className="font-semibold text-navy">Tiêu đề đề nói *</span>
          <input
            required
            value={String(data.title ?? "")}
            onChange={(e) => onChange({ title: e.target.value })}
            className={inputCls}
          />
        </label>
      )}
    </div>
  );
}
