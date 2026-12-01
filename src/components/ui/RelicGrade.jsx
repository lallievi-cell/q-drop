import { useTranslation } from '../../hooks/useTranslation';

export function TierMark({ tier }) {
    const { t } = useTranslation();
    return <span className="qdrop-tier-mark" data-tier={tier}>
        <span className="qdrop-tier-stripes" aria-hidden="true">
            {Array.from({ length: tier }, (_, index) => <i key={index} />)}
        </span>
        <span>{t('grade.tier', { tier })}</span>
    </span>;
}

export function LevelMark({ level, from = 0 }) {
    const { t } = useTranslation();
    return <span className="qdrop-level-mark" data-upgrade={from > 0}>
        <span className="qdrop-level-lights" aria-hidden="true">
            {[1, 2, 3].map(step => <i key={step} data-lit={step <= level} data-gain={from > 0 && step === level} />)}
        </span>
        <span>{t(from ? 'grade.step_short' : 'grade.level_short', { from, level })}</span>
    </span>;
}
