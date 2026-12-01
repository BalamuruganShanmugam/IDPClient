import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const ROOT = process.cwd();
const AGENT = path.join(ROOT, '.agent');
const RUNTIME = path.join(AGENT, 'runtime');
const DOCS = path.join(ROOT, 'docs');
const OPEN = path.join(ROOT, 'openspec');
const SRC = path.join(ROOT, 'src');
const GENERATED_AT = new Date().toISOString();

const IGNORE_DIRS = new Set(['.git', 'node_modules', 'dist', 'coverage', '.reference_harness', '.cache']);
const SCAN_EXTENSIONS = new Set(['.md', '.yaml', '.yml']);

function exists(filePath) {
  try {
    fs.accessSync(filePath, fs.constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

function readText(filePath) {
  return fs.readFileSync(filePath, 'utf8');
}

function writeText(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, 'utf8');
}

function walk(dir, files = []) {
  if (!exists(dir)) return files;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORE_DIRS.has(entry.name)) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(fullPath, files);
      continue;
    }
    if (SCAN_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) {
      files.push(fullPath);
    }
  }
  return files;
}

function rel(filePath) {
  return path.relative(ROOT, filePath).split(path.sep).join('/');
}

function shortHeading(content) {
  const heading = content.split(/\r?\n/).find((line) => line.trim().startsWith('# '));
  return heading ? heading.replace(/^#\s+/, '').trim() : '';
}

function extractIds(content) {
  const matches = content.match(/\b(S-\d+[A-Z]?|WP-\d{3}|D-\d{3})\b/g) ?? [];
  return [...new Set(matches)];
}

function primaryIdentifier(filePath, content) {
  const baseName = path.basename(filePath, path.extname(filePath));
  const baseMatch = baseName.match(/\b(S-\d+[A-Z]?|WP-\d{3}|D-\d{3})\b/);
  if (baseMatch) return baseMatch[1];
  const headingMatch = shortHeading(content).match(/\b(S-\d+[A-Z]?|WP-\d{3}|D-\d{3})\b/);
  return headingMatch ? headingMatch[1] : null;
}

function hashFile(filePath) {
  const digest = crypto.createHash('sha256').update(readText(filePath)).digest('hex');
  return `sha256:${digest}`;
}

function flattenScanRoots() {
  return [
    path.join(AGENT, 'governance'),
    path.join(AGENT, 'control-plane'),
    path.join(AGENT, 'runtime'),
    path.join(DOCS),
    path.join(OPEN),
    path.join(SRC),
  ];
}

function collectScanFiles() {
  return flattenScanRoots().flatMap((dir) => walk(dir));
}

function countById(files) {
  const idMap = new Map();
  for (const filePath of files) {
    const content = readText(filePath);
    const primaryId = primaryIdentifier(filePath, content);
    if (!primaryId) continue;
    if (!idMap.has(primaryId)) idMap.set(primaryId, []);
    idMap.get(primaryId).push(rel(filePath));
  }
  return idMap;
}

// A spec's own documents are not duplicates of each other. Files that share an ID are
// grouped into one "spec unit" when they live inside a folder named after that ID
// (e.g. openspec/specs/schema-management/S-005R/**), and <ID>-named companion docs
// elsewhere (e.g. S-004R-Client-Architecture-Lock.md) join that unit when exactly one
// such folder exists. A collision is an ID claimed by two or more distinct units:
// two spec folders, or two unrelated files, with the same ID still FAIL this gate.
function specUnit(id, relPath) {
  const parts = relPath.split('/');
  const dirIndex = parts.slice(0, -1).lastIndexOf(id);
  return dirIndex >= 0 ? parts.slice(0, dirIndex + 1).join('/') + '/' : null;
}

function findCollisions(idMap) {
  const collisions = new Map();
  for (const [id, refs] of idMap) {
    if (refs.length < 2) continue;
    const folders = new Set(refs.map((ref) => specUnit(id, ref)).filter(Boolean));
    const units = new Set();
    for (const ref of refs) {
      const folder = specUnit(id, ref);
      const companion = path.posix.basename(ref).startsWith(`${id}-`);
      if (folder) units.add(folder);
      else if (companion && folders.size === 1) units.add([...folders][0]);
      else units.add(ref);
    }
    if (units.size > 1) collisions.set(id, refs);
  }
  return collisions;
}

// RUNTIME-STATE.yaml is shared: this script owns only the top-level sections it
// generates (runtimeState). Every other top-level section (program progress such as
// s004r_program_execution, workflow, taskLoop, ...) is kept exactly as written.
function topLevelBlocks(text) {
  const blocks = [];
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^([A-Za-z_][\w-]*)\s*:/);
    if (m) blocks.push({ key: m[1], lines: [line] });
    else if (blocks.length) blocks[blocks.length - 1].lines.push(line);
    else blocks.push({ key: null, lines: [line] });
  }
  return blocks;
}

