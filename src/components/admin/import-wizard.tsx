"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  BookText,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FileSpreadsheet,
  Loader2,
  Upload,
  XCircle,
} from "lucide-react";
import { API_URL, ApiError } from "@/lib/api";
import type { AdminLesson, ContentItemType, RightsStatus } from "@/lib/api-types";
import { useAuth } from "@/lib/auth";
import { Badge, Button, Card, useToast } from "@/components/ui";
import { formatRelativeTime } from "@/lib/utils";

interface ImportRowPreview {
  id: string;
  rowNumber: number;
  externalKey: string;
  rawData: Record<string, unknown>;
  normalizedData: Record<string, unknown> | null;
  errors: string[];
  action: string;
}

interface ImportBatchDetail {
  batch: {
    id: string;
    lessonPublicId: string | null;
    contentType: ContentItemType;
    mode: "insert" | "upsert";
    status: string;
    summary: { total?: number; valid?: number; errors?: number };
    committedAt: string | null;
    createdAt: string;
  };
  rows: ImportRowPreview[];
}

interface ImportBatchSummary {
  id: string;
  contentType: ContentItemType;
  mode: string;
  status: string;
  summary: { total?: number; valid?: number; errors?: number };
  lessonPublicId: string | null;
  createdAt: string;
}

interface FieldSpec {
  name: string;
  required: boolean;
  format: string;
  description: string;
  example?: string;
}

interface SchemaGuide {
  title: string;
  notes: string[];
  fields: FieldSpec[];
  snippet: string;
}

const typeOptions: Array<{ value: ContentItemType; label: string }> = [
  { value: "vocabulary", label: "Từ vựng (CSV hoặc JSON)" },
  { value: "grammar", label: "Ngữ pháp (JSON)" },
  { value: "exercise", label: "Bài tập (JSON)" },
  { value: "reading", label: "Bài đọc (JSON)" },
  { value: "listening", label: "Bài nghe (JSON)" },
  { value: "writing", label: "Đề viết (JSON)" },
  { value: "speaking", label: "Luyện nói (JSON)" },
];

const VOCAB_CSV_GUIDE: SchemaGuide = {
  title: "Cấu trúc file CSV cho Từ vựng",
  notes: [
    "Dòng đầu tiên là tên cột (đúng chính tả hoa/thường như bảng dưới).",
    "Nếu soạn bằng Excel, khi lưu hãy chọn định dạng CSV UTF-8 (Comma delimited) để không lỗi tiếng Đức (ä, ö, ü, ß) và tiếng Việt.",
    "Ô có chứa dấu phẩy phải đặt trong dấu ngoặc kép \"...\".",
  ],
  fields: [
    {
      name: "publicId",
      required: false,
      format: "chuỗi (a-z, 0-9, -, _)",
      description: "Mã định danh duy nhất. Để trống hệ thống sẽ tự tạo theo lemma.",
      example: "voc-l2-tisch",
    },
    {
      name: "lemma",
      required: true,
      format: "chuỗi",
      description: "Từ hoặc cụm từ tiếng Đức (nên kèm mạo từ nếu là danh từ).",
      example: "der Tisch",
    },
    {
      name: "pos",
      required: false,
      format: "noun | verb | phrase | adjective | adverb | pronoun",
      description: "Loại từ. Mặc định là noun nếu để trống.",
      example: "noun",
    },
    {
      name: "posLabel",
      required: false,
      format: "chuỗi",
      description: "Nhãn tiếng Việt của loại từ. Để trống sẽ tự suy ra từ pos.",
      example: "Danh từ",
    },
    {
      name: "meaningVi",
      required: true,
      format: "chuỗi",
      description: "Nghĩa tiếng Việt ngắn gọn.",
      example: "cái bàn",
    },
    {
      name: "phonetic",
      required: false,
      format: "chuỗi",
      description: "Phiên âm IPA.",
      example: "/tɪʃ/",
    },
    {
      name: "article",
      required: false,
      format: "der | die | das",
      description: "Mạo từ (chỉ dùng khi pos = noun).",
      example: "der",
    },
    {
      name: "gender",
      required: false,
      format: "m | f | n",
      description: "Giống danh từ (m = đực, f = cái, n = trung).",
      example: "m",
    },
    {
      name: "plural",
      required: false,
      format: "chuỗi",
      description: "Dạng số nhiều của danh từ.",
      example: "die Tische",
    },
    {
      name: "exampleDe",
      required: false,
      format: "chuỗi",
      description: "Câu ví dụ tiếng Đức. Nếu nhập cột này thì phải nhập cả exampleVi.",
      example: "Der Tisch ist groß.",
    },
    {
      name: "exampleVi",
      required: false,
      format: "chuỗi",
      description: "Nghĩa tiếng Việt của câu ví dụ.",
      example: "Cái bàn thì to.",
    },
    {
      name: "note",
      required: false,
      format: "chuỗi",
      description: "Ghi chú thêm cho người học.",
      example: "Danh từ giống đực",
    },
  ],
  snippet: `publicId,lemma,pos,meaningVi,phonetic,article,gender,plural,exampleDe,exampleVi,note
,der Tisch,noun,cái bàn,/tɪʃ/,der,m,die Tische,Der Tisch ist groß.,Cái bàn thì to.,
,lernen,verb,học,/ˈlɛʁnən/,,,,Ich lerne Deutsch.,Tôi học tiếng Đức.,`,
};

