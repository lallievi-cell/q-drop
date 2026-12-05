import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Copy, Check, Calendar, Hash, Gem, RotateCcw } from 'lucide-react';
import { useGame } from '../../context/GameContext';
import { useTranslation } from '../../hooks/useTranslation';
import { encodeRunShare } from '../../engine/runShare';
import { sectorForPhase,themeForPhase } from '../../engine/atlasCatalog';
import { encodeExpeditionShare } from '../../engine/expeditionShare';
import { getConfiguration } from '../../engine/coreConfigurations';
import { MASTERY_RULES, masteryLevel } from '../../engine/mastery';

const GameOver = ({ onRestart }) => {
    const {
        score, phase, quantumFragments, runFragmentsEarned, maxBlockReached, sessionStats,
        gameOverReason, runSeed, isDailyRun, setGameState, masteryRun, coreMastery,runLoadout,runRoute,
    } = useGame();
    const { t, lang } = useTranslation();
    const [copiedSeed, setCopiedSeed] = useState(false);
    const numberFormat = new Intl.NumberFormat(lang === 'en' ? 'en' : 'it');
    const config=getConfiguration(runLoadout?.configurationId);
    const SeedIcon = isDailyRun ? Calendar : Hash;
    const rule = masteryRun?.eligible ? MASTERY_RULES[masteryRun.coreId] : null;
    const rank = rule ? masteryLevel(coreMastery, masteryRun.coreId) : 0;
    const record = rule ? coreMastery.cores[masteryRun.coreId] : null;
    const pending = rule ? rank - (record?.claimedRewards.length || 0) : 0;
    const current = rule ? record?.lifetime?.[rule.metric] || 0 : 0;
    const prior = rule ? Math.max(0, current - masteryRun.totals[rule.metric]) : 0;

    const shareCode=runRoute?.mode==='expedition'?encodeExpeditionShare(runSeed,runLoadout,'expedition'):encodeRunShare(runSeed,runLoadout);
    const handleCopySeed = async () => {
        if (!runSeed || !navigator.clipboard) return;
        try {
            await navigator.clipboard.writeText(isDailyRun?runSeed:shareCode||runSeed);
            setCopiedSeed(true);
        } catch {
            setCopiedSeed(false);
        }
    };

    return (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="qdrop-overlay qdrop-result-overlay">
            <motion.section initial={{ y: 8 }} animate={{ y: 0 }} className="qdrop-dialog qdrop-result" role="dialog" aria-modal="true" aria-labelledby="qdrop-result-title">
                <header className="qdrop-result-header">
                    <p className="qdrop-phase">{t('ui.phase')} {phase}</p>
                    <h2 id="qdrop-result-title">{t('gameover.title')}</h2>
                    {config&&<p>{t('config.active')}: {t('config.'+config.name+'.name')}</p>}
                    <p>{t(gameOverReason === 'grid' ? 'gameover.reason_grid' : 'gameover.reason_moves')}</p>
                </header>

                <div className="qdrop-result-score">
                    <span className="qdrop-label">{t('gameover.total_score')}</span>
                    <strong className="qdrop-number">{numberFormat.format(score)}</strong>
                </div>
                <dl className="qdrop-result-metrics">
                    <div><dt>{t('gameover.max_block')}</dt><dd className="qdrop-number">{maxBlockReached}</dd></div>
                    <div><dt>{t('gameover.max_combo')}</dt><dd className="qdrop-number">×{sessionStats?.maxComboReached || 0}</dd></div>
                    <div>
                        <dt>{t('gameover.fragments')}</dt>
                        <dd className="qdrop-number"><Gem size={16} aria-hidden="true" />{quantumFragments}{runFragmentsEarned > 0 && <small>+{runFragmentsEarned}</small>}</dd>
                    </div>
                </dl>

                {rule && <div className="qdrop-mastery-result"><strong>{t('mastery.title')} — {t('core.'+masteryRun.coreId+'.name')}</strong><span>{t('mastery.metric.'+rule.metric)} +{masteryRun.totals[rule.metric]} · {t('mastery.rank_'+rank)}</span><span>{Math.min(prior,rule.target)}/{rule.target} → {Math.min(current,rule.target)}/{rule.target}</span>{rank > masteryRun.startLevel && <small>{t('mastery.notice')}</small>}{pending > 0 && <small>{t('archive.ready')}: {pending}</small>}</div>}

                {runRoute?.mode==='expedition'&&<section className="atlas-recap" aria-label={t('atlas.history')}>
                    <div className="atlas-recap-title"><strong>{t('atlas.history')}</strong><span>{t(sectorForPhase(phase)>4?'atlas.sector.deep':'atlas.sector.'+themeForPhase(phase))}</span></div>
                    <ol>{[...runRoute.history,runRoute.activeNode].filter((n,i,a)=>i===0||n.id!==a[i-1].id).map(n=><li key={n.id} data-completed={runRoute.history.some(h=>h.id===n.id)}><span>{n.p}</span><b>{n.anomalyId?t('anomaly.'+n.anomalyId+'.short'):t('atlas.route.'+n.type+'.name')}</b><small>{runRoute.history.some(h=>h.id===n.id)?(n.spec.routeGold>0?'+':'')+n.spec.routeGold:t('atlas.status.failed')}</small></li>)}</ol>
                </section>}
                {runSeed && (
                    <div className="qdrop-result-seed">
                        <SeedIcon size={17} aria-hidden="true" />
                        <div>
                            <span className="qdrop-label">{t(isDailyRun ? 'gameover.daily_badge' : 'gameover.seed_label')}</span>
                            <span className="qdrop-number">{runSeed}</span>
                        </div>
                        <button type="button" onClick={handleCopySeed} className="qdrop-button qdrop-icon-button"
                            aria-label={t(copiedSeed ? 'gameover.copied' : 'gameover.copy')} title={t(copiedSeed ? 'gameover.copied' : 'gameover.copy')}>
                            {copiedSeed ? <Check size={17} aria-hidden="true" /> : <Copy size={17} aria-hidden="true" />}
                        </button>
                    </div>
                )}

                <div className="qdrop-result-actions">
                    <button type="button" autoFocus className="qdrop-button qdrop-button-primary"
                        onClick={() => onRestart({ seed: isDailyRun?runSeed:shareCode||runSeed||undefined, isDaily: isDailyRun })}>
                        <RotateCcw size={17} aria-hidden="true" />{t(runSeed ? 'gameover.retry_seed' : 'gameover.retry')}
                    </button>
                    {runSeed && <button type="button" className="qdrop-button" onClick={() => onRestart()}>{t('gameover.retry')}</button>}
                    <button type="button" className="qdrop-button qdrop-quiet-button" onClick={() => setGameState('menu')}>
                        <ArrowLeft size={17} aria-hidden="true" />{t('gameover.back')}
                    </button>
                </div>
            </motion.section>
        </motion.div>
    );
};

export default GameOver;
