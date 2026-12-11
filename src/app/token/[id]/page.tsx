"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { TokenDetailView, TokenDetailData } from "@/components/TokenDetailView";

interface TokenDetailResponse extends TokenDetailData {
  error?: string;
}

export default function TokenDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [data, setData] = useState<TokenDetailResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- resetting state before refetching for a new id/address
    setData(null);
    setError(null);
    fetch(`/api/tokens/${id}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.error) setError(d.error);
        else setData(d);
      })
      .catch((e) => setError(String(e)));
  }, [id]);

  return (
    <div className="mx-auto max-w-3xl px-5 py-10">
      <Link
        href="/"
        className="mb-6 inline-flex items-center gap-1.5 text-xs font-medium text-[var(--muted)] hover:text-[var(--accent)]"
      >
        ← Back
      </Link>

      {error && <p className="text-sm text-rose-400">Token not found.</p>}
      {!data && !error && <p className="text-sm text-[var(--muted)]">Loading…</p>}
      {data && <TokenDetailView data={data} />}
    </div>
  );
}
