"""Render VESTA 3.5 scenes with a repeatable style."""

import argparse
import hashlib
import json
import math
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import time
import uuid
from contextlib import contextmanager


STYLE_LINES = ('DISPF', 'MODEL', 'ATOMS', 'BONDS', 'POLYS', 'PROJT', 'DPTHQ')
STYLE_BLOCKS = dict(ATOMP=1, BONDP=1, POLYP=1, UCOLP=1, BKGRC=1,
                    LIGHT0=9, LIGHT1=9, LIGHT2=9, LIGHT3=9,
                    ATOMM=2, BONDM=2, POLYM=2, SURFM=2)
EXTENSIONS = {'.vesta', '.cif', '.cube'}
BOHR_ANGSTROM = 0.529177210903


def read_scene(path):
    raw = path.read_bytes()
    encodings = ('utf-8-sig', 'mbcs') if os.name == 'nt' else ('utf-8-sig',)
    for encoding in encodings:
        try:
            result = raw.decode(encoding).splitlines()
            break
        except UnicodeDecodeError:
            continue
    else:
        raise ValueError(f'Cannot decode scene: {path}')
    if not result or not result[0].startswith('#VESTA_FORMAT_VERSION 3.5'):
        raise ValueError(f'Expected a VESTA 3.5 scene: {path}')
    return result


def section(lines, tag):
    return next(i for i, line in enumerate(lines) if line.split()[:1] == [tag])


def rows(lines, tag):
    for i, line in enumerate(lines):
        if line.strip() != tag:
            continue
        for index in range(i + 1, len(lines)):
            fields = lines[index].split()
            if not fields or fields[0] == '0':
                break
            yield index, fields


def rgb(value):
    if not isinstance(value, str) or not re.fullmatch(r'#[0-9a-fA-F]{6}', value):
        raise ValueError(f'Expected #RRGGBB, got {value!r}')
    return [str(int(value[i:i + 2], 16)) for i in (1, 3, 5)]


def palette_from_scene(lines):
    return {f[1]: {'color': '#' + ''.join(f'{int(x):02x}' for x in f[3:6]),
                   'radius': float(f[2])} for _, f in rows(lines, 'ATOMT')}


def extract_style(lines):
    start = section(lines, 'STYLE')
    scene = section(lines, 'SCENE')
    style = lines[start:]
    result = {
        'version': 1,
        'scene': [line.split() for line in lines[scene + 1:scene + 8]],
        'appearance': {tag: style[section(style, tag)].split()[1:] for tag in STYLE_LINES},
        'appearance_blocks': {
            tag: [line.split() for line in style[section(style, tag) + 1:section(style, tag) + 1 + n]]
            for tag, n in STYLE_BLOCKS.items()
        },
        'elements': palette_from_scene(lines),
    }
    surfaces = [fields for _, fields in rows(lines, 'ISURF')]
    if len(surfaces) == 2:
        positive, negative = sorted(surfaces, key=lambda f: -float(f[2]))
        level = float(positive[2])
        if level > 0 and math.isclose(level, -float(negative[2]), rel_tol=1e-6):
            result['difference'] = {'level': level, 'unit': 'cube-native'}
            for key, fields in [('positive', positive), ('negative', negative)]:
                color = '#' + ''.join(f'{int(x):02x}' for x in fields[3:6])
                result['difference'][key] = {'color': color, 'opacity': int(fields[6])}
    return result


def numeric_row(fields):
    tokens = [str(x) for x in fields]
    if not tokens or not all(math.isfinite(float(x)) for x in tokens):
        raise ValueError('Invalid numeric VESTA style row')
    return '  ' + ' '.join(tokens)


