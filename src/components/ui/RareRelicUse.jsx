import { RARE_RELICS_DB } from '../../utils/constants';
import { useTranslation } from '../../hooks/useTranslation';

export default function RareRelicUse({ relic }) {
    const { t } = useTranslation();
    const entry = RARE_RELICS_DB.find(item => item.id === relic.id) || relic;
    return <span className="qdrop-rare-use">
        {entry.type === 'active' ? t('relic_use.' + entry.cooldown) : t('shop.passive')}
    </span>;
}
