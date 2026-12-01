import { useEffect } from 'react';

// Buying an upgrade can disable the focused button and move keyboard focus to the document.
export function useDialogEscape(onClose) {
    useEffect(() => {
        if (!onClose) return;
        function closeOnEscape(event) {
            if (event.key !== 'Escape') return;
            event.stopPropagation();
            onClose();
        }
        document.addEventListener('keydown', closeOnEscape, true);
        return () => document.removeEventListener('keydown', closeOnEscape, true);
    }, [onClose]);
}