def apply_style(lines, style):
    if 'scene' in style:
        camera = style['scene']
        if [len(row) for row in camera] != [4, 4, 4, 4, 2, 1, 1]:
            raise ValueError('Expected seven rows in scene camera')
        i = section(lines, 'SCENE')
        lines[i + 1:i + 8] = [numeric_row(row) for row in camera]
    if 'zoom' in style:
        zoom = float(style['zoom'])
        if not math.isfinite(zoom) or zoom <= 0:
            raise ValueError('zoom must be positive')
        lines[section(lines, 'SCENE') + 7] = numeric_row([zoom])
    for tag, fields in style.get('appearance', {}).items():
        if tag not in STYLE_LINES:
            raise ValueError(f'Unsupported appearance field {tag}')
        lines[section(lines, tag)] = tag + numeric_row(fields)
    for tag, block in style.get('appearance_blocks', {}).items():
        if len(block) != STYLE_BLOCKS.get(tag):
            raise ValueError(f'Invalid appearance block {tag}')
        i = section(lines, tag)
        lines[i + 1:i + 1 + len(block)] = [numeric_row(row) for row in block]
    if 'background' in style:
        lines[section(lines, 'BKGRC') + 1] = numeric_row(rgb(style['background']))
    if 'bounds' in style:
        limits = style['bounds']
        if len(limits) != 6 or any(a >= b for a, b in zip(limits[::2], limits[1::2])):
            raise ValueError('bounds must contain three increasing min/max pairs')
        for i, line in enumerate(lines):
            if line.strip() == 'BOUND':
                lines[i + 1] = numeric_row(limits)

    # Site labels need not begin with their chemical symbol and can repeat across phases.
    sites = {}
    elements = style.get('elements', {})
    for i, line in enumerate(lines):
        if line.strip() == 'STRUC':
            sites = {}
            for record in lines[i + 1:]:
                fields = record.split()
                if not fields or fields[0] == '0':
                    break
                if len(fields) >= 9:
                    sites[fields[2]] = fields[1]
        elif line.strip() in ('SITET', 'ATOMT'):
            for j in range(i + 1, len(lines)):
                fields = lines[j].split()
                if not fields or fields[0] == '0':
                    break
                symbol = sites.get(fields[1]) if line.strip() == 'SITET' else fields[1]
                settings = elements.get(symbol)
                if settings is None:
                    continue
                if 'color' in settings:
                    fields[3:9] = rgb(settings['color']) * 2
                if 'radius' in settings:
                    radius = float(settings['radius'])
                    if not math.isfinite(radius) or radius <= 0:
                        raise ValueError(f'Invalid radius for {symbol}')
                    fields[2] = f'{radius:.4f}'
                lines[j] = '  ' + ' '.join(fields)


def density_references(lines, original, destination, cube=None, portable=False):
    count = 0
    for i, line in enumerate(lines):
        fields = line.split()
        if fields[:1] != ['IMPORT_DENSITY']:
            continue
        n = int(fields[1])
        for j in range(i + 1, i + 1 + n):
            coefficient, raw = lines[j].split(maxsplit=1)
            name = raw.strip('"')
            if os.environ.get('WSL_DISTRO_NAME') and re.match(r'^[A-Za-z]:[/\\]', name):
                name = '/mnt/' + name[0].lower() + '/' + name[3:].replace('\\', '/')
            volume = cube if cube else (original.parent / name).resolve(strict=True)
            # VESTA's own cross-drive relativization can produce paths like ../E:/file.
            try:
                reference = Path(os.path.relpath(volume, destination)).as_posix()
            except ValueError:
                reference = volume.as_posix()
            if portable and os.environ.get('WSL_DISTRO_NAME'):
                a, b = volume.parts, destination.parts
                if a[:2] == b[:2] == ('/', 'mnt') and a[2] != b[2]:
                    reference = f'{a[2].upper()}:/' + '/'.join(a[3:])
            lines[j] = f' {coefficient} {reference}'
        count += n
    return count


