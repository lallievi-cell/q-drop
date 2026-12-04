import { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Gem, Check, Lock } from 'lucide-react';
import { useGame } from '../../context/GameContext';
import { CORES_DB } from '../../utils/constants';
import { MASTERY_RULES, MASTERY_REWARDS, masteryLevel } from '../../engine/mastery';
import { useTranslation } from '../../hooks/useTranslation';
import { useDialogEscape } from '../../hooks/useDialogEscape';
import { EntityVisual } from './EntitySvgArtwork';
import PanelHeader from './PanelHeader';
import MasteryBadge from './MasteryBadge';
import CoreConfigurations from './CoreConfigurations';

const roman = ['0', 'I', 'II', 'III'];
export default function CoreMastery({ initialCore, onClose }) {
    const { coreMastery, claimMastery, quantumFragments, unlockedCores, sfx } = useGame();
    const { t } = useTranslation();
    const [coreId, setCoreId] = useState(initialCore);
    const [receipt, setReceipt] = useState(null);
    const [tab,setTab]=useState('mastery');
    const reduced = useReducedMotion();
    useDialogEscape(onClose);
    const core = CORES_DB.find(c => c.id === coreId);
    const rule = MASTERY_RULES[coreId];
    const record = coreMastery.cores[coreId];
    const level = masteryLevel(coreMastery, coreId);
    const unlocked = unlockedCores.includes(coreId);
    const lifetime = record?.lifetime?.[rule.metric] || 0;
    const rank = t('mastery.rank_' + level);
    const progress = [Math.min(record?.bestPhase || 0, 3), Math.min(lifetime, rule.target), Number(record?.tier3 === true)];
    const targets = [3, rule.target, 1];
    const confirmed = receipt && coreMastery.cores[receipt.coreId]?.claimedRewards.includes(receipt.tier);
    return <motion.div className="qdrop-overlay" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} onClick={onClose}>
        <motion.section className="qdrop-dialog qdrop-tall-panel qdrop-mastery-panel" role="dialog" aria-modal="true" aria-labelledby="mastery-title"
            initial={reduced ? false : {y:16,opacity:0}} animate={{y:0,opacity:1}} exit={{opacity:0}} onClick={event => event.stopPropagation()}>
            <PanelHeader id="mastery-title" title={t('mastery.title')} subtitle={t('mastery.subtitle')} onClose={onClose}/>
            <div className="qdrop-terminal-balance">
                <select aria-label={t('main.core_selector')} value={coreId} onChange={event => { setCoreId(event.target.value); setReceipt(null); }}>
                    {CORES_DB.map(c => <option key={c.id} value={c.id}>{t('core.'+c.id+'.name', c.name)}</option>)}
                </select>
                <div className="qdrop-terminal-funds"><span>{t('gameover.fragments')}</span><strong><Gem size={17}/>{quantumFragments.toLocaleString()}</strong></div>
            </div>
            <div className="qdrop-config-tabs" role="group" aria-label={t('mastery.title')}>
                <button type="button" className="qdrop-button" aria-pressed={tab==='mastery'} onClick={()=>setTab('mastery')}>{t('mastery.title')}</button>
                <button type="button" className="qdrop-button" aria-pressed={tab==='config'} onClick={()=>setTab('config')}>{t('config.tab')}</button>
            </div>
            <div className="qdrop-mastery-body" key={tab}>
            {tab==='config'?<CoreConfigurations coreId={coreId}/>:<>
                <header className="qdrop-mastery-core">
                    <div className="qdrop-mastery-core-art"><EntityVisual id={coreId}/></div>
                    <div><h3>{t('core.'+coreId+'.name', core.name)}</h3><p>{t('core.'+coreId+'.desc', core.desc)}</p>
                        <div className="qdrop-mastery-rank"><MasteryBadge level={level}/><strong>{rank}</strong><span>{roman[level]} / III</span></div>
                    </div>
                </header>
                {!unlocked && <p className="qdrop-mastery-note"><Lock size={15}/>{t('mastery.core_locked')}</p>}
                <div className="qdrop-mastery-records"><span>{t('mastery.best_phase')} <b>{record?.bestPhase || 0}</b></span><span>{t('mastery.runs')} <b>{record?.runsStarted || 0}</b></span></div>
                {MASTERY_REWARDS.map((reward, i) => {
                    const tier = i+1, earned = level >= tier, claimed = record?.claimedRewards.includes(tier);
                    const description = i===0 ? t('mastery.first') : i===1 ? t('mastery.lifetime.'+rule.metric,{count:rule.target}) : t('mastery.proof.'+coreId,{count:rule.proof,purchases:rule.proofAcquisitions || 0});
                    return <article className="qdrop-mastery-card" data-earned={earned} data-ready={earned && !claimed} key={tier}>
                        <div className="qdrop-mastery-card-main"><MasteryBadge level={tier}/><div><h4>{roman[tier]} — {t('mastery.rank_'+tier)}</h4><p>{description}</p></div></div>
                        <div className="qdrop-archive-progress"><div className="qdrop-archive-meter" role="progressbar" aria-label={description} aria-valuemin={0} aria-valuemax={targets[i]} aria-valuenow={progress[i]}><span style={{width:100*progress[i]/targets[i]+'%'}}/></div><span>{progress[i]}/{targets[i]}</span></div>
                        {tier > 1 && level < tier-1 && <p className="qdrop-mastery-note">{t('mastery.previous_required')}</p>}
                        <div className="qdrop-archive-reward"><span><Gem size={17}/> <b>+{reward}</b></span>
                            {claimed ? <small><Check size={15}/>{t('archive.claimed')}</small> : <button type="button" className="qdrop-button qdrop-archive-claim" disabled={!earned || !unlocked} onClick={() => { claimMastery(coreId,tier); setReceipt({coreId,tier,reward}); sfx.playPowerup?.(); }}>{t('archive.claim')}</button>}
                        </div>
                    </article>;
                })}
                <p className="qdrop-mastery-note">{t('mastery.eligible_note')}</p>
            </>}
            </div>
            <footer className="qdrop-archive-footer" role="status" aria-live="polite"><span>{t('mastery.title')} {roman[level]}</span>{confirmed && <span className="qdrop-archive-receipt"><Check size={15}/>{t('archive.reward_received',{count:receipt.reward})}</span>}</footer>
        </motion.section>
    </motion.div>;
}
