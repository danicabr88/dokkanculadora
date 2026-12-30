"""Copia únicamente el sitio público. No descarga datos ni borra directorios."""
from pathlib import Path
import re
import shutil
from uuid import uuid4


ROOT = Path(__file__).resolve().parent


def build():
    output = ROOT / '_site'
    if output.exists():
        raise SystemExit('Ya existe _site. Usa una carpeta de trabajo limpia para generar el sitio.')
    assets = {
        'index.html', 'auditoria.html', 'sw.js', 'planner.css', 'manifest.webmanifest',
        'icon.svg', 'icon192.png', 'icon512.png', 'damage.js', 'events.js', 'languages.js',
        'dokkan.js', 'offense.js', 'planner.js', 'simulation.js', 'team.js',
        'datos/combates.js', 'datos/personajes.js',
    }
    for path in (ROOT / 'imagenes').rglob('*'):
        if path.suffix.lower() in {'.png', '.webp'} and path.is_file():
            assets.add(path.relative_to(ROOT).as_posix())
    # Heredar los permisos normales del proyecto, también en Windows.
    site = ROOT / f'_site-{uuid4().hex}.tmp'
    site.mkdir()
    try:
        for name in sorted(assets):
            source = ROOT / name
            if source.is_symlink() or not source.resolve().is_relative_to(ROOT):
                raise ValueError(f'Recurso externo: {name}')
            dest = site / name
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(source, dest)
        html = (site / 'index.html').read_text('utf8')
        refs = set(re.findall(r'<(?:script|link)\b[^>]*?\b(?:src|href)="([^"]+)"', html))
        sw = (site / 'sw.js').read_text('utf8')
        refs.update(re.findall(r"'\./([^']+\.[a-z0-9]+)'", sw))
        if refs - assets:
            raise ValueError(f'Faltan recursos en la web: {sorted(refs - assets)}')
        size = sum((site / name).stat().st_size for name in assets)
        if size > 1_000_000_000:
            raise ValueError('El sitio supera el límite de tamaño de GitHub Pages.')
        site.rename(output)
    except Exception:
        shutil.rmtree(site)
        raise
    print(f'{len(assets)} archivos preparados en _site, {size / 1e6:.1f} MB')


if __name__ == '__main__':
    build()