def apply_surfaces(lines, settings):
    value = float(settings['level'])
    if settings['unit'] == 'e/angstrom^3':
        value *= BOHR_ANGSTROM ** 3
    elif settings['unit'] != 'cube-native':
        raise ValueError('Use cube-native or e/angstrom^3 for difference level')
    if not math.isfinite(value) or value <= 0:
        raise ValueError('Difference level must be positive')
    first = section(lines, 'ISURF') + 1
    end = next(i for i in range(first, len(lines)) if lines[i].split() == ['0'] * 4)
    surface_rows = []
    for sign, key, index, variant in ((1, 'positive', 2, 0), (-1, 'negative', 1, 1)):
        surface = settings[key]
        opacity = surface['opacity']
        if type(opacity) is not int or not 0 <= opacity <= 255:
            raise ValueError(f'{key} opacity must be an integer from 0 to 255')
        color = ' '.join(rgb(surface['color']))
        surface_rows.append(f'  {index} {variant} {sign * value:.9g} {color} {opacity} 255')
    lines[first:end] = surface_rows


def find_executable(value):
    name = 'VESTA.exe' if os.name == 'nt' else 'VESTA'
    local = None if os.name == 'nt' else Path('/opt/scifig-vesta/VESTA')
    if value and not Path(value).is_file():
        raise ValueError(f'VESTA executable not found: {value}')
    for candidate in (value, os.environ.get('VESTA_EXE'), shutil.which(name), local):
        if candidate and Path(candidate).is_file():
            return Path(candidate).resolve()
    raise ValueError(f'{name} not found. Set --vesta-exe or VESTA_EXE.')


@contextmanager
def render_window(width, height):
    if os.name != 'nt':
        yield
        return
    import msvcrt

    app = Path(os.environ['APPDATA']) / 'VESTA'
    ini = app / 'VESTA.ini'
    with (Path(tempfile.gettempdir()) / 'scifig-vesta-render.lock').open('a+b') as lock:
        lock.seek(0)
        try:
            msvcrt.locking(lock.fileno(), msvcrt.LK_NBLCK, 1)
        except OSError as exc:
            raise ValueError('Another SciFig VESTA batch is running') from exc
        backup = ini.read_bytes()
        updated, changes = re.subn(rb'(?m)^[ \t]*-?\d+[ \t]+-?\d+[ \t]+\d+[ \t]+\d+[ \t]*(?=\r?$)',
                                   f' -3200 -3200 {width} {height}'.encode(), backup, count=1)
        if changes != 1:
            raise ValueError(f'Vesta window geometry not found in {ini}')
        try:
            ini.write_bytes(updated)
            yield
        finally:
            ini.write_bytes(backup)


def run_vesta(exe, arguments, output, work, timeout, png=False):
    options = {}
    if os.name == 'nt':
        startup = subprocess.STARTUPINFO()
        startup.dwFlags |= subprocess.STARTF_USESHOWWINDOW
        startup.wShowWindow = 7  # SW_SHOWMINNOACTIVE
        options.update(startupinfo=startup, creationflags=subprocess.CREATE_NO_WINDOW)
    else:
        options['env'] = dict(os.environ, GDK_BACKEND='x11', LIBGL_ALWAYS_SOFTWARE='1')
    with subprocess.Popen([str(exe), *map(str, arguments)], cwd=work, **options,
                          stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL) as child:
        try:
            deadline = time.monotonic() + timeout
            previous = 0
            stable = 0
            while time.monotonic() < deadline:
                if output.is_file():
                    size = output.stat().st_size
                    if png:
                        if size > 1000:
                            with output.open('rb') as stream:
                                if stream.read(8) == b'\x89PNG\r\n\x1a\n':
                                    stream.seek(-12, os.SEEK_END)
                                    if stream.read() == b'\x00\x00\x00\x00IEND\xaeB`\x82':
                                        return
                    elif size:
                        stable = stable + 1 if size == previous else 0
                        previous = size
                        if stable >= 3:
                            return
                if child.poll() is not None:
                    break
                time.sleep(0.15)
            raise RuntimeError(f'VESTA failed to write {output.suffix} (exit={child.poll()})')
        finally:
            if child.poll() is None:
                child.kill()
                child.wait()


def expand_inputs(paths):
    files = []
    for item in paths:
        path = Path(item).resolve(strict=True)
        if path.is_dir():
            files.extend(sorted(p for p in path.iterdir() if p.is_file() and p.suffix.lower() in EXTENSIONS))
        else:
            files.append(path)
    return list(dict.fromkeys(files))


