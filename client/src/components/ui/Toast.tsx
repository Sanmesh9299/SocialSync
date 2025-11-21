import { Toast as ToastType } from '../../hooks/use-toast';
import { X } from 'lucide-react';

interface ToastProps {
  toast: ToastType;
  onRemove: (id: string) => void;
}

export function Toast({ toast, onRemove }: ToastProps) {
  return (
    <div
      className={`fixed bottom-4 right-4 rounded-lg px-6 py-4 shadow-lg flex items-center gap-4 min-w-[300px] max-w-md z-50 ${
        toast.type === 'success'
          ? 'bg-green-500 text-white'
          : toast.type === 'error'
          ? 'bg-red-500 text-white'
          : 'bg-blue-500 text-white'
      }`}
      role="alert"
    >
      <p className="flex-1">{toast.message}</p>
      <button
        onClick={() => onRemove(toast.id)}
        className="hover:opacity-80 transition-opacity"
        aria-label="Close toast"
      >
        <X size={20} />
      </button>
    </div>
  );
}










