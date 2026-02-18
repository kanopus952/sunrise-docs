"use client";

import { useState } from "react";
import { Search } from "lucide-react";

type SearchItem = {
  pageId: number;
  path: string;
  title: string;
  snippet: string;
};

export function SearchBox() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchItem[]>([]);
  const [loading, setLoading] = useState(false);

  async function runSearch(value: string) {
    const q = value.trim();
    setQuery(value);

    if (!q) {
      setResults([]);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
      if (!res.ok) {
        setResults([]);
        return;
      }

      const data = (await res.json()) as { items: SearchItem[] };
      setResults(data.items ?? []);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative w-full max-w-xl">
      <div className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/70 px-3 py-2">
        <Search className="h-4 w-4 text-slate-400" />
        <input
          value={query}
          onChange={(event) => void runSearch(event.target.value)}
          placeholder="Поиск по документации"
          className="w-full bg-transparent text-sm text-white outline-none"
        />
      </div>

      {query && (
        <div className="search-results absolute left-0 right-0 z-20 mt-2 max-h-72 overflow-auto rounded-xl border border-slate-700 bg-slate-950/95 p-2 shadow-2xl">
          {loading && <p className="p-2 text-xs text-slate-400">Идет поиск...</p>}

          {!loading && results.length === 0 && (
            <p className="p-2 text-xs text-slate-400">Совпадений не найдено.</p>
          )}

          {results.map((result) => (
            <a
              key={result.pageId}
              href={result.path}
              className="block rounded-lg p-2 hover:bg-slate-800/70"
            >
              <p className="text-sm font-semibold text-slate-100">{result.title}</p>
              <p
                className="mt-1 text-xs text-slate-300"
                dangerouslySetInnerHTML={{ __html: result.snippet }}
              />
              <p className="mt-1 text-xs text-amber-300">{result.path}</p>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}