const JSON_GUIDES: Record<ContentItemType, SchemaGuide> = {
  vocabulary: {
    title: "Cấu trúc file JSON cho Từ vựng",
    notes: [
      "File phải là một mảng JSON ([ { ... }, { ... } ]).",
      "Trường publicId có thể bỏ qua để hệ thống tự sinh theo lemma.",
    ],
    fields: [
      { name: "publicId", required: false, format: "string", description: "Mã định danh duy nhất.", example: '"voc-l2-tisch"' },
      { name: "lemma", required: true, format: "string", description: "Từ tiếng Đức.", example: '"der Tisch"' },
      { name: "pos", required: true, format: "noun | verb | phrase | adjective | adverb | pronoun", description: "Loại từ.", example: '"noun"' },
      { name: "posLabel", required: true, format: "string", description: "Nhãn loại từ tiếng Việt.", example: '"Danh từ"' },
      { name: "meaningVi", required: true, format: "string", description: "Nghĩa tiếng Việt.", example: '"cái bàn"' },
      { name: "phonetic", required: false, format: "string", description: "Phiên âm IPA.", example: '"/tɪʃ/"' },
      { name: "article / gender / plural", required: false, format: "der|die|das / m|f|n / string", description: "Thông tin danh từ (nếu pos = noun)." },
      { name: "verbForms", required: false, format: "{ infinitiv, present: { ich, du, ... }, note? }", description: "Bảng chia động từ (nếu pos = verb)." },
      { name: "examples", required: false, format: "[{ de, vi }]", description: "Danh sách câu ví dụ." },
      { name: "note", required: false, format: "string", description: "Ghi chú thêm." },
    ],
    snippet: `[
  {
    "publicId": "voc-l2-tisch",
    "lemma": "der Tisch",
    "pos": "noun",
    "posLabel": "Danh từ",
    "meaningVi": "cái bàn",
    "phonetic": "/tɪʃ/",
    "article": "der",
    "gender": "m",
    "plural": "die Tische",
    "examples": [{ "de": "Der Tisch ist groß.", "vi": "Cái bàn thì to." }]
  }
]`,
  },
  grammar: {
    title: "Cấu trúc file JSON cho Ngữ pháp",
    notes: ["File phải là mảng JSON ([ { ... } ])."],
    fields: [
      { name: "publicId", required: false, format: "string", description: "Mã định danh (tự sinh theo title nếu bỏ trống).", example: '"gram-l2-sein"' },
      { name: "title", required: true, format: "string", description: "Tên chủ điểm ngữ pháp.", example: '"Động từ sein"' },
      { name: "subtitle", required: false, format: "string", description: "Mô tả ngắn." },
      { name: "rule", required: true, format: "string[] (≥ 1 ý)", description: "Các gạch đầu dòng giải thích quy tắc." },
      { name: "formula", required: false, format: "string", description: "Công thức câu ngắn gọn." },
      { name: "table", required: false, format: "{ headers: string[], rows: string[][] }", description: "Bảng chia động từ / đại từ (nếu có)." },
      { name: "examples", required: false, format: "[{ de, vi, note? }]", description: "Ví dụ minh họa." },
      { name: "exception", required: false, format: "string", description: "Lưu ý / ngoại lệ." },
    ],
    snippet: `[
  {
    "publicId": "gram-l2-sein",
    "title": "Động từ sein (thì/là/ở)",
    "subtitle": "Chia động từ bất quy tắc ở hiện tại",
    "rule": ["ich bin, du bist, er/sie/es ist, wir/sie/Sie sind, ihr seid"],
    "examples": [{ "de": "Ich bin Student.", "vi": "Tôi là sinh viên." }]
  }
]`,
  },
  exercise: {
    title: "Cấu trúc file JSON cho Bài tập",
    notes: [
      "Mỗi phần tử là một bộ bài tập gồm 1 hoặc nhiều câu hỏi trong mảng questions.",
      "Hỗ trợ 4 dạng câu hỏi: mcq (trắc nghiệm), truefalse (đúng/sai), fill (điền từ), order (sắp xếp từ).",
    ],
    fields: [
      { name: "publicId", required: false, format: "string", description: "Mã bài tập (vd: wb-l2-1 hoặc ct-l2-1)." },
      { name: "category", required: true, format: '"workbook" | "custom"', description: "workbook = theo sách; custom = bài tập mở rộng." },
      { name: "title", required: true, format: "string", description: "Tên bộ bài tập." },
      { name: "description", required: false, format: "string", description: "Mô tả ngắn." },
      { name: "sourceKind", required: true, format: '"workbook_reference" | "original"', description: "Nguồn biên soạn." },
      { name: "reference", required: false, format: "string", description: "Số trang/bài tham chiếu hoặc 'Tự biên soạn'." },
      { name: "estimatedMinutes", required: false, format: "number (> 0)", description: "Thời gian làm dự kiến (phút), mặc định 5." },
      { name: "questions", required: true, format: "Question[] (≥ 1 câu)", description: "Mỗi câu gồm: id, type, instruction, prompt, options? ([{id,label}]), answer (string | string[]), acceptable?, words?, explanation." },
    ],
    snippet: `[
  {
    "publicId": "ct-l2-1",
    "category": "custom",
    "title": "Ôn tập động từ sein",
    "description": "Chọn dạng đúng của sein.",
    "sourceKind": "original",
    "reference": "Tự biên soạn",
    "estimatedMinutes": 5,
    "questions": [
      {
        "id": "q1",
        "type": "mcq",
        "instruction": "Chọn đáp án đúng",
        "prompt": "Ich ___ Minh.",
        "options": [{ "id": "a", "label": "bin" }, { "id": "b", "label": "bist" }],
        "answer": "a",
        "explanation": "Ngôi ich đi với bin."
      }
    ]
  }
]`,
  },
  reading: {
    title: "Cấu trúc file JSON cho Bài đọc (Reading)",
    notes: ["File là mảng JSON ([ { ... } ])."],
    fields: [
      { name: "publicId", required: false, format: "string", description: "Mã bài đọc." },
      { name: "title", required: true, format: "string", description: "Tiêu đề bài đọc." },
      { name: "subtitle", required: false, format: "string", description: "Phụ đề." },
      { name: "paragraphs", required: true, format: "[{ de, vi? }] (≥ 1 đoạn)", description: "Các đoạn văn tiếng Đức và bản dịch tiếng Việt." },
      { name: "tip", required: false, format: "string", description: "Mẹo đọc hiểu." },
      { name: "questions", required: false, format: "[{ id, type ('mcq'|'truefalse'), prompt, options, answer, explanation }]", description: "Câu hỏi đọc hiểu đi kèm." },
    ],
    snippet: `[
  {
    "publicId": "reading-l2-1",
    "title": "Meine Familie",
    "subtitle": "Bài đọc ngắn A1",
    "paragraphs": [{ "de": "Das ist meine Familie.", "vi": "Đây là gia đình tôi." }],
    "tip": "Chú ý đại từ sở hữu mein/meine.",
    "questions": []
  }
]`,
  },
  listening: {
    title: "Cấu trúc file JSON cho Bài nghe (Listening)",
    notes: ["File là mảng JSON ([ { ... } ])."],
    fields: [
      { name: "publicId", required: false, format: "string", description: "Mã bài nghe." },
      { name: "title", required: true, format: "string", description: "Tiêu đề bài nghe." },
      { name: "subtitle", required: false, format: "string", description: "Mô tả ngắn." },
      { name: "transcript", required: true, format: "string", description: "Văn bản chuẩn tiếng Đức để đối chiếu dictation." },
      { name: "translation", required: false, format: "string", description: "Bản dịch tiếng Việt." },
      { name: "notes", required: false, format: "string[]", description: "Ghi chú ngữ pháp / chính tả." },
    ],
    snippet: `[
  {
    "publicId": "listening-l2-1",
    "title": "Hội thoại ở quán cà phê",
    "subtitle": "Nghe và chép chính tả",
    "transcript": "Ich hätte gern einen Kaffee.",
    "translation": "Tôi muốn gọi một ly cà phê.",
    "notes": []
  }
]`,
  },
  writing: {
    title: "Cấu trúc file JSON cho Đề viết (Writing)",
    notes: ["File là mảng JSON ([ { ... } ])."],
    fields: [
      { name: "publicId", required: false, format: "string", description: "Mã đề viết." },
      { name: "type", required: true, format: '"sentence" | "paragraph"', description: "Đặt câu hoặc viết đoạn văn." },
      { name: "title", required: true, format: "string", description: "Tiêu đề đề bài." },
      { name: "instruction", required: true, format: "string", description: "Yêu cầu chi tiết cho học viên." },
      { name: "requirements", required: false, format: "string[]", description: "Danh sách tiêu chí cần đạt." },
      { name: "targetVocabulary", required: false, format: "string[]", description: "Từ vựng gợi ý." },
      { name: "targetGrammar", required: false, format: "string[]", description: "Ngữ pháp gợi ý." },
      { name: "wordGuidance", required: false, format: "string", description: "Gợi ý độ dài (vd: 20–40 từ)." },
      { name: "sample", required: false, format: "string", description: "Bài mẫu tham khảo." },
    ],
    snippet: `[
  {
    "publicId": "writing-l2-1",
    "type": "sentence",
    "title": "Giới thiệu nghề nghiệp",
    "instruction": "Viết 3 câu về nghề nghiệp và ngôn ngữ.",
    "requirements": ["Dùng động từ sein hoặc arbeiten"],
    "wordGuidance": "20–40 từ",
    "sample": "Ich bin Lehrer. Ich arbeite in Hanoi."
  }
]`,
  },
  speaking: {
    title: "Cấu trúc file JSON cho Luyện nói (Speaking)",
    notes: [
      "Trường kind quyết định cấu trúc các trường còn lại: 'shadowing' (câu mẫu nhại lại), 'exam' (đề nói A1), hoặc 'self_check' (checklist tự đánh giá).",
    ],
    fields: [
      { name: "publicId", required: false, format: "string", description: "Mã mục luyện nói." },
      { name: "kind", required: true, format: '"shadowing" | "exam" | "self_check"', description: "Loại mục luyện nói." },
      { name: "text / translation / topic", required: false, format: "string", description: "Dùng khi kind = 'shadowing' (text là bắt buộc)." },
      { name: "title / instructions / keywords / template", required: false, format: "string / string[] / [{de,vi}]", description: "Dùng khi kind = 'exam' (title là bắt buộc)." },
      { name: "items", required: false, format: "string[]", description: "Dùng khi kind = 'self_check'." },
    ],
    snippet: `[
  {
    "publicId": "sh-l2-1",
    "kind": "shadowing",
    "text": "Wie geht es Ihnen?",
    "translation": "Ông/bà có khỏe không?",
    "topic": "Chào hỏi"
  }
]`,
  },
};

