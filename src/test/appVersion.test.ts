import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseChangelog } from '@/components/changelog';
import { APP_VERSION } from '@/services/updateService';
import { version as packageVersion } from '../../package.json';

describe('dev version line', () => {
  it('derives the display version from the semver metadata', () => {
    const match = /^0\.0\.0-dev\.(\d+)$/.exec(packageVersion);
    if (!match) throw new Error(`package.json 版本必須是 0.0.0-dev.NNNN，實際是 ${packageVersion}`);
    expect(APP_VERSION).toBe(`dev-${match[1].padStart(4, '0')}`);
  });

  it('keeps the changelog head in sync with the app version', () => {
    // bump:dev 會在最上面插一段空的版本段；忘了補條目或改錯版本號，這條會紅。
    const raw = readFileSync(join(process.cwd(), 'CHANGELOG.md'), 'utf8');
    const sections = parseChangelog(raw);
    expect(sections.length).toBeGreaterThan(0);
    expect(sections[0]?.version).toBe(APP_VERSION);
  });

  it('parses version sections out of a changelog body', () => {
    const markdown = [
      '# CHANGELOG',
      '',
      '## [1.2.0] - 2026-11-15',
      '- 修正',
      '',
      '## [1.1.0] - 2026-10-01',
      '- 舊版',
      '',
    ].join('\n');

    const sections = parseChangelog(markdown);
    expect(sections[0]?.version).toBe('1.2.0');
    expect(sections.map((section) => section.version)).toEqual(['1.2.0', '1.1.0']);
  });
});
