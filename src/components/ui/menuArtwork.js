// One illustrated family for navigation; detailed generated art stays in content panels.
const icons = import.meta.glob('../../assets/menu/*.svg', { eager: true, import: 'default' });
export function menuArt(id) {
    return icons['../../assets/menu/' + id + '.svg'];
}
