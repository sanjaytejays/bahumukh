"use client";

import React, { useMemo } from "react";
import DOMPurify from "isomorphic-dompurify";
import type { ContentFormat } from "@/lib/types";
import { MarkdownRenderer } from "./MarkdownRenderer";

interface RichContentRendererProps {
  content: string;
  format?: ContentFormat;
}

export function RichContentRenderer({ content, format = "html" }: RichContentRendererProps) {
  const sanitized = useMemo(() => {
    if (format === "markdown") return "";
    return DOMPurify.sanitize(content || "", {
      ALLOWED_TAGS: [
        "p", "br", "h1", "h2", "h3", "h4", "strong", "em", "u", "s", "mark",
        "blockquote", "ul", "ol", "li", "code", "pre", "a", "img", "hr",
        "table", "thead", "tbody", "tr", "th", "td",
      ],
      ALLOWED_ATTR: ["href", "target", "rel", "src", "alt", "title", "class"],
      ALLOW_DATA_ATTR: false,
    });
  }, [content, format]);

  if (format === "markdown") {
    return <MarkdownRenderer content={content} />;
  }

  return (
    <div
      className="prose-editorial"
      dangerouslySetInnerHTML={{ __html: sanitized }}
    />
  );
}
