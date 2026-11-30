import { useEffect } from 'react';
import { GRID_SIZE } from '../utils/constants';

/**
 * Registers desktop keyboard shortcuts during active gameplay.
 */
export function useKeyboardControls({
    enabled,
    selectedCol,
    setSelectedCol,
    onDrop,
    onReserve,
    onToggleLaser,
    onToggleJoker,
    onEscape,
}) {
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') {
                onEscape();
                return;
            }
            if (!enabled) return;

            const tag = e.target?.tagName;
            if (tag === 'INPUT' || tag === 'TEXTAREA' || e.target?.isContentEditable || e.target?.closest?.('[role="dialog"]')) return;

            if (e.key >= '1' && e.key <= String(GRID_SIZE)) {
                e.preventDefault();
                const col = Number(e.key) - 1;
                setSelectedCol(col);
                onDrop(col);
                return;
            }

            if (e.key === 'ArrowLeft') {
                e.preventDefault();
                setSelectedCol((prev) => (prev === null ? 2 : (prev - 1 + GRID_SIZE) % GRID_SIZE));
                return;
            }

            if (e.key === 'ArrowRight') {
                e.preventDefault();
                setSelectedCol((prev) => (prev === null ? 2 : (prev + 1) % GRID_SIZE));
                return;
            }

            if (e.key === 'ArrowDown' || e.key === ' ' || e.key === 'Enter') {
                if (e.target?.tagName === 'BUTTON' && (e.key === ' ' || e.key === 'Enter')) return;
                e.preventDefault();
                onDrop(selectedCol ?? 2);
                return;
            }

            const lower = e.key.toLowerCase();
            if (lower === 'r' || lower === 'h') {
                e.preventDefault();
                onReserve();
            } else if (lower === 'q') {
                e.preventDefault();
                onToggleLaser();
            } else if (lower === 'e') {
                e.preventDefault();
                onToggleJoker();
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [enabled, selectedCol, setSelectedCol, onDrop, onReserve, onToggleLaser, onToggleJoker, onEscape]);
}
