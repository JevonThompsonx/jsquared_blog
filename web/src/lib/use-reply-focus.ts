import { useEffect, useRef } from "react";

/**
 * Focus management for an inline reply box: focus the textarea when it opens
 * and return focus to the button that opened it when it closes (Cancel, or
 * after a reply is posted). Refs are attached by the caller.
 */
export function useReplyFocus(isOpen: boolean) {
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const fieldRef = useRef<HTMLTextAreaElement | null>(null);
  const wasOpen = useRef(false);

  useEffect(() => {
    if (isOpen) {
      wasOpen.current = true;
      fieldRef.current?.focus();
      return;
    }

    if (wasOpen.current) {
      wasOpen.current = false;
      triggerRef.current?.focus();
    }
  }, [isOpen]);

  return { triggerRef, fieldRef };
}
