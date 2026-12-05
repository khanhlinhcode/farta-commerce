import type {
  AiCitation,
  AiOutfitItem,
  AiProductReference,
} from "@farta/types";
import Link from "next/link";
import { useEffect, useRef } from "react";

import { AiProductResults } from "./ai-product-results";

export type AiUiMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  products?: readonly AiProductReference[];
  citations?: readonly AiCitation[];
  outfit?: readonly AiOutfitItem[];
  error?: boolean;
  verified?: boolean;
};

export function AiMessageList({
  messages,
  onProductNavigate,
}: {
  messages: readonly AiUiMessage[];
  onProductNavigate: () => void;
}) {
  const listRef = useRef<HTMLDivElement>(null);
  // Keep the start of the newest message in view, even when it is a long look.
  useEffect(() => {
    const list = listRef.current;
    const newest = list?.lastElementChild;
    if (list && newest instanceof HTMLElement) {
      list.scrollTop = newest.offsetTop - list.offsetTop;
    }
  }, [messages.length]);

  return (
    <div
      ref={listRef}
      className="ai-message-list"
      aria-live="polite"
      aria-relevant="additions"
    >
      {messages.map((message) => (
        <div
          className={`ai-message ai-message--${message.role}${message.error ? " is-error" : ""}`}
          key={message.id}
        >
          {message.verified && (
            <span className="ai-message__source">
              Trợ lý FARTA · dữ liệu đã xác minh
            </span>
          )}
          <p>{message.text}</p>
          <AiProductResults
            products={message.products ?? []}
            outfit={message.outfit}
            onNavigate={onProductNavigate}
          />
          {(message.citations?.length ?? 0) > 0 && (
            <ul className="ai-message__citations" aria-label="Nguồn tham khảo">
              {message.citations?.map((citation) => (
                <li key={citation.citationId}>
                  <Link
                    href={citation.canonicalPath}
                    onClick={onProductNavigate}
                  >
                    {citation.title}
                  </Link>
                  <p>{citation.excerpt}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      ))}
    </div>
  );
}
