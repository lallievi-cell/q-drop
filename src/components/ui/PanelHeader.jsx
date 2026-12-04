import { X } from 'lucide-react';
import { useTranslation } from '../../hooks/useTranslation';

export default function PanelHeader({ id, title, subtitle, onClose }) {
    const { t } = useTranslation();
    return <header className="qdrop-panel-heading qdrop-terminal-heading">
        <div><h2 id={id}>{title}</h2><p>{subtitle}</p></div>
        <button type="button" autoFocus onClick={onClose} className="qdrop-button qdrop-icon-button" aria-label={t('discovery.close')}><X size={20} /></button>
    </header>;
}