function mergeRuntimeState(filePath, generated) {
  if (!exists(filePath)) return generated;
  const fresh = topLevelBlocks(generated.trimEnd());
  const freshByKey = new Map(fresh.map((b) => [b.key, b]));
  const out = [];
  const used = new Set();
  for (const block of topLevelBlocks(readText(filePath).trimEnd())) {
    if (block.key && freshByKey.has(block.key)) {
      out.push(...freshByKey.get(block.key).lines, '');
      used.add(block.key);
    } else {
      out.push(...block.lines);
    }
  }
  const missing = fresh.filter((b) => !used.has(b.key));
  const head = missing.flatMap((b) => [...b.lines, '']);
  return [...head, ...out].join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
}

function parseOpenDecisions() {
  const decisionFile = path.join(AGENT, 'DECISIONS-REQUIRED.md');
  if (!exists(decisionFile)) return [];
  const content = readText(decisionFile);
  const lines = content.split(/\r?\n/);
  const decisions = [];
  let currentId = null;
  let currentStatus = null;
  let currentQuestion = '';
  let currentRecommendation = '';

  for (const line of lines) {
    const idMatch = line.match(/^##\s+(D-\d{3}):\s*(.+)$/);
    if (idMatch) {
      if (currentId) {
        decisions.push({ id: currentId, status: currentStatus, question: currentQuestion.trim(), recommendation: currentRecommendation.trim() });
      }
      currentId = idMatch[1];
      currentStatus = 'open';
      currentQuestion = '';
      currentRecommendation = '';
      continue;
    }
    const statusMatch = line.match(/^Status:\s*(.+)$/i);
    if (statusMatch && currentId) {
      currentStatus = statusMatch[1].trim().toLowerCase();
      continue;
    }
    if (currentId && line.startsWith('Question:')) continue;
    if (currentId && line.startsWith('Recommendation:')) continue;
    if (currentId && currentQuestion === '' && line.trim() && !line.startsWith('Reason:')) {
      currentQuestion = line.trim();
      continue;
    }
    if (currentId && line.trim().startsWith('Use a ') && currentRecommendation === '') {
      currentRecommendation = line.trim();
    }
  }

  if (currentId) {
    decisions.push({ id: currentId, status: currentStatus, question: currentQuestion.trim(), recommendation: currentRecommendation.trim() });
  }

  return decisions.filter((decision) => decision.status === 'open');
}

function yamlQuote(value) {
  if (value === null || value === undefined) return 'null';
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  const text = String(value);
  if (text === '') return '""';
  if (/^[A-Za-z0-9_\-.:/ ]+$/.test(text) && !text.includes(': ') && !text.startsWith(' ') && !text.endsWith(' ')) {
    return text;
  }
  return JSON.stringify(text);
}

function toYaml(value, indent = 0) {
  const pad = '  '.repeat(indent);
  if (Array.isArray(value)) {
    if (value.length === 0) return '[]';
    return value
      .map((item) => {
        if (item && typeof item === 'object' && !Array.isArray(item)) {
          const nested = toYaml(item, indent + 1);
          const lines = nested.split('\n');
          return `${pad}- ${lines[0].trim()}${lines.length > 1 ? `\n${lines.slice(1).map((line) => `${pad}  ${line}`).join('\n')}` : ''}`;
        }
        if (Array.isArray(item)) {
          const nested = toYaml(item, indent + 1);
          const lines = nested.split('\n');
          return `${pad}- ${lines[0].trim()}${lines.length > 1 ? `\n${lines.slice(1).map((line) => `${pad}  ${line}`).join('\n')}` : ''}`;
        }
        return `${pad}- ${yamlQuote(item)}`;
      })
      .join('\n');
  }
  if (value && typeof value === 'object') {
    const entries = Object.entries(value);
    if (entries.length === 0) return '{}';
    return entries
      .map(([key, entryValue]) => {
        if (Array.isArray(entryValue) || (entryValue && typeof entryValue === 'object')) {
          const nested = toYaml(entryValue, indent + 1);
          if (nested === '[]' || nested === '{}') return `${pad}${key}: ${nested}`;
          return `${pad}${key}:\n${nested}`;
        }
        return `${pad}${key}: ${yamlQuote(entryValue)}`;
      })
      .join('\n');
  }
  return `${pad}${yamlQuote(value)}`;
}

function writeJson(filePath, data) {
  writeText(filePath, `${JSON.stringify(data, null, 2)}\n`);
}

function buildGateSummary({ ownership, dependency, roadmap, architecture, duplication }) {
  return {
    generatedAt: GENERATED_AT,
    gates: {
      ownership,
      dependency,
      roadmap,
      architecture,
      duplication,
    },
  };
}

function buildValidationReport({ ownership, dependency, roadmap, architecture, duplication, openDecisions, duplicateIds, architectureFiles }) {
  return {
    generatedAt: GENERATED_AT,
    repository: 'bold-idp',
    scanRoots: ['.agent/governance', '.agent/control-plane', '.agent/runtime', 'docs', 'openspec', 'src'],
    gates: { ownership, dependency, roadmap, architecture, duplication },
    openDecisions,
    duplicateIdentifiers: duplicateIds,
    inventory: {
      architectureFiles: architectureFiles.map((filePath) => rel(filePath)),
    },
  };
}

function buildImplementationChecklist(report) {
  return {
    generatedAt: GENERATED_AT,
    status: report.gates.duplication.pass && report.gates.ownership.pass && report.gates.dependency.pass && report.gates.roadmap.pass && report.gates.architecture.pass ? 'ready' : 'blocked',
    blockers: [
      ...(report.gates.duplication.pass ? [] : ['duplicate identifiers remain unresolved']),
      ...(report.gates.ownership.pass ? [] : ['ownership validation failed']),
      ...(report.gates.dependency.pass ? [] : ['dependency validation failed']),
      ...(report.gates.roadmap.pass ? [] : ['roadmap validation failed']),
      ...(report.gates.architecture.pass ? [] : ['architecture validation failed']),
      ...(report.openDecisions.length ? ['open decisions remain unresolved'] : []),
    ],
    evidenceArtifacts: [
      '.agent/runtime/gate-summary.json',
      '.agent/evidence/gates/validation-report.json',
      '.agent/runtime/implementation-checklist.json',
    ],
  };
}

function buildArchitectureIndex(duplicateIds, openDecisions, architectureFiles) {
  const families = [
    {
      family: 'Product vision',
      files: ['openspec/vision/Product-Vision.md', 'docs/harness/Product-Vision-Harness.md'],
      owner: 'Governance / Product',
    },
    {
      family: 'Platform foundation',
      files: ['openspec/phase0/Phase-0-Platform-Foundation.md', 'docs/harness/Phase-0-Platform-Foundation-Harness.md'],
      owner: 'Platform foundation',
    },
    {
      family: 'Core IDP',
      files: ['openspec/phase1/Phase-1-Core-IDP.md', 'docs/harness/Phase-1-Core-IDP-Harness.md'],
      owner: 'Core IDP delivery',
    },
    {
      family: 'Frontend architecture',
      files: ['openspec/architecture/Architecture-Principles.md'],
      owner: 'Architecture',
    },
    {
      family: 'API integration',
      files: ['openspec/architecture/Api-Integration-Map.md', 'openspec/architecture/Api-Mock-Contract-List.md'],
      owner: 'Integrations',
    },
    {
      family: 'Module catalogs',
      files: ['openspec/catalogs/Phase-0-Module-Catalog.md', 'openspec/catalogs/Phase-1-Module-Catalog.md'],
      owner: 'Governance',
    },
    {
      family: 'Agent and harness guidance',
      files: ['openspec/agents/Agent-Catalog.md', '.agent/instructions.md', '.agent/project-context.md', '.agent/harness.yaml'],
      owner: 'Harness / AI governance',
    },
    {
      family: 'Work packages',
      files: ['openspec/workpackages/**'],
      owner: 'Delivery planning',
    },
    {
      family: 'Architecture docs',
      files: ['openspec/architecture/**'],
      owner: 'Feature architecture',
    },
  ];

  const knownIssues = [];
  for (const [id, refs] of duplicateIds) {
    knownIssues.push(`- ${id} is reused across ${refs.length} files: ${refs.join(', ')}`);
  }
  if (openDecisions.length) {
    knownIssues.push(`- Open decisions remain in DECISIONS-REQUIRED.md (${openDecisions.map((d) => d.id).join(', ')})`);
  }

  const explicitInventory = architectureFiles
    .filter((filePath) => filePath.startsWith(path.join(OPEN)) || filePath.startsWith(path.join(DOCS)))
    .map((filePath) => {
      const content = readText(filePath);
      return {
        path: rel(filePath),
        heading: shortHeading(content),
        ids: extractIds(content),
      };
    })
    .sort((a, b) => a.path.localeCompare(b.path));

  return [
    '# Bold IDP Architecture Index',
    '',
    `> Generated from a live repository scan on ${GENERATED_AT}.`,
    '> This index is the control-plane inventory for specification routing, ownership, and discoverability.',
    '',
    '## Repository scope',
    '',
    'Bold IDP is a frontend client repository. The canonical source hierarchy is:',
    '',
    '1. docs/brd/',
    '2. docs/hlr/',
    '3. docs/harness/',
    '4. openspec/',
    '5. .agent/governance/',
    '6. .agent/control-plane/',
    '',
    '## Current canonical specification families',
    '',
    '| Family | Canonical files | Primary owner |',
    '|---|---|---|',
    ...families.map((family) => `| ${family.family} | ${family.files.join(', ')} | ${family.owner} |`),
    '',
    '## Live repository inventory snapshot',
    '',
    ...explicitInventory.map((entry) => `- ${entry.path}${entry.heading ? ` — ${entry.heading}` : ''}${entry.ids.length ? ` [${entry.ids.join(', ')}]` : ''}`),
    '',
    '## Known discoverability issues',
    '',
    ...(knownIssues.length ? knownIssues : ['- No duplicate identifiers were detected in the current scan.']),
    '',
    '## Reserved future architecture folders',
    '',
    '- openspec/governance/',
    '- openspec/asynchronous-processing/',
    '- openspec/repository/',
    '- openspec/review/',
    '- openspec/schema-management/',
    '- openspec/validation/',
    '- openspec/review-decision/',
    '- openspec/review-workflow/',
    '- openspec/batch-processing/',
    '- openspec/monitoring/',
    '- openspec/analytics/',
    '- openspec/administration/',
    '- openspec/integrations/',
    '- openspec/security/',
    '- openspec/notifications/',
    '- openspec/platform/',
    '',
    '## Validation summary',
    '',
    `- ${architectureFiles.length} architecture and governance files were scanned.`,
    `- ${duplicateIds.size} duplicate identifier groups were detected.`,
    `- ${openDecisions.length} open decision records remain unresolved.`,
    '- The repository now has a live inventory snapshot rather than a purely manual index.',
    '',
  ].join('\n');
}

function validateOwnership(architectureFiles, duplicateIds) {
  const requiredFiles = [
    path.join(AGENT, 'governance', 'MODULE-OWNERSHIP.md'),
    path.join(AGENT, 'governance', 'SPECIFICATION-OWNERSHIP.md'),
    path.join(AGENT, 'governance', 'ARCHITECTURE-INDEX.md'),
    path.join(AGENT, 'control-plane', 'OWNERSHIP-VALIDATOR.md'),
  ];
  const missing = requiredFiles.filter((filePath) => !exists(filePath)).map(rel);
  const pass = missing.length === 0;
  const reason = pass
    ? 'Ownership registries exist and the live architecture index is available for routing.'
    : `Missing ownership files: ${missing.join(', ') || 'none'}.`;
  return { pass, reason, missing, checkedFiles: requiredFiles.map(rel) };
}

function validateDependency() {
  const requiredFiles = [
    path.join(AGENT, 'governance', 'IMPLEMENTATION-ROADMAP.md'),
    path.join(AGENT, 'control-plane', 'DEPENDENCY-VALIDATOR.md'),
    path.join(AGENT, 'runtime', 'dependency-gate.yaml'),
    path.join(ROOT, 'package.json'),
    path.join(ROOT, 'tsconfig.json'),
  ];
  const missing = requiredFiles.filter((filePath) => !exists(filePath)).map(rel);
  const pass = missing.length === 0;
  const reason = pass ? 'Dependency baseline files exist for the current repository.' : `Missing dependency baseline files: ${missing.join(', ')}.`;
  return { pass, reason, missing, checkedFiles: requiredFiles.map(rel) };
}

function validateRoadmap(openDecisions) {
  const requiredFiles = [
    path.join(AGENT, 'DECISIONS-REQUIRED.md'),
    path.join(AGENT, 'governance', 'IMPLEMENTATION-ROADMAP.md'),
    path.join(AGENT, 'control-plane', 'ROADMAP-VALIDATOR.md'),
  ];
  const missing = requiredFiles.filter((filePath) => !exists(filePath)).map(rel);
  const pass = missing.length === 0;
  const reason = pass
    ? `Roadmap files exist; ${openDecisions.length} decisions remain open and are explicitly tracked.`
    : `Missing roadmap files: ${missing.join(', ')}.`;
  return { pass, reason, missing, openDecisionCount: openDecisions.length, checkedFiles: requiredFiles.map(rel) };
}

function validateArchitecture(architectureFiles) {
  const forbiddenPatterns = [
    /\.csproj$/i,
    /\/server\//i,
    /\/backend\//i,
    /\/api\//i,
  ];
  const forbiddenFiles = architectureFiles.filter((filePath) => forbiddenPatterns.some((pattern) => pattern.test(rel(filePath))));
  const requiredFiles = [
    path.join(AGENT, 'governance', 'ARCHITECTURE-INDEX.md'),
    path.join(AGENT, 'control-plane', 'ARCHITECTURE-BOUNDARY-VALIDATOR.md'),
    path.join(ROOT, 'src'),
  ];
  const missing = requiredFiles.filter((filePath) => !exists(filePath)).map(rel);
  const pass = missing.length === 0 && forbiddenFiles.length === 0;
  const reason = pass
    ? 'Frontend-only architecture boundaries are preserved in the current repository scan.'
    : `Architecture boundary issues: missing=${missing.join(', ') || 'none'}; forbiddenFiles=${forbiddenFiles.map(rel).join(', ') || 'none'}.`;
  return { pass, reason, missing, forbiddenFiles: forbiddenFiles.map(rel), checkedFiles: requiredFiles.map(rel) };
}

function validateDuplication(duplicateIds) {
  const duplicateEntries = [...duplicateIds.entries()].map(([id, refs]) => ({ id, refs }));
  const pass = duplicateEntries.length === 0;
  const reason = pass
    ? 'No duplicate specification identifiers were detected in the live repository scan.'
    : `Duplicate identifiers remain: ${duplicateEntries.map((entry) => `${entry.id} (${entry.refs.length})`).join(', ')}.`;
  return { pass, reason, duplicateEntries };
}

function main() {
  const command = process.argv[2] ?? 'sync';
  const architectureFiles = collectScanFiles();
  const ids = countById(architectureFiles);
  const duplicateIds = findCollisions(ids);
  const openDecisions = parseOpenDecisions();

  const ownership = validateOwnership(architectureFiles, duplicateIds);
  const dependency = validateDependency();
  const roadmap = validateRoadmap(openDecisions);
  const architecture = validateArchitecture(architectureFiles);
  const duplication = validateDuplication(duplicateIds);

  const gates = { ownership, dependency, roadmap, architecture, duplication };
  const passCount = Object.values(gates).filter((gate) => gate.pass).length;
  const readinessScore = Math.round((passCount / Object.keys(gates).length) * 100);

  const gateSummary = buildGateSummary(gates);
  const validationReport = buildValidationReport({
    ...gates,
    openDecisions,
    duplicateIds: [...duplicateIds.entries()].map(([id, refs]) => ({ id, refs })),
    architectureFiles,
  });
  const implementationChecklist = buildImplementationChecklist(validationReport);

  const architectureIndex = buildArchitectureIndex(duplicateIds, openDecisions, architectureFiles);

  const evidenceManifest = {
    generatedAt: GENERATED_AT,
    evidence: {
      ownershipValidation: [
        {
          timestamp: GENERATED_AT,
          validator: 'runtime-enforcer',
          feature: 'repository ownership registry',
          module: 'governance',
          specification: 'ownership index',
          result: ownership.pass ? 'pass' : 'fail',
          reason: ownership.reason,
        },
      ],
      dependencyValidation: [
        {
          timestamp: GENERATED_AT,
          validator: 'runtime-enforcer',
          feature: 'repository dependency registry',
          module: 'governance',
          specification: 'dependency baseline',
          result: dependency.pass ? 'pass' : 'fail',
          reason: dependency.reason,
        },
      ],
      roadmapValidation: [
        {
          timestamp: GENERATED_AT,
          validator: 'runtime-enforcer',
          feature: 'implementation roadmap',
          module: 'governance',
          specification: 'roadmap baseline',
          result: roadmap.pass ? 'pass' : 'fail',
          reason: roadmap.reason,
        },
      ],
      architectureValidation: [
        {
          timestamp: GENERATED_AT,
          validator: 'runtime-enforcer',
          feature: 'architecture boundaries',
          module: 'architecture',
          specification: 'client-only scope',
          result: architecture.pass ? 'pass' : 'fail',
          reason: architecture.reason,
        },
      ],
      duplicationValidation: [
        {
          timestamp: GENERATED_AT,
          validator: 'runtime-enforcer',
          feature: 'duplicate identifier detection',
          module: 'governance',
          specification: 'specification registry',
          result: duplication.pass ? 'pass' : 'fail',
          reason: duplication.reason,
        },
      ],
      implementationValidation: [
        {
          timestamp: GENERATED_AT,
          validator: 'runtime-enforcer',
          feature: 'implementation readiness',
          module: 'runtime',
          specification: 'harness state',
          result: implementationChecklist.status === 'ready' ? 'pass' : 'fail',
          reason: implementationChecklist.status === 'ready' ? 'All measured gates passed.' : 'One or more measured gates remain blocked.',
        },
      ],
    },
    requiredArtifacts: [
      '.agent/runtime/gate-summary.json',
      '.agent/evidence/gates/validation-report.json',
      '.agent/runtime/implementation-checklist.json',
    ],
    source: '.agent/runtime/runtime-enforcer.mjs',
  };

  const runtimeState = {
    runtimeState: {
      status: implementationChecklist.status,
      readinessScore,
      blockingIssues: implementationChecklist.blockers,
      validationResults: {
        ownership: ownership.pass ? 'pass' : 'fail',
        dependency: dependency.pass ? 'pass' : 'fail',
        roadmap: roadmap.pass ? 'pass' : 'fail',
        architecture: architecture.pass ? 'pass' : 'fail',
        duplication: duplication.pass ? 'pass' : 'fail',
      },
      governanceHealth: ownership.pass && dependency.pass && roadmap.pass ? 'ready' : 'blocked',
      architectureHealth: architecture.pass ? 'ready' : 'blocked',
      implementationHealth: implementationChecklist.status,
      lastValidationRun: GENERATED_AT,
      openDecisionCount: openDecisions.length,
      duplicateIdentifierGroups: duplicateIds.size,
    },
  };

  const lock = [
    'lockVersion: "1.1"',
    'project: "bold-idp"',
    'profile: "js-react"',
    'overlay:',
    '  - "syncfusion"',
    `lockedAt: ${yamlQuote(GENERATED_AT)}`,
    '',
    `governanceVersion: ${yamlQuote(`measured@${GENERATED_AT}`)}`,
    `architectureVersion: ${yamlQuote(`generated-index@${GENERATED_AT}`)}`,
    `ownershipVersion: ${yamlQuote(ownership.pass ? 'validated' : 'blocked')}`,
    `specificationVersion: ${yamlQuote(duplication.pass ? 'validated' : 'blocked')}`,
    `roadmapVersion: ${yamlQuote(roadmap.pass ? 'validated' : 'blocked')}`,
    '',
    'ratchetFloors:',
    `  enabled: ${duplication.pass && ownership.pass && dependency.pass && roadmap.pass && architecture.pass ? 'true' : 'false'}`,
    `  notes: ${yamlQuote('Ratchet floors are established from the live validation run and are enabled after all gates pass.')}`,
    '',
    'evidence:',
    `  lastSuccessfulCommit: ${yamlQuote(null)}`,
    `  lastSuccessfulRun: ${yamlQuote(implementationChecklist.status === 'ready' ? GENERATED_AT : null)}`,
    `  lastValidationRun: ${yamlQuote(GENERATED_AT)}`,
  ].join('\n') + '\n';

  if (command === 'sync' || command === 'validate') {
    writeJson(path.join(RUNTIME, 'gate-summary.json'), gateSummary);
    writeJson(path.join(RUNTIME, 'validation-report.json'), validationReport);
    writeJson(path.join(RUNTIME, 'implementation-checklist.json'), implementationChecklist);
    writeText(path.join(RUNTIME, 'EVIDENCE-MANIFEST.yaml'), `${toYaml(evidenceManifest)}\n`);
    writeText(path.join(RUNTIME, 'RUNTIME-STATE.yaml'), mergeRuntimeState(path.join(RUNTIME, 'RUNTIME-STATE.yaml'), `${toYaml(runtimeState)}\n`));
    writeText(path.join(RUNTIME, 'harness.lock'), lock);
    writeText(path.join(AGENT, 'governance', 'ARCHITECTURE-INDEX.md'), architectureIndex);
  }

  const summary = {
    generatedAt: GENERATED_AT,
    passCount,
    readinessScore,
    gates: {
      ownership: ownership.pass,
      dependency: dependency.pass,
      roadmap: roadmap.pass,
      architecture: architecture.pass,
      duplication: duplication.pass,
    },
    openDecisions: openDecisions.map((decision) => decision.id),
    duplicateIdentifiers: [...duplicateIds.keys()],
    artifacts: {
      gateSummary: '.agent/runtime/gate-summary.json',
      validationReport: '.agent/evidence/gates/validation-report.json',
      implementationChecklist: '.agent/runtime/implementation-checklist.json',
      evidenceManifest: '.agent/runtime/EVIDENCE-MANIFEST.yaml',
      runtimeState: '.agent/runtime/RUNTIME-STATE.yaml',
      harnessLock: '.agent/runtime/harness.lock',
      architectureIndex: '.agent/governance/ARCHITECTURE-INDEX.md',
    },
  };

  if (command === 'validate') {
    console.log(JSON.stringify(summary, null, 2));
    const scope = process.argv[3];
    if (scope && !(scope in summary.gates)) {
      console.error(`Unknown gate scope: ${scope}`);
      process.exit(1);
    }
    const scoped = scope ? [summary.gates[scope]] : Object.values(summary.gates);
    process.exit(scoped.every(Boolean) ? 0 : 1);
  }

  if (command !== 'sync') {
    console.error(`Unknown command: ${command}`);
    process.exit(1);
  }

  console.log(JSON.stringify(summary, null, 2));
}

main();
