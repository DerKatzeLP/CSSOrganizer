# Changelog

## CSSOrganizer v2.1.1

This patch makes repeat runs faster and fixes how the CLI locates your project. The declaration sort order is unchanged.

### Performance

- The CLI starts directly in Node.js without launching a separate `npm run` process.
- Directory scanning avoids extra filesystem calls for regular files and folders, and declaration sorting uses a
  precomputed property order.
- CSS and Vue files are only written when their content changes. Unchanged files keep their modification timestamps and
  are no longer logged as edited.

In a local benchmark with 700 already sorted CSS files and 700 other files, median CLI runtime dropped from 0.64 s to
0.26 s across seven runs per version (about 2.4× faster).

### CLI and documentation

- The CLI now uses the directory you run it from as the default project root. `--root` and `-r` resolve relative paths
  from that directory and accept quoted paths with spaces.
- The README now documents the project-level overrides (`config.cssorg.json` and `grouping.cssorg.json`), includes a
  before-and-after example, and clarifies the limitations for Vue and nested CSS rules.

### Upgrade

```bash
npm install --save-dev @derkatzelp/cssorganizer@2.1.1
```

[Compare v2.1.0 with v2.1.1](https://github.com/DerKatzeLP/CSSOrganizer/compare/v2.1.0...v2.1.1)
