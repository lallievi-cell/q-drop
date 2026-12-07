import {loreLine} from '../../engine/reactor/genesisLore.js';
export default function GenesisLore({id,lang,kind='relic'}){
    const text=loreLine(id,lang,kind);
    if(!text)return null;
    return <aside className="genesis-lore" data-rx-lore={id}><small>{lang==='it'?'ARCHIVIO DI LUME · NOTA NARRATIVA':'LUME ARCHIVE · LORE NOTE'}</small><p>{text}</p></aside>;
}
