import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { checkReact, pinnedReact, reactPins } from '#/lib/install-app';

const dirs: string[] = [];

afterEach(() => {
  for (const dir of dirs.splice(0))
    rmSync(dir, { force: true, recursive: true });
});

function appWith(versions: Record<string, string>) {
  const app = tempDir();
  for (const [name, version] of Object.entries(versions)) {
    writeJson(path.join(app, 'node_modules', name, 'package.json'), {
      version,
    });
  }
  return app;
}

// A repo root whose packages/ui declares `range` as its react peer.
function rootWith(range: string | undefined) {
  const root = tempDir();
  const peers = range === undefined ? {} : { react: range };
  writeJson(path.join(root, 'packages/ui/package.json'), {
    peerDependencies: peers,
  });
  return root;
}

function tempDir() {
  const dir = mkdtempSync(path.join(tmpdir(), 'install-app-'));
  dirs.push(dir);
  return dir;
}

function writeJson(file: string, json: unknown) {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(json));
}

const floor = {
  '@types/react': '19.2.18',
  '@types/react-dom': '19.2.7',
  react: '19.2.0',
  'react-dom': '19.2.0',
};

describe('pinnedReact', () => {
  it('follows the react peer range for floor', () => {
    expect(pinnedReact(rootWith('^19.4.1'), 'floor')).toBe('19.4.1');
  });

  it('passes no value through and an exact version as is', () => {
    expect(pinnedReact(rootWith('^19.2.0'), '')).toBeUndefined();
    expect(pinnedReact(rootWith('^19.2.0'), '19.1.0')).toBe('19.1.0');
  });

  it.each(['latest', '^19.2.0', 'v19.2.0', 'floor ', '19.2.0-rc.1'])(
    'rejects %j',
    (value) => {
      expect(() => pinnedReact(rootWith('^19.2.0'), value)).toThrow(
        'INSTALL_REACT',
      );
    },
  );

  it.each(['>=19.2.0', '^19.2', '^18.3.0 || ^19.2.0', undefined])(
    'rejects a range with no plain floor: %s',
    (range) => {
      expect(() => pinnedReact(rootWith(range), 'floor')).toThrow('no floor');
    },
  );
});

describe('reactPins', () => {
  it('pins React exactly and its types to the same minor', () => {
    expect(reactPins('19.2.0')).toEqual([
      'react@19.2.0',
      'react-dom@19.2.0',
      '@types/react@~19.2',
      '@types/react-dom@~19.2',
    ]);
  });
});

describe('checkReact', () => {
  it('passes an app at the floor', () => {
    expect(() => {
      checkReact(appWith(floor), '19.2.0');
    }).not.toThrow();
  });

  it.each([
    ['react', '19.2.1'],
    ['react-dom', '19.2.1'],
    ['@types/react', '19.3.3'],
    ['@types/react', '19.20.1'],
    ['@types/react-dom', '19.3.0'],
  ])('rejects %s %s', (name, version) => {
    expect(() => {
      checkReact(appWith({ ...floor, [name]: version }), '19.2.0');
    }).toThrow(`${name} ${version}`);
  });
});
