import {GRID_SIZE} from '../../utils/constants';

// Original optical effect, independent of the legacy provider. Cell is
// already in visual coordinates. The caller owns its lifetime.
export default function SingularityLens({cell}){
    return <div className="qdrop-singularity" aria-hidden="true" style={{
        '--origin-x':`${(cell.c+.5)*100/GRID_SIZE}%`,
        '--origin-y':`${(cell.r+.5)*100/GRID_SIZE}%`,
    }}><span className="qdrop-singularity-lens"/></div>;
}
