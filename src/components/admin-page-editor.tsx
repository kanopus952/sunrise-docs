"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

type RevisionRow = {
  id: number;
  format: "html" | "html_css" | "markdown" | "mediawiki";
  status: "draft" | "published";
  editedAt: string;
  comment: string | null;
  editorName: string | null;
};

type EditorData = {
  id?: number;
  path: string;
  locale: string;
  title: string;
  seoTitle: string;
  seoDescription: string;
  format: "html" | "html_css" | "markdown" | "mediawiki";
  sourceRaw: string;
  status: "draft" | "published";
};

type Props = {
  mode: "create" | "edit";
  data?: EditorData;
  revisions?: RevisionRow[];
};

type FormValues = EditorData & {
  comment: string;
  slashCommand: string;
};

const slashMap: Record<string, FormValues["format"]> = {
  "/html": "html",
  "/html-css": "html_css",
  "/markdown": "markdown",
  "/mediawiki": "mediawiki"
};

export function AdminPageEditor({ mode, data, revisions = [] }: Props) {
  const router = useRouter();
  const [previewHtml, setPreviewHtml] = useState("");
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [saving, setSaving] = useState(false);

  const defaultValues = useMemo<FormValues>(
    () => ({
      id: data?.id,
      path: data?.path ?? "/development/new-page",
      locale: data?.locale ?? "ru",
      title: data?.title ?? "",
      seoTitle: data?.seoTitle ?? "",
      seoDescription: data?.seoDescription ?? "",
      format: data?.format ?? "markdown",
      sourceRaw: data?.sourceRaw ?? "",
      status: data?.status ?? "draft",
      comment: "",
      slashCommand: "/markdown"
    }),
    [data]
  );

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    getValues,
    formState: { errors }
  } = useForm<FormValues>({ defaultValues });

  async function onPreview() {
    setLoadingPreview(true);
    try {
      const payload = {
        format: getValues("format"),
        sourceRaw: getValues("sourceRaw")
      };

      const response = await fetch("/api/admin/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        toast.error("Не удалось построить предпросмотр");
        return;
      }

      const result = (await response.json()) as { renderedHtml: string };
      setPreviewHtml(result.renderedHtml);
      toast.success("Предпросмотр обновлен");
    } finally {
      setLoadingPreview(false);
    }
  }

  async function onSubmit(values: FormValues) {
    setSaving(true);
    try {
      const endpoint = mode === "create" ? "/api/admin/pages" : `/api/admin/pages/${values.id}`;
      const method = mode === "create" ? "POST" : "PATCH";

      const response = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          path: values.path,
          locale: values.locale,
          title: values.title,
          seoTitle: values.seoTitle,
          seoDescription: values.seoDescription,
          format: values.format,
          sourceRaw: values.sourceRaw,
          status: values.status,
          comment: values.comment
        })
      });

      if (!response.ok) {
        const payload = await response.json().catch(() => ({ error: "Ошибка сохранения" }));
        toast.error(payload.error ?? "Ошибка сохранения");
        return;
      }

      const result = (await response.json()) as { pageId: number };
      toast.success("Сохранено");

      if (mode === "create") {
        router.push(`/admin/pages/${result.pageId}`);
      }

      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function onPublish() {
    const pageId = getValues("id");
    if (!pageId) {
      toast.error("Сначала сохраните страницу");
      return;
    }

    const response = await fetch(`/api/admin/pages/${pageId}/publish`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({})
    });

    if (!response.ok) {
      toast.error("Публикация не выполнена");
      return;
    }

    toast.success("Опубликовано");
    router.refresh();
  }

  async function onDelete() {
    const pageId = getValues("id");
    if (!pageId) {
      return;
    }

    if (!confirm("Удалить страницу? Действие необратимо.")) {
      return;
    }

    const response = await fetch(`/api/admin/pages/${pageId}`, {
      method: "DELETE"
    });

    if (!response.ok) {
      toast.error("Удаление не выполнено");
      return;
    }

    toast.success("Страница удалена");
    router.push("/admin/pages");
    router.refresh();
  }

  function applySlash() {
    const cmd = getValues("slashCommand").trim().toLowerCase();
    const format = slashMap[cmd];
    if (!format) {
      toast.error("Доступно: /html, /html-css, /markdown, /mediawiki");
      return;
    }

    setValue("format", format);
    toast.success(`Формат переключен на ${format}`);
  }

  return (
    <div className="space-y-4">
      <form className="space-y-4" onSubmit={handleSubmit((values) => void onSubmit(values))}>
        <div className="grid gap-4 md:grid-cols-2">
          <label className="field">
            <span>Path</span>
            <input
              {...register("path", { required: "Path обязателен" })}
              placeholder="/development/start-here"
            />
            {errors.path && <span className="text-xs text-red-300">{errors.path.message}</span>}
          </label>

          <label className="field">
            <span>Язык</span>
            <select {...register("locale", { required: true })}>
              <option value="ru">Русский</option>
              <option value="en">English</option>
              <option value="uk">Українська</option>
              <option value="de">Deutsch</option>
              <option value="fr">Francais</option>
            </select>
          </label>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <label className="field">
            <span>Заголовок</span>
            <input {...register("title", { required: "Заголовок обязателен" })} />
          </label>

          <label className="field">
            <span>Формат контента</span>
            <select {...register("format")}> 
              <option value="html">HTML</option>
              <option value="html_css">CSS-styled HTML</option>
              <option value="markdown">Markdown</option>
              <option value="mediawiki">MediaWiki</option>
            </select>
          </label>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <label className="field">
            <span>SEO Title</span>
            <input {...register("seoTitle")} />
          </label>

          <label className="field">
            <span>Status</span>
            <select {...register("status")}> 
              <option value="draft">Draft</option>
              <option value="published">Published</option>
            </select>
          </label>
        </div>

        <label className="field">
          <span>SEO Description</span>
          <input {...register("seoDescription")} />
        </label>

        <div className="field">
          <span>Slash выбор формата</span>
          <div className="flex flex-wrap gap-2">
            <input {...register("slashCommand")} className="min-w-56 flex-1" />
            <button type="button" className="btn" onClick={applySlash}>
              Применить
            </button>
          </div>
        </div>

        <label className="field">
          <span>Контент</span>
          <textarea {...register("sourceRaw", { required: "Контент обязателен" })} />
        </label>

        <label className="field">
          <span>Комментарий к ревизии</span>
          <input {...register("comment")} placeholder="Например: исправлен broken link" />
        </label>

        <div className="flex flex-wrap gap-2">
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "Сохранение..." : "Сохранить"}
          </button>
          <button type="button" className="btn" onClick={() => void onPreview()} disabled={loadingPreview}>
            {loadingPreview ? "Предпросмотр..." : "Предпросмотр"}
          </button>
          {mode === "edit" && (
            <button type="button" className="btn" onClick={() => void onPublish()}>
              Publish
            </button>
          )}
          {mode === "edit" && (
            <button type="button" className="btn btn-danger" onClick={() => void onDelete()}>
              Удалить
            </button>
          )}
        </div>
      </form>

      {previewHtml && (
        <section className="docs-card">
          <div className="border-b border-slate-700 px-4 py-2 text-sm font-semibold">Preview</div>
          <div className="docs-content" dangerouslySetInnerHTML={{ __html: previewHtml }} />
        </section>
      )}

      {mode === "edit" && revisions.length > 0 && (
        <section className="docs-card p-4">
          <h3 className="mb-2 text-base font-semibold">История изменений</h3>
          <div className="space-y-2">
            {revisions.map((revision) => (
              <div key={revision.id} className="rounded-lg border border-slate-700 p-3 text-sm">
                <div className="flex flex-wrap items-center gap-2 text-slate-200">
                  <span>#{revision.id}</span>
                  <span>{revision.status}</span>
                  <span>{revision.format}</span>
                  <span>{new Date(revision.editedAt).toLocaleString("ru-RU")}</span>
                </div>
                <div className="mt-1 text-xs text-slate-400">
                  Автор: {revision.editorName ?? "unknown"}
                  {revision.comment ? ` | ${revision.comment}` : ""}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="docs-card p-4">
        <h3 className="mb-1 text-sm font-semibold">Подсказка</h3>
        <p className="text-sm text-slate-300">
          Используйте <code>/html</code>, <code>/html-css</code>, <code>/markdown</code>, <code>/mediawiki</code> в
          slash-поле для быстрого переключения формата.
        </p>
      </section>

      <section className="docs-card p-4">
        <h3 className="mb-1 text-sm font-semibold">Текущий формат</h3>
        <p className="text-sm text-slate-300">{watch("format")}</p>
      </section>
    </div>
  );
}