const GameBrand = ({ as = 'span', className = '' }) => {
    const Element = as;
    return (
        <Element className={`qdrop-brand ${className}`}>
            <img src={logo} width={720} height={481} alt="Q-DROP" draggable={false} />
        </Element>
    );
};

export default GameBrand;
import logo from '../../assets/logo-qdrop.webp';
