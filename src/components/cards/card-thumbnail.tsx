import { useQuery } from "@tanstack/react-query";
import { ImageOff } from "lucide-react";
import { useEffect, useState } from "react";

import { cn } from "@/lib/cn";
import { cardSvgRequest, templatePreviewRequest } from "@/lib/queries";

/**
 * Renders an authenticated SVG response as an image. SVGs are fetched as blobs
 * because the API requires a bearer token, which a plain <img src> cannot send.
 */
function SvgPreview({
  queryKey,
  request,
  alt,
  className,
}: {
  queryKey: unknown[];
  request: () => Promise<Blob>;
  alt: string;
  className?: string;
}) {
  const query = useQuery({
    queryKey,
    queryFn: request,
    staleTime: 10 * 60_000,
  });
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!query.data) {
      setUrl(null);
      return;
    }

    const next = URL.createObjectURL(query.data);

    setUrl(next);

    return () => URL.revokeObjectURL(next);
  }, [query.data]);

  if (query.isError) {
    return (
      <div
        className={cn(
          "flex flex-col items-center justify-center gap-1 rounded-lg bg-slate-100 text-xs text-slate-400",
          className,
        )}
      >
        <ImageOff className="h-4 w-4" />
        No preview
      </div>
    );
  }

  if (!url) {
    return (
      <div
        className={cn(
          "animate-pulse rounded-lg bg-slate-200",
          className,
        )}
      />
    );
  }

  return (
    <img
      src={url}
      alt={alt}
      className={cn("rounded-lg object-contain", className)}
    />
  );
}

export function CardThumbnail({
  cardId,
  side = "front",
  alt,
  className,
}: {
  cardId: number;
  side?: "front" | "back";
  alt: string;
  className?: string;
}) {
  return (
    <SvgPreview
      queryKey={["cards", "render", cardId, side]}
      request={() => cardSvgRequest(cardId, side).then((response) => response.data)}
      alt={alt}
      className={className}
    />
  );
}

export function TemplateThumbnail({
  templateId,
  versionId,
  side = "front",
  alt,
  className,
}: {
  templateId: number;
  versionId?: number;
  side?: "front" | "back";
  alt: string;
  className?: string;
}) {
  return (
    <SvgPreview
      queryKey={["templates", "preview", templateId, versionId ?? 0, side]}
      request={() =>
        templatePreviewRequest(templateId, { side, versionId }).then(
          (response) => response.data,
        )
      }
      alt={alt}
      className={className}
    />
  );
}
