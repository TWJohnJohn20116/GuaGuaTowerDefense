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
