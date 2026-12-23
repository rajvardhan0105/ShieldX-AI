import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

export interface ToastItem {
  id: string;
  type: "success" | "error" | "info";
  message: string;
}

export const ToastContainer: React.FC<{
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}> = ({ toasts, onDismiss }) => (
  <div className="fixed bottom-4 right-4 z-50 flex max-w-sm flex-col gap-2">
    <AnimatePresence>
      {toasts.map((t) => {
        const cfg =
          t.type === "success"
            ? { icon: CheckCircle2, color: "border-[#16D9A0]/50 text-[#16D9A0]" }
            : t.type === "error"
            ? { icon: AlertCircle, color: "border-[#FF4567]/50 text-[#FF4567]" }
            : { icon: Info, color: "border-[#00E5FF]/50 text-[#00E5FF]" };
        const Icon = cfg.icon;
        return (
          <motion.div
            key={t.id}
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.96 }}
            className={`glass-panel-glow flex items-center gap-3 rounded-xl border px-4 py-3 text-sm ${cfg.color}`}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span className="flex-1 text-xs font-medium text-[#F4F7FF]">{t.message}</span>
            <button
              onClick={() => onDismiss(t.id)}
              className="rounded p-0.5 text-[#9BAAC5] hover:text-white"
              aria-label="Close notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </motion.div>
        );
      })}
    </AnimatePresence>
  </div>
);
