"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { useWorkspace } from "./provider";
import styles from "./dialog.module.css";

export function Dialog({ title, onClose, sheet, children }: {
  title: string;
  onClose: () => void;
  sheet?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const { reducedMotion } = useWorkspace();
  const id = useId();
  function dismiss() {
    const dialog = ref.current!;
    if (reducedMotion) return onClose();
    if (dialog.dataset.closing) return;
    dialog.dataset.closing = "true";
    const animation = dialog.animate(
      { opacity: [1, 0], transform: ["none", sheet ? "translateX(24px)" : "translateY(5px)"] },
      { duration: 125, easing: "ease-out" },
    );
    animation.onfinish = () => {
      delete dialog.dataset.closing;
      if (ref.current === dialog) onClose();
    };
  }
  useEffect(() => {
    const dialog = ref.current!;
    const previous = document.activeElement;
    dialog.showModal();
    dialog.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    return () => {
      dialog.close();
      const target = previous instanceof HTMLElement && previous !== document.body &&
        previous.isConnected && !previous.matches(":disabled") ? previous : document.getElementById("workspace");
      target?.focus({ preventScroll: true });
    };
  }, []);

  return (
    <dialog ref={ref} aria-labelledby={id} className={styles.dialog} data-sheet={sheet}
      onCancel={(event) => { event.preventDefault(); event.stopPropagation(); dismiss(); }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const box = event.currentTarget.getBoundingClientRect();
        if (event.clientX < box.left || event.clientX > box.right ||
          event.clientY < box.top || event.clientY > box.bottom) dismiss();
      }}>
      <div className={styles.title}>
        <h2 className="ws-heading" id={id}>{title}</h2>
        <button type="button" className="ws-icon" aria-label="Close" onClick={dismiss}>
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
