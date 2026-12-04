import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useGame } from '../../context/GameContext';
import { useTranslation } from '../../hooks/useTranslation';
import { masteryLevel } from '../../engine/mastery';
import MasteryBadge from './MasteryBadge';

// One notice for the highest newly earned rank at a stable checkpoint.
// Never announce historic progression on resume, or block the board.
export default function MasteryNotice({ blocked }) {
    const { coreMastery, masteryRun, gameState, pendingRareDraft, gameSettings } = useGame();
    const { t } = useTranslation();
    const reduced = useReducedMotion();
    const previous = useRef(null);
    const queued = useRef(null);
    const [notice, setNotice] = useState(null);
    const runId = masteryRun?.runId;
    const coreId = masteryRun?.coreId;
    const eligible = masteryRun?.eligible === true;
    const rank = eligible ? masteryLevel(coreMastery, coreId) : 0;
    const visible = eligible && (gameState === 'playing' || gameState === 'shop') && !blocked && !pendingRareDraft;
    useEffect(() => {
        if (!eligible || previous.current?.runId !== runId) {
            previous.current = { runId, rank };
            queued.current = null;
            const timer = setTimeout(() => setNotice(null), 0);
            return () => clearTimeout(timer);
        }
        if (rank > previous.current.rank) queued.current = { coreId, rank };
        previous.current.rank = rank;
        if (gameState === 'gameover' || gameState === 'menu') {
            queued.current = null;
            const timer = setTimeout(() => setNotice(null), 0);
            return () => clearTimeout(timer);
        }
        if (visible && queued.current) {
            const timer = setTimeout(() => {
                if (!queued.current) return;
                setNotice({ ...queued.current, runId });
                queued.current = null;
            }, 0);
            return () => clearTimeout(timer);
        }
    }, [eligible, runId, coreId, rank, gameState, visible]);
    useEffect(() => {
        if (!notice) return;
        const id = setTimeout(() => setNotice(null), 2500);
        return () => clearTimeout(id);
    }, [notice]);
    const staticMotion = reduced || gameSettings?.vfxEnabled === false;
    return <AnimatePresence>{notice?.runId === runId && notice && visible && <motion.aside className="qdrop-mastery-notice" role="status" aria-live="polite"
        initial={staticMotion ? false : { opacity:0, y:-8 }} animate={{opacity:1,y:0}} exit={{opacity:0}}>
        <MasteryBadge level={notice.rank}/><div><small>{t('mastery.notice')}</small><strong>{t('core.'+notice.coreId+'.name')} — {t('mastery.rank_'+notice.rank)}</strong><span>{t('mastery.reward_waiting')}</span></div>
    </motion.aside>}</AnimatePresence>;
}
