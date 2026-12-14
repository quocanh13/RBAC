import type { ToastInfo } from "../types";
import { Icon } from "./Icon";

interface ToastProps {
  toast: ToastInfo;
  onClose: () => void;
}

export function Toast({ toast, onClose }: ToastProps) {
  const isSuccess = toast.type === "success";

  return (
    <div
      className={`toast toast-${toast.type}`}
      role="status"
      aria-live="polite"
    >
      <Icon name={isSuccess ? "checkCircle" : "alertCircle"} size={20} />
      <span className="toast-text">{toast.text}</span>
      <button
        type="button"
        className="toast-close"
        onClick={onClose}
        aria-label="Đóng thông báo"
      >
        <Icon name="close" size={15} />
      </button>
    </div>
  );
}
