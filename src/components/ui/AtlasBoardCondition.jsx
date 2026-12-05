export default function AtlasBoardCondition({condition,t}){
    return <section className="atlas-board-condition" data-density={condition.occupied>=18?'crowded':'normal'} aria-label={t('atlas.condition_help')} title={t('atlas.condition_help')}>
        <div className="atlas-board-condition-graphic" aria-hidden="true">
            <div className="atlas-board-condition-lanes">{condition.entries.map((open,i)=><i key={i} data-open={open}/>)}</div>
            <div className="atlas-board-condition-grid">{condition.cells.map((cell,i)=><i key={i} data-cell={cell}/>)}</div>
        </div>
        <div className="atlas-board-condition-main">
            <span className="atlas-board-condition-title">{t('atlas.condition')}</span>
            <div className="atlas-board-condition-values">
                <span>{t('atlas.occupied')} <strong>{condition.occupied}/{condition.total}</strong></span>
                <span>{t('atlas.open_lanes')} <strong>{condition.openEntries}/{condition.totalEntries}</strong></span>
            </div>
            <p className="atlas-board-condition-note">{t('atlas.condition_note')}</p>
        </div>
    </section>;
}