def render_sample(src, target, style, executable, timeout, density, work):
    token = uuid.uuid4().hex[:12]
    base = work / f'scifig-{token}-base.vesta'
    scene = work / f'scifig-{token}.vesta'
    image = work / f'scifig-{token}.png'
    staged = work / f'scifig-{token}{src.suffix.lower()}'
    final_scene = target.with_suffix('.vesta')
    try:
        if src.suffix.lower() == '.vesta':
            lines = read_scene(src)
        else:
            try:
                os.link(src, staged)
            except OSError:
                shutil.copyfile(src, staged)
            run_vesta(executable, ['-open', staged.name, '-save', base.name], base, base.parent, timeout)
            lines = read_scene(base)
        is_cube = src.suffix.lower() == '.cube'
        imported = density_references(lines, src, target.parent, src if is_cube else None, portable=True)
        if is_cube and not imported:
            raise ValueError('Converted cube scene has no linked volume')
        if density and not imported:
            raise ValueError('Difference render requires a cube or scene with linked volume')
        apply_style(lines, style)
        if density:
            apply_surfaces(lines, style['difference'])
        render_lines = lines.copy()
        density_references(render_lines, final_scene, work)
        scene.write_bytes(('\n'.join(render_lines) + '\n').encode('utf-8'))
        output = style.get('output', {})
        rotation = style.get('rotation_xyz', [0, 0, 0])
        if len(rotation) != 3 or any(not math.isfinite(float(x)) for x in rotation):
            raise ValueError('rotation_xyz must contain three finite angles')
        command = ['-open', scene.name]
        for axis, degree in zip('xyz', rotation):
            if degree:
                command.extend([f'-rotate_{axis}', str(float(degree))])
        # Save a reopened scene with the same CLI rotation/zoom as the PNG.
        rendered = base.with_suffix('.rendered.vesta')
        if any(rotation):
            run_vesta(executable, [*command, '-save', rendered.name], rendered, work, timeout)
        command.extend(['-export_img', f"scale={int(output.get('scale', 2))}", image.name])
        run_vesta(executable, command, image, scene.parent, timeout, png=True)
        if rendered.is_file() and rendered.stat().st_size:
            saved = read_scene(rendered)
            # Preserve the resolved original volume paths and assigned levels.
            i, j = section(lines, 'SCENE'), section(saved, 'SCENE')
            lines[i + 1:i + 8] = saved[j + 1:j + 8]
        with final_scene.open('xb') as stream:
            stream.write(('\n'.join(lines) + '\n').encode('utf-8'))
        try:
            with target.open('xb') as stream, image.open('rb') as rendered_image:
                shutil.copyfileobj(rendered_image, stream)
        except OSError:
            final_scene.unlink()
            raise
    finally:
        for file in (base, base.with_suffix('.rendered.vesta'), scene, image, staged):
            file.unlink(missing_ok=True)


def write_new(path, payload):
    with path.open('x', encoding='utf-8') as stream:
        json.dump(payload, stream, ensure_ascii=False, indent=2)
        stream.write('\n')


