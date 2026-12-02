import { useMemo } from 'react';
import { getBoardReadout } from '../../engine/boardFeedback';
import { useTranslation } from '../../hooks/useTranslation';
import RelicIcon from '../ui/RelicIcon';

export default function ScoreFeedback({ bursts, singularity, phaseMultiplier, children }) {
    const { t, lang } = useTranslation();
    const item = useMemo(() => getBoardReadout(bursts), [bursts]);
    const amount = useMemo(() => new Intl.NumberFormat(lang), [lang]);
    const label = ({ key, values }) => {
        if (values.before != null) return t('fx.' + key + '_result', values);
        return t('fx.' + (key === 'moves' && values.count === 1 ? 'move' : key), values);
    };

    const active = Boolean(singularity || item);
    const fusion = item?.fusionCount > 0;
    const points = singularity?.points ?? (fusion ? item.points : null);
    const delta = points == null ? '' : '+' + amount.format(points);
    const notes = item?.details.map(label) || [];
    const relics = item?.relics.map(id => ({ id, name: t('relic.' + id + '.name') })) || [];
    let context = '';
    if (singularity) context = t('hud.singularity') + ' ×' + phaseMultiplier;
    else if (fusion) {
        if (item.combo > 1) context = t('fx.combo', { count: item.combo });
        else if (item.fusionCount > 1) context = t('fx.simultaneous', { count: item.fusionCount });
        else context = notes[0] || t('fx.cubes', { count: item.cubes });
    } else if (item) context = label(item.title);

    const source = relics[0];
    const showName = source && source.name.toLocaleLowerCase(lang) !== context.toLocaleLowerCase(lang);
    const full = [...new Set([fusion && !singularity && t('fx.fusion'), delta, context, ...notes,
        ...relics.map(relic => relic.name)].filter(Boolean))].join(', ');

    return <div className="qdrop-score-status" data-active={active}>
        <div className="qdrop-multipliers multipliers-indicator" aria-hidden={active || undefined}>{children}</div>
        <span className="sr-only" role="status" aria-atomic="true">{full}</span>
        {active && <div className="qdrop-hud-feedback" data-score={points != null} data-chain={item?.combo > 1}
            data-singularity={Boolean(singularity)} aria-hidden="true" title={full}>
            {delta && <strong className="qdrop-hud-delta">{delta}</strong>}
            <span className="qdrop-feedback-context">{context}</span>
            {source && <div className="qdrop-feedback-source" data-relic={source.id}>
                <RelicIcon id={source.id} unframed className="qdrop-proc-portrait" />
                {showName && <span>{source.name}</span>}
                {relics.length > 1 && <small>+{relics.length - 1}</small>}
            </div>}
        </div>}
    </div>;
}
