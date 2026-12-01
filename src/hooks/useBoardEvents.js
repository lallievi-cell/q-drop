import { useCallback, useEffect, useRef, useState } from 'react';
import { appendBoardBurst } from '../engine/boardFeedback';

// Physics can produce a score, wall damage and loot in the same step. Publish
// them together so the renderer can show one receipt for that step.
export function useBoardEvents() {
    const [bursts, setBursts] = useState([]);
    const sequence = useRef(0);
    const pending = useRef(null);

    const emit = useCallback((c, r, key, values = {}) => {
        if (!pending.current) {
            const started = performance.now();
            const burst = { id: ++sequence.current, events: [], started, expires: started + 1500 };
            pending.current = burst;
            queueMicrotask(() => {
                if (pending.current !== burst) return;
                pending.current = null;
                setBursts(previous => appendBoardBurst(previous, burst));
            });
        }
        pending.current.events.push({ c, r, key, values });
    }, []);

    useEffect(() => {
        if (!bursts.length) return;
        const timer = setTimeout(() => {
            const now = performance.now();
            setBursts(previous => previous.filter(burst => burst.expires > now));
        }, Math.max(0, bursts[0].expires - performance.now()) + 1);
        return () => clearTimeout(timer);
    }, [bursts]);

    useEffect(() => () => { pending.current = null; }, []);
    const clear = useCallback(() => {
        pending.current = null;
        setBursts([]);
    }, []);

    return { boardEvents: bursts, emitBoardEvent: emit, clearBoardEvents: clear };
}
