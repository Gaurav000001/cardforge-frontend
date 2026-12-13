import { useEffect, useState } from "react";

import { api } from "./api";
import { cn } from "./cn";
import { initials } from "./format";

/**
 * Attachment downloads require the bearer token, so images cannot be used as a
 * plain <img src="/api/attachments/1">. Blobs are cached per attachment id.
 */
const objectUrlCache = new Map<number, Promise<string>>();

export function getAttachmentObjectUrl(id: number): Promise<string> {
  const cached = objectUrlCache.get(id);

  if (cached) {
    return cached;
  }

  const request = api
    .get<Blob>(`/attachments/${id}`, { responseType: "blob" })
    .then((response) => URL.createObjectURL(response.data));

  objectUrlCache.set(id, request);

  request.catch(() => objectUrlCache.delete(id));

  return request;
}

export function AuthenticatedImage({
  attachmentId,
  alt,
  className,
}: {
  attachmentId: number;
  alt: string;
  className?: string;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;

    setUrl(null);
    setFailed(false);

    getAttachmentObjectUrl(attachmentId)
      .then((value) => {
        if (active) {
          setUrl(value);
        }
      })
      .catch(() => {
        if (active) {
          setFailed(true);
        }
      });

    return () => {
      active = false;
    };
  }, [attachmentId]);

  if (failed) {
    return null;
  }

  if (!url) {
    return <div className={cn("animate-pulse bg-slate-200", className)} />;
  }

  return <img src={url} alt={alt} className={className} />;
}

export function PersonAvatar({
  name,
  attachmentId,
  className,
}: {
  name: string;
  attachmentId?: number | null;
  className?: string;
}) {
  const classes = cn(
    "flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-indigo-100 text-xs font-semibold text-indigo-700",
    className ?? "h-9 w-9",
  );

  if (attachmentId) {
    return (
      <div className={classes}>
        <AuthenticatedImage
          attachmentId={attachmentId}
          alt={name}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  return <div className={classes}>{initials(name) || "?"}</div>;
}