def batch(args):
    source = args.style.resolve(strict=True)
    style = json.loads(source.read_text(encoding='utf-8-sig'))
    if style.get('version') != 1:
        raise ValueError('Expected a version 1 VESTA style')
    inputs = expand_inputs(args.inputs)
    if not inputs or any(p.suffix.lower() not in EXTENSIONS for p in inputs):
        raise ValueError('Provide CIF, cube or VESTA input files')
    if args.preview and len(inputs) != 1:
        raise ValueError('Pass exactly one source file for a preview')
    output = args.output.resolve()
    targets = [output / (p.stem + '.png') for p in inputs]
    if len({p.name.casefold() for p in targets}) != len(targets):
        raise ValueError('Input stems collide. Use separate output directories or rename inputs.')
    if any(target.exists() or target.with_suffix('.vesta').exists() for target in targets):
        raise ValueError('Output already exists. Choose a fresh output directory.')
    mode = args.mode
    if mode == 'difference' and 'difference' not in style:
        raise ValueError('Difference mode requires a confirmed difference block in the style')
    settings = style.get('output', {})
    width, height, scale = (int(settings.get(key, default)) for key, default in
                            (('window_width', 1000), ('window_height', 850), ('scale', 2)))
    if not (320 <= width <= 4000 and 320 <= height <= 4000 and 1 <= scale <= 6 and args.timeout > 0):
        raise ValueError('Invalid window, export scale or timeout')
    exe = find_executable(args.vesta_exe)
    output.mkdir(parents=True, exist_ok=True)
    manifest = output / f'vesta-run-{uuid.uuid4().hex[:8]}.json'
    records = []
    dimensions = set()
    with tempfile.TemporaryDirectory(prefix='scifig-vesta-') as scratch, render_window(width, height):
        for src, target in zip(inputs, targets):
            record = {'input': str(src)}
            try:
                render_sample(src, target, style, exe, args.timeout, mode == 'difference', Path(scratch))
                with target.open('rb') as stream:
                    stream.seek(16)
                    size = tuple(int.from_bytes(stream.read(4), 'big') for _ in range(2))
                dimensions.add(size)
                record.update(png=target.name, scene=target.with_suffix('.vesta').name, pixels=size)
                print(f'OK {target}', flush=True)
            except (OSError, ValueError, RuntimeError, StopIteration) as exc:
                record['error'] = str(exc) or type(exc).__name__
                print(f'FAILED {src}: {record["error"]}', file=sys.stderr, flush=True)
            records.append(record)
    write_new(manifest, {'style': style, 'style_sha256': hashlib.sha256(source.read_bytes()).hexdigest(),
                         'backend': args.backend,
                         'mode': mode, 'preview': args.preview, 'files': records,
                         'consistent_dimensions': len(dimensions) <= 1})
    print(f'Manifest: {manifest}')
    return int(any('error' in r for r in records) or len(dimensions) > 1)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest='action', required=True)
    extract = commands.add_parser('extract-style', help='Extract reusable display settings from a saved scene')
    extract.add_argument('scene', type=Path)
    extract.add_argument('style', type=Path)
    render = commands.add_parser('render', help='Render images and editable scenes')
    render.add_argument('inputs', nargs='+')
    render.add_argument('--style', required=True, type=Path)
    render.add_argument('--output', required=True, type=Path)
    render.add_argument('--mode', choices=['structure', 'difference'], default='structure')
    render.add_argument('--preview', action='store_true')
    render.add_argument('--backend', required=True, choices=['windows', 'linux'])
    render.add_argument('--vesta-exe')
    render.add_argument('--timeout', type=float, default=45)
    args = parser.parse_args()
    try:
        if args.action == 'extract-style':
            write_new(args.style, extract_style(read_scene(args.scene)))
            return 0
        if args.backend == 'windows' and os.name != 'nt':
            raise ValueError('Run --backend windows from Windows PowerShell.')
        if args.backend == 'linux':
            if not sys.platform.startswith('linux'):
                raise ValueError('Run --backend linux from a Linux or WSL shell.')
            if os.environ.get('SCIFIG_VESTA_VIRTUAL_DISPLAY') != '1':
                xvfb = shutil.which('xvfb-run')
                if not xvfb:
                    raise ValueError('Install xvfb and xauth for the Linux backend.')
                env = dict(os.environ, SCIFIG_VESTA_VIRTUAL_DISPLAY='1')
                with tempfile.TemporaryDirectory(prefix='scifig-vesta-home-') as home:
                    env.update(HOME=home, XDG_CONFIG_HOME=home)
                    return subprocess.call(
                        [xvfb, '-a', '-s', '-screen 0 1920x1200x24 -nolisten tcp',
                         sys.executable, str(Path(__file__).resolve()), *sys.argv[1:]], env=env)
        return batch(args)
    except (OSError, ValueError, KeyError, TypeError, StopIteration) as exc:
        parser.exit(1, f'{exc or type(exc).__name__}\n')


if __name__ == '__main__':
    raise SystemExit(main())