export function ImportWizard({
  lessons,
  onCommitted,
}: {
  lessons: AdminLesson[];
  onCommitted: () => void;
}) {
  const { session, authFetch } = useAuth();
  const { notify } = useToast();

  const [lessonPublicId, setLessonPublicId] = useState(
    lessons[0]?.publicId ?? "lektion-1",
  );
  const [type, setType] = useState<ContentItemType>("vocabulary");
  const [format, setFormat] = useState<"csv" | "json">("csv");
  const [mode, setMode] = useState<"upsert" | "insert">("upsert");
  const [rightsStatus, setRightsStatus] = useState<RightsStatus>("original");
  const [fileName, setFileName] = useState("");
  const [contentText, setContentText] = useState("");
  const [guideOpen, setGuideOpen] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [preview, setPreview] = useState<ImportBatchDetail | null>(null);
  const [history, setHistory] = useState<ImportBatchSummary[]>([]);

  const effectiveFormat = type === "vocabulary" ? format : "json";
  const activeGuide =
    effectiveFormat === "csv" && type === "vocabulary"
      ? VOCAB_CSV_GUIDE
      : JSON_GUIDES[type];

  const loadHistory = useCallback(async () => {
    try {
      const res = await authFetch<{ batches: ImportBatchSummary[] }>("/v1/admin/imports");
      setHistory(res.batches);
    } catch {
      // Không chặn wizard nếu lịch sử lỗi
    }
  }, [authFetch]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  useEffect(() => {
    if (!lessonPublicId && lessons[0]?.publicId) {
      setLessonPublicId(lessons[0].publicId);
    }
  }, [lessons, lessonPublicId]);

  const downloadTemplate = async () => {
    if (!session?.accessToken) return;
    try {
      const response = await fetch(
        `${API_URL}/v1/admin/imports/template?type=${type}&format=${effectiveFormat}`,
        {
          headers: { Authorization: `Bearer ${session.accessToken}` },
        },
      );
      if (!response.ok) throw new Error("Không tải được file mẫu.");
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `template-${type}.${effectiveFormat}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      notify("Không tải được file mẫu.");
    }
  };

  const copySnippet = async () => {
    try {
      await navigator.clipboard.writeText(activeGuide.snippet);
      notify("Đã sao chép mẫu vào clipboard.");
    } catch {
      notify("Không sao chép được, bạn hãy bôi đen và copy thủ công.");
    }
  };

  const handleFilePick = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    if (file.name.toLowerCase().endsWith(".json")) setFormat("json");
    else if (file.name.toLowerCase().endsWith(".csv")) setFormat("csv");
    const text = await file.text();
    setContentText(text);
    setPreview(null);
  };

  const handlePreview = async () => {
    if (!contentText.trim()) {
      notify("Vui lòng chọn file hoặc dán nội dung trước.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await authFetch<ImportBatchDetail>("/v1/admin/imports", {
        method: "POST",
        body: JSON.stringify({
          lessonPublicId,
          type,
          format: effectiveFormat,
          mode,
          rightsStatus,
          contentText,
        }),
      });
      setPreview(res);
      await loadHistory();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "Không kiểm tra được file.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCommit = async () => {
    if (!preview) return;
    setSubmitting(true);
    try {
      const res = await authFetch<{ committed: number }>(
        `/v1/admin/imports/${preview.batch.id}/commit`,
        { method: "POST" },
      );
      notify(`Đã import thành công ${res.committed} mục (trạng thái draft).`);
      setPreview(null);
      setContentText("");
      setFileName("");
      await loadHistory();
      onCommitted();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "Commit thất bại.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async () => {
    if (!preview) return;
    setSubmitting(true);
    try {
      await authFetch(`/v1/admin/imports/${preview.batch.id}/cancel`, {
        method: "POST",
      });
      notify("Đã hủy đợt import.");
      setPreview(null);
      await loadHistory();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "Không hủy được.");
    } finally {
      setSubmitting(false);
    }
  };

  const hasErrors = (preview?.batch.summary.errors ?? 0) > 0;

  return (
    <div className="space-y-5">
      {/* Bước 1 */}
      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[15px] font-bold text-navy">
              Bước 1: Chọn loại học liệu & tải file mẫu
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              Hệ thống sẽ kiểm tra từng dòng trước khi lưu (mặc định tạo ở trạng thái bản nháp draft).
            </p>
          </div>
          <Button size="sm" variant="secondary" onClick={() => void downloadTemplate()}>
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Tải file mẫu ({effectiveFormat.toUpperCase()})
          </Button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 text-xs">
          <label className="block">
            <span className="font-semibold text-navy">Bài học đích</span>
            <select
              value={lessonPublicId}
              onChange={(e) => setLessonPublicId(e.target.value)}
              className="mt-1 h-9 w-full rounded-lg border border-line bg-white px-2.5"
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
                const next = e.target.value as ContentItemType;
                setType(next);
                if (next !== "vocabulary") setFormat("json");
                setPreview(null);
              }}
              className="mt-1 h-9 w-full rounded-lg border border-line bg-white px-2.5"
            >
              {typeOptions.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="font-semibold text-navy">Định dạng file</span>
            <select
              value={effectiveFormat}
              disabled={type !== "vocabulary"}
              onChange={(e) => {
                setFormat(e.target.value as "csv" | "json");
                setPreview(null);
              }}
              className="mt-1 h-9 w-full rounded-lg border border-line bg-white px-2.5 disabled:bg-[#f4f6fa] disabled:text-muted"
            >
              {type === "vocabulary" ? <option value="csv">CSV (Excel / Bảng tính)</option> : null}
              <option value="json">JSON</option>
            </select>
          </label>
          <label className="block">
            <span className="font-semibold text-navy">Khi trùng mã</span>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as "upsert" | "insert")}
              className="mt-1 h-9 w-full rounded-lg border border-line bg-white px-2.5"
            >
              <option value="upsert">Cập nhật đè (upsert)</option>
              <option value="insert">Báo lỗi nếu trùng (insert)</option>
            </select>
          </label>
          <label className="block">
            <span className="font-semibold text-navy">Nguồn bản quyền</span>
            <select
              value={rightsStatus}
              onChange={(e) => setRightsStatus(e.target.value as RightsStatus)}
              className="mt-1 h-9 w-full rounded-lg border border-line bg-white px-2.5"
            >
              <option value="original">Tự biên soạn (original)</option>
              <option value="licensed">Có giấy phép (licensed)</option>
              <option value="reference_only">Tham khảo nội bộ</option>
            </select>
          </label>
        </div>

        {/* Mô tả cấu trúc các trường để người nhập noi theo */}
        <div className="rounded-xl border border-[#d6e3ff] bg-[#f8faff] p-4">
          <button
            type="button"
            onClick={() => setGuideOpen((v) => !v)}
            className="flex w-full items-center justify-between text-left"
          >
            <span className="inline-flex items-center gap-2 text-xs font-bold text-navy">
              <BookText className="h-4 w-4 text-primary" aria-hidden="true" />
              {activeGuide.title} ({activeGuide.fields.length} trường)
            </span>
            {guideOpen ? (
              <ChevronUp className="h-4 w-4 text-muted" />
            ) : (
              <ChevronDown className="h-4 w-4 text-muted" />
            )}
          </button>

          {guideOpen ? (
            <div className="mt-3 space-y-3">
              <ul className="list-disc space-y-1 pl-5 text-[11px] text-[#4b5b75]">
                {activeGuide.notes.map((n, i) => (
                  <li key={i}>{n}</li>
                ))}
              </ul>

              <div className="overflow-x-auto rounded-lg border border-line bg-white">
                <table className="w-full text-left text-[11px]">
                  <thead className="bg-[#f4f7fd] font-semibold text-navy">
                    <tr>
                      <th className="px-3 py-2">Tên trường / cột</th>
                      <th className="px-3 py-2">Bắt buộc</th>
                      <th className="px-3 py-2">Kiểu / Giá trị hợp lệ</th>
                      <th className="px-3 py-2">Giải thích & Ví dụ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {activeGuide.fields.map((f) => (
                      <tr key={f.name}>
                        <td className="px-3 py-2 font-mono font-semibold text-navy">
                          {f.name}
                        </td>
                        <td className="px-3 py-2">
                          {f.required ? (
                            <Badge tone="danger">Bắt buộc</Badge>
                          ) : (
                            <Badge tone="neutral">Tùy chọn</Badge>
                          )}
                        </td>
                        <td className="px-3 py-2 font-mono text-[10px] text-[#35528a]">
                          {f.format}
                        </td>
                        <td className="px-3 py-2 text-[#45546d]">
                          {f.description}
                          {f.example ? (
                            <span className="ml-1 font-mono text-[10px] text-muted">
                              (VD: {f.example})
                            </span>
                          ) : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-navy">
                    Ví dụ nội dung {effectiveFormat.toUpperCase()} hợp lệ:
                  </span>
                  <button
                    type="button"
                    onClick={() => void copySnippet()}
                    className="inline-flex items-center gap-1 rounded border border-line bg-white px-2 py-1 text-[11px] font-semibold text-navy hover:bg-[#f2f6ff]"
                  >
                    <Copy className="h-3 w-3" /> Copy mẫu
                  </button>
                </div>
                <pre className="max-h-44 overflow-auto rounded-lg border border-line bg-white p-2.5 font-mono text-[11px] text-navy">
                  {activeGuide.snippet}
                </pre>
              </div>
            </div>
          ) : null}
        </div>

        {/* Upload file hoặc dán trực tiếp */}
        <div className="rounded-xl border border-dashed border-[#c7d6f2] bg-[#f8faff] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs">
              <FileSpreadsheet className="h-5 w-5 text-primary" aria-hidden="true" />
              <div>
                <p className="font-semibold text-navy">
                  {fileName || `Chọn file .${effectiveFormat} từ máy tính hoặc dán nội dung vào ô dưới`}
                </p>
                <p className="text-[11px] text-muted">
                  Tối đa ~800 KB mỗi đợt import.
                </p>
              </div>
            </div>
            <label className="cursor-pointer rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-semibold text-navy hover:bg-[#f2f6ff]">
              <input
                type="file"
                accept=".csv,.json,text/csv,application/json"
                onChange={handleFilePick}
                className="sr-only"
              />
              Chọn file…
            </label>
          </div>
          <textarea
            rows={4}
            value={contentText}
            onChange={(e) => {
              setContentText(e.target.value);
              setPreview(null);
            }}
            placeholder={`Hoặc dán trực tiếp nội dung ${effectiveFormat.toUpperCase()} vào đây để kiểm tra…`}
            className="w-full rounded-lg border border-line bg-white p-2.5 font-mono text-[11px] text-navy focus:border-primary/50 focus:outline-none"
          />
        </div>

        <div className="flex justify-end">
          <Button onClick={() => void handlePreview()} disabled={submitting || !contentText.trim()}>
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Upload className="h-4 w-4" aria-hidden="true" />
            )}
            Bước 2: Kiểm tra & xem trước
          </Button>
        </div>
      </Card>

      {/* Bước 3: Bảng Preview */}
      {preview ? (
        <Card className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-[15px] font-bold text-navy">
                Bước 3: Kết quả kiểm tra ({preview.rows.length} dòng)
              </h3>
              <div className="mt-1 flex flex-wrap gap-2 text-xs">
                <Badge tone="success">
                  Hợp lệ: {preview.batch.summary.valid ?? 0}
                </Badge>
                <Badge tone={hasErrors ? "danger" : "neutral"}>
                  Lỗi: {preview.batch.summary.errors ?? 0}
                </Badge>
              </div>
            </div>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" onClick={() => void handleCancel()}>
                Hủy đợt này
              </Button>
              <Button
                size="sm"
                disabled={hasErrors || submitting}
                onClick={() => void handleCommit()}
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Xác nhận lưu ({preview.batch.summary.valid ?? 0} mục)
              </Button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-line">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#f6f8fd] text-[11px] font-semibold text-navy">
                <tr>
                  <th className="px-3 py-2">Dòng</th>
                  <th className="px-3 py-2">Mã định danh</th>
                  <th className="px-3 py-2">Hành động</th>
                  <th className="px-3 py-2">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {preview.rows.map((row) => (
                  <tr key={row.id}>
                    <td className="px-3 py-2 font-mono">{row.rowNumber}</td>
                    <td className="px-3 py-2 font-mono text-navy">{row.externalKey}</td>
                    <td className="px-3 py-2">
                      <Badge
                        tone={
                          row.action === "error"
                            ? "danger"
                            : row.action === "update"
                              ? "warning"
                              : "success"
                        }
                      >
                        {row.action === "insert"
                          ? "Thêm mới"
                          : row.action === "update"
                            ? "Cập nhật"
                            : "Lỗi"}
                      </Badge>
                    </td>
                    <td className="px-3 py-2">
                      {row.errors.length > 0 ? (
                        <span className="inline-flex items-start gap-1 text-danger">
                          <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                          {row.errors.join("; ")}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-success">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Hợp lệ
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {hasErrors ? (
            <p className="flex items-center gap-1.5 text-xs text-danger">
              <AlertCircle className="h-4 w-4 shrink-0" />
              Không thể lưu khi vẫn còn dòng lỗi. Hãy sửa file và tải lên lại.
            </p>
          ) : null}
        </Card>
      ) : null}

      {/* Lịch sử import */}
      {history.length > 0 ? (
        <Card className="p-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
            Lịch sử import gần đây
          </h3>
          <div className="mt-2 divide-y divide-line text-xs">
            {history.slice(0, 5).map((b) => (
              <div key={b.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <div className="flex items-center gap-2">
                  <Badge tone={b.status === "committed" ? "success" : "neutral"}>
                    {b.status}
                  </Badge>
                  <span className="font-semibold text-navy">{b.contentType}</span>
                  <span className="text-muted">· {b.lessonPublicId ?? ""}</span>
                  <span className="text-muted">
                    ({b.summary.total ?? 0} dòng)
                  </span>
                </div>
                <span className="text-[11px] text-muted">{formatRelativeTime(b.createdAt)}</span>
              </div>
            ))}
          </div>
        </Card>
      ) : null}
    </div>
  );
}
