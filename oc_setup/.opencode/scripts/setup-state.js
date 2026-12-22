#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const OC = path.join(ROOT, '.opencode');
const SETUP = path.join(OC, '.setup');
const SKILLS = path.join(OC, 'skills');
const DIS_SKILLS = path.join(SKILLS, '.disabled');
const CMDS = path.join(OC, 'commands');
const DIS_CMDS = path.join(OC, '.disabled', 'commands');
const AGENTS = path.join(OC, 'agents');
const DIS_AGENTS = path.join(OC, '.disabled', 'agents');
const FLOW_MD = path.join(OC, 'FLOW.md');
const PLUGIN_FILES = [
  'plugins/compaction-gate.ts',
  'plugins/language-state.ts',
];
const FLOW_JSON = path.join(SETUP, 'flow.json');
const AGENTS_JSON = path.join(SETUP, 'agents.json');
const SETTINGS_JSON = path.join(SETUP, 'settings.json');
const SETUP_CONFIG_FILES = ['settings.json', 'flow.json', 'agents.json'];

const CORE_SKILLS = [
  'using-agent-skills', 'spec-driven-development', 'planning-and-task-breakdown',
  'incremental-implementation', 'test-driven-development', 'debugging-and-error-recovery',
  'code-review-and-quality', 'git-workflow-and-versioning',
];
const WORKFLOW_COMMANDS = [
  'spec', 'plan', 'build', 'build-orch', 'test', 'test-e2e', 'review', 'ship',
  'code-simplify', 'a11y', 'constraints', 'webperf',
];
const ALWAYS_ACTIVE_COMMANDS = ['archive'];
const SETUP_COMMANDS = ['setup-flow', 'setup-check', 'setup-sync', 'setup-agents', 'hide-setup', 'show-setup'];
const BUILD_AGENTS = ['build-orch', 'build-reasoning', 'build-fast'];
const WEBPERF_ROLES = new Set(['Frontend', 'Mobile', 'Manual QA', 'QA Automation']);
const SKILL_COMMANDS = {
  'code-simplify': 'code-simplification',
  constraints: 'constraint-driven-development',
  a11y: 'accessibility-engineering',
};

function exists(p) { return fs.existsSync(p); }
function mkdirp(dir) { fs.mkdirSync(dir, { recursive: true }); }
function readJson(p) { return JSON.parse(fs.readFileSync(p, 'utf8')); }
function formatJson(obj) { return JSON.stringify(obj, null, 2) + '\n'; }
function readText(p) { return fs.readFileSync(p, 'utf8'); }
function backupPath(file, stamp) { return `${file}.bak.${stamp}`; }
function nowStamp() {
  const d = new Date();
  const p = (n, w = 2) => String(n).padStart(w, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}
function mdFilesIn(dir) {
  if (!exists(dir)) return [];
  return fs.readdirSync(dir).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3)).sort();
}
function skillDirsIn(dir) {
  if (!exists(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && exists(path.join(dir, e.name, 'SKILL.md')))
    .map((e) => e.name)
    .sort();
}
function slash(name) { return '/' + name.replace(/^\/+/, ''); }
function bare(name) { return String(name).replace(/^\/+/, ''); }
function sortedUnique(list) { return [...new Set(list)].sort(); }
function findConfigPath() {
  for (const p of [
    path.join(OC, 'opencode.json'), path.join(OC, 'opencode.jsonc'),
    path.join(ROOT, 'opencode.json'), path.join(ROOT, 'opencode.jsonc'),
  ]) {
    if (exists(p)) return p;
  }
  return null;
}
function stripJsonc(text) {
  let out = '';
  let inStr = false, esc = false, line = false, block = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i], n = text[i + 1];
    if (line) { if (c === '\n') { line = false; out += c; } continue; }
    if (block) { if (c === '*' && n === '/') { block = false; i++; } continue; }
    if (inStr) {
      out += c;
      if (esc) esc = false;
      else if (c === '\\') esc = true;
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') { inStr = true; out += c; continue; }
    if (c === '/' && n === '/') { line = true; i++; continue; }
    if (c === '/' && n === '*') { block = true; i++; continue; }
    out += c;
  }
  return out.replace(/,(\s*[}\]])/g, '$1');
}
function parseConfigFile(file) {
  const text = readText(file);
  if (file.endsWith('.jsonc')) return JSON.parse(stripJsonc(text));
  return JSON.parse(text);
}
function ensureObj(o) { return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; }
function ensureArr(a) { return Array.isArray(a) ? a : []; }
function uniq(list) { return [...new Set(list)]; }

function deriveCommands(flow, enabledSkills) {
  const enabled = ['spec', 'plan', 'test', 'test-e2e', 'review', 'ship'];
  const mode = ensureObj(flow.build).mode || 'both';
  if (mode !== 'build-orch') enabled.push('build');
  if (mode !== 'build') enabled.push('build-orch');
  for (const [cmd, skill] of Object.entries(SKILL_COMMANDS)) {
    if (enabledSkills.has(skill)) enabled.push(cmd);
  }
  const roles = new Set(ensureArr(ensureObj(flow.roles).roles));
  let webperf = false;
  for (const r of roles) if (WEBPERF_ROLES.has(r)) webperf = true;
  if (webperf) enabled.push('webperf');
  const set = new Set(enabled);
  return {
    enabled: WORKFLOW_COMMANDS.filter((c) => set.has(c)).map(slash),
    disabled: WORKFLOW_COMMANDS.filter((c) => !set.has(c)).map(slash),
  };
}

function flowMarkdown(flow) {
  const roles = ensureObj(flow.roles);
  const skills = ensureObj(flow.skills);
  const build = ensureObj(flow.build);
  const commands = ensureObj(flow.commands);
  const commit = ensureObj(flow.commit);
  const archive = ensureObj(flow.archive);
  const compaction = ensureObj(flow.compaction);
  const mode = build.mode || 'both';
  const buildCommands = mode === 'both' ? '/build, /build-orch' : (mode === 'build' ? '/build' : '/build-orch');
  const customRaw = roles.custom_roles || roles.custom || '';
  const custom = Array.isArray(customRaw) ? customRaw.join(', ') : String(customRaw);
  const line = (label, val) => `${label}:${val ? ' ' + val : ''}`;
  const disabled = uniq([...ensureArr(skills.disabled_core), ...ensureArr(skills.disabled_non_core)]);
  return [
    '# Flow Configuration',
    '',
    '## Roles',
    line('Selected groups', ensureArr(roles.groups).join(', ')),
    line('Roles', ensureArr(roles.roles).join(', ')),
    line('Custom roles', custom),
    '',
    '## Skills',
    line('Enabled core', ensureArr(skills.enabled_core).join(', ')),
    line('Enabled non-core', ensureArr(skills.enabled_non_core).join(', ')),
    line('Disabled', disabled.join(', ')),
    '',
    '## Build workflow',
    `mode: ${mode}`,
    `run_mode: ${build.run_mode || 'auto'}`,
    `commands: ${buildCommands}`,
    '',
    '## Commands',
    line('enabled', ensureArr(commands.enabled).join(', ')),
    line('disabled', ensureArr(commands.disabled).join(', ')),
    '',
    '## Compaction',
    `policy: ${compaction.policy || 'ask'}`,
    '',
    '## Archive',
    `dir: ${archive.dir || '.as_archive'}`,
    `format: ${archive.format || '<dt>_<short_description>'}`,
    `dt: ${archive.dt || 'created'}`,
    `dt_format: ${archive.dt_format || '%Y-%m-%d'}`,
    '',
    '## Commit policy',
    `policy: ${commit.policy || 'never'}`,
    `granularity: ${commit.granularity || 'task'}`,
    `require_checks: ${commit.require_checks !== undefined ? Boolean(commit.require_checks) : true}`,
    `commit_tests: ${Boolean(commit.commit_tests)}`,
    `format: ${commit.format || 'git-history'}`,
    `format_pattern: ${commit.format_pattern || ''}`,
    `format_unresolved: ${Boolean(commit.format_unresolved)}`,
    `format_notes: ${commit.format_notes || ''}`,
    '',
  ].join('\n');
}

function buildPlan() {
  const issues = [];
  const actions = [];
  const plan = { issues, actions };

  const presentSetupConfigs = SETUP_CONFIG_FILES.filter((name) => exists(path.join(SETUP, name)));
  const missingSetupConfigs = SETUP_CONFIG_FILES.filter((name) => !presentSetupConfigs.includes(name));
  plan.presentSetupConfigs = presentSetupConfigs;
  plan.missingSetupConfigs = missingSetupConfigs;
  if (!exists(FLOW_JSON)) {
    plan.notConfigured = true;
    plan.incompleteConfigs = presentSetupConfigs.length > 0;
    return plan;
  }
  if (missingSetupConfigs.length > 0) {
    issues.push(`setup configs incomplete: missing ${missingSetupConfigs.join(', ')}`);
  }
  if (exists(SETTINGS_JSON)) {
    try {
      const settingsState = readJson(SETTINGS_JSON);
      if (settingsState.language !== undefined && typeof settingsState.language !== 'string') {
        issues.push('.opencode/.setup/settings.json language must be a string (use "prompt" to follow the user message language)');
      }
    } catch (e) {
      issues.push(`cannot parse .opencode/.setup/settings.json: ${e.message}`);
    }
  }
  for (const rel of PLUGIN_FILES) {
    if (!exists(path.join(OC, rel))) {
      issues.push(`.opencode/${rel} is missing — kit plugin behavior will not work`);
    }
  }
  let flow;
  try { flow = readJson(FLOW_JSON); }
  catch (e) { issues.push(`cannot parse .opencode/.setup/flow.json: ${e.message}`); return plan; }
  const flowOriginal = JSON.parse(JSON.stringify(flow));

  const steps = ensureObj(flow.steps);
  flow.steps = steps;
  for (const key of ['roles', 'skills', 'build', 'commands', 'compaction', 'commit', 'apply']) {
    if (typeof steps[key] !== 'boolean') {
      steps[key] = (key === 'commands' || key === 'compaction') ? Boolean(steps.apply) : false;
    }
  }
  flow.roles = ensureObj(flow.roles);
  flow.skills = ensureObj(flow.skills);
  if (!exists(path.join(SKILLS)) && !exists(DIS_SKILLS)) {
    issues.push('.opencode/skills/ directory not found');
  }
  const kitSkills = uniq([...skillDirsIn(SKILLS), ...skillDirsIn(DIS_SKILLS)]).sort();
  const kitSet = new Set(kitSkills);
  for (const key of ['enabled_core', 'disabled_core', 'enabled_non_core', 'disabled_non_core']) {
    flow.skills[key] = ensureArr(flow.skills[key]).map(String);
  }
  // drop state entries for missing skills
  for (const key of ['enabled_core', 'disabled_core', 'enabled_non_core', 'disabled_non_core']) {
    const keep = [];
    for (const name of flow.skills[key]) {
      if (kitSet.has(name)) keep.push(name);
      else issues.push(`skill "${name}" is listed in flow.json skills.${key} but not found in .opencode/skills/`);
    }
    flow.skills[key] = uniq(keep);
  }
  // resolve conflicts & unlisted skills
  const enabledExplicit = new Set([...flow.skills.enabled_core, ...flow.skills.enabled_non_core]);
  const disabledExplicit = new Set([...flow.skills.disabled_core, ...flow.skills.disabled_non_core]);
  for (const name of enabledExplicit) {
    if (disabledExplicit.has(name)) {
      issues.push(`skill "${name}" is listed as both enabled and disabled in flow.json`);
      disabledExplicit.delete(name);
      for (const key of ['disabled_core', 'disabled_non_core']) {
        flow.skills[key] = flow.skills[key].filter((n) => n !== name);
      }
    }
  }
  const desiredEnabledSkills = new Set();
  for (const name of kitSkills) {
    let enabled;
    if (enabledExplicit.has(name)) enabled = true;
    else if (disabledExplicit.has(name)) enabled = false;
    else enabled = CORE_SKILLS.includes(name);
    if (enabled) desiredEnabledSkills.add(name);
  }
  // normalize arrays to cover entire kit
  const enabledCoreList = [], disabledCoreList = [], enabledNonCoreList = [], disabledNonCoreList = [];
  for (const name of flow.skills.enabled_core) if (desiredEnabledSkills.has(name) && !enabledCoreList.includes(name)) enabledCoreList.push(name);
  for (const name of flow.skills.disabled_core) if (!desiredEnabledSkills.has(name) && !disabledCoreList.includes(name)) disabledCoreList.push(name);
  for (const name of flow.skills.enabled_non_core) if (desiredEnabledSkills.has(name) && !enabledNonCoreList.includes(name)) enabledNonCoreList.push(name);
  for (const name of flow.skills.disabled_non_core) if (!desiredEnabledSkills.has(name) && !disabledNonCoreList.includes(name)) disabledNonCoreList.push(name);
  for (const name of kitSkills) {
    if (desiredEnabledSkills.has(name)) {
      if (CORE_SKILLS.includes(name)) { if (!enabledCoreList.includes(name)) enabledCoreList.push(name); }
      else if (!enabledNonCoreList.includes(name)) enabledNonCoreList.push(name);
    } else if (CORE_SKILLS.includes(name)) {
      if (!disabledCoreList.includes(name)) disabledCoreList.push(name);
    } else if (!disabledNonCoreList.includes(name)) disabledNonCoreList.push(name);
  }
  flow.skills.enabled_core = enabledCoreList;
  flow.skills.disabled_core = disabledCoreList;
  flow.skills.enabled_non_core = enabledNonCoreList;
  flow.skills.disabled_non_core = disabledNonCoreList;

  // build defaults
  flow.build = ensureObj(flow.build);
  if (flow.build.mode === undefined) flow.build.mode = 'both';
  if (flow.build.run_mode === undefined) flow.build.run_mode = 'auto';
  const mode = flow.build.mode;
  if (!['both', 'build', 'build-orch'].includes(mode)) {
    issues.push(`unknown build.mode "${mode}" in flow.json (expected both | build | build-orch)`);
  }
  flow.compaction = ensureObj(flow.compaction);
  if (flow.compaction.policy === undefined) flow.compaction.policy = 'ask';
  if (!['ask', 'always', 'never'].includes(flow.compaction.policy)) {
    issues.push(`unknown compaction.policy "${flow.compaction.policy}" in flow.json (expected ask | always | never)`);
    flow.compaction.policy = 'ask';
  }
  flow.commit = ensureObj(flow.commit);
  if (flow.commit.commit_tests === undefined) flow.commit.commit_tests = false;
  flow.archive = ensureObj(flow.archive);
  if (flow.archive.dir === undefined) flow.archive.dir = '.as_archive';
  if (flow.archive.format === undefined) flow.archive.format = '<dt>_<short_description>';
  if (flow.archive.dt === undefined) flow.archive.dt = 'created';
  if (flow.archive.dt_format === undefined) flow.archive.dt_format = '%Y-%m-%d';
  if (typeof flow.archive.dir !== 'string' || !flow.archive.dir.trim()) {
    issues.push('archive.dir in flow.json must be a non-empty string; using .as_archive');
    flow.archive.dir = '.as_archive';
  }
  if (typeof flow.archive.format !== 'string' || !flow.archive.format.trim()) {
    issues.push('archive.format in flow.json must be a non-empty string; using <dt>_<short_description>');
    flow.archive.format = '<dt>_<short_description>';
  }
  if (typeof flow.archive.dt !== 'string' || !flow.archive.dt.trim()) {
    issues.push('archive.dt in flow.json must be a non-empty string; using created');
    flow.archive.dt = 'created';
  }
  if (typeof flow.archive.dt_format !== 'string' || !flow.archive.dt_format.trim()) {
    issues.push('archive.dt_format in flow.json must be a non-empty string; using %Y-%m-%d');
    flow.archive.dt_format = '%Y-%m-%d';
  }

  // commands normalization
  let enabledCmdsSet;
  let disabledCmdsSet;
  if (!flow.commands || !Array.isArray(flow.commands.enabled) || !Array.isArray(flow.commands.disabled)) {
    const derived = deriveCommands(flow, desiredEnabledSkills);
    enabledCmdsSet = new Set(derived.enabled.map(bare));
    disabledCmdsSet = new Set(derived.disabled.map(bare));
  } else {
    enabledCmdsSet = new Set(ensureArr(flow.commands.enabled).map(bare));
    disabledCmdsSet = new Set(ensureArr(flow.commands.disabled).map(bare));
    for (const name of ALWAYS_ACTIVE_COMMANDS) {
      enabledCmdsSet.delete(name);
      disabledCmdsSet.delete(name);
    }
    for (const name of [...enabledCmdsSet]) {
      if (!WORKFLOW_COMMANDS.includes(name)) {
        issues.push(`unknown command "${slash(name)}" is enabled in flow.json`);
        enabledCmdsSet.delete(name);
      }
    }
    for (const name of [...disabledCmdsSet]) {
      if (!WORKFLOW_COMMANDS.includes(name)) {
        issues.push(`unknown command "${slash(name)}" is disabled in flow.json`);
        disabledCmdsSet.delete(name);
      }
    }
    for (const name of [...enabledCmdsSet]) {
      if (disabledCmdsSet.has(name)) {
        issues.push(`command "${slash(name)}" is listed as both enabled and disabled in flow.json`);
        disabledCmdsSet.delete(name);
      }
    }
  }
  for (const name of WORKFLOW_COMMANDS) {
    if (!enabledCmdsSet.has(name) && !disabledCmdsSet.has(name)) {
      // Newly shipped core command: existing saved states lack it entirely,
      // so enable it once; later explicit toggles are preserved.
      if (name === 'test-e2e') enabledCmdsSet.add(name);
      else disabledCmdsSet.add(name);
    }
  }
  // build commands follow build.mode
  if (mode !== 'build') { enabledCmdsSet.add('build-orch'); disabledCmdsSet.delete('build-orch'); }
  else { enabledCmdsSet.delete('build-orch'); disabledCmdsSet.add('build-orch'); }
  if (mode !== 'build-orch') { enabledCmdsSet.add('build'); disabledCmdsSet.delete('build'); }
  else { enabledCmdsSet.delete('build'); disabledCmdsSet.add('build'); }
  // skill-backed commands require enabled skill
  for (const [cmd, skill] of Object.entries(SKILL_COMMANDS)) {
    if (enabledCmdsSet.has(cmd) && !desiredEnabledSkills.has(skill)) {
      issues.push(`command "${slash(cmd)}" is enabled but its skill "${skill}" is disabled`);
      enabledCmdsSet.delete(cmd);
      disabledCmdsSet.add(cmd);
    }
  }
  flow.commands = {
    enabled: WORKFLOW_COMMANDS.filter((c) => enabledCmdsSet.has(c)).map(slash),
    disabled: WORKFLOW_COMMANDS.filter((c) => disabledCmdsSet.has(c)).map(slash),
  };

  // flow.json change detection
  if (JSON.stringify(flow) !== JSON.stringify(flowOriginal)) {
    plan.flowJsonChanged = true;
    plan.flowJson = flow;
    actions.push('normalize .opencode/.setup/flow.json fields');
  } else {
    plan.flowJson = flow;
  }

  // skill moves
  plan.skillMoves = [];
  const activeSkillDirs = new Set(skillDirsIn(SKILLS));
  const disabledSkillDirs = new Set(skillDirsIn(DIS_SKILLS));
  for (const name of kitSkills) {
    const want = desiredEnabledSkills.has(name);
    const isActive = activeSkillDirs.has(name);
    if (want && !isActive) {
      plan.skillMoves.push({ name, from: path.join(DIS_SKILLS, name), to: path.join(SKILLS, name) });
    } else if (!want && isActive) {
      plan.skillMoves.push({ name, from: path.join(SKILLS, name), to: path.join(DIS_SKILLS, name) });
    }
  }
  for (const m of plan.skillMoves) {
    actions.push(`skill ${m.to.startsWith(SKILLS + path.sep) ? 'enable' : 'disable'}: ${m.name}`);
  }

  // command moves (workflow)
  plan.commandMoves = [];
  const activeCmdFiles = new Set(mdFilesIn(CMDS));
  const disabledCmdFiles = new Set(mdFilesIn(DIS_CMDS));
  for (const name of WORKFLOW_COMMANDS) {
    const want = enabledCmdsSet.has(name);
    const active = activeCmdFiles.has(name);
    const disabled = disabledCmdFiles.has(name);
    if (!active && !disabled) {
      issues.push(`workflow command file missing: ${name}.md (expected in commands/ or .disabled/commands/)`);
      continue;
    }
    if (want && !active) {
      plan.commandMoves.push({ name, from: path.join(DIS_CMDS, name + '.md'), to: path.join(CMDS, name + '.md') });
    } else if (!want && !disabled) {
      plan.commandMoves.push({ name, from: path.join(CMDS, name + '.md'), to: path.join(DIS_CMDS, name + '.md') });
    }
  }
  for (const name of ALWAYS_ACTIVE_COMMANDS) {
    const active = activeCmdFiles.has(name);
    const disabled = disabledCmdFiles.has(name);
    if (!active && !disabled) {
      issues.push(`always-active command file missing: ${name}.md`);
    } else if (!active && disabled) {
      plan.commandMoves.push({ name, from: path.join(DIS_CMDS, name + '.md'), to: path.join(CMDS, name + '.md') });
    } else if (active) {
      // never move always-active commands out of commands/
      plan.commandMoves = plan.commandMoves.filter((m) => m.name !== name);
    }
  }
  for (const m of plan.commandMoves) {
    actions.push(`command ${m.to.startsWith(CMDS + path.sep) ? 'enable' : 'disable'}: /${m.name}`);
  }

  // setup commands visibility (shown by default; hide/show toggle switches them)
  plan.setupMoves = [];
  const hidden = activeCmdFiles.has('show-setup');
  const setupCommandState = {
    'setup-flow': hidden ? false : true,
    'setup-check': hidden ? false : true,
    'setup-sync': hidden ? false : true,
    'setup-agents': hidden ? false : Boolean(flow.steps.apply),
    'hide-setup': hidden ? false : true,
    'show-setup': hidden ? true : false,
  };
  for (const name of SETUP_COMMANDS) {
    const want = setupCommandState[name];
    const active = activeCmdFiles.has(name);
    const disabled = disabledCmdFiles.has(name);
    if (!active && !disabled) {
      issues.push(`setup command file missing: ${name}.md`);
      continue;
    }
    if (want && !active) {
      plan.setupMoves.push({ name, from: path.join(DIS_CMDS, name + '.md'), to: path.join(CMDS, name + '.md') });
    } else if (!want && !disabled) {
      plan.setupMoves.push({ name, from: path.join(CMDS, name + '.md'), to: path.join(DIS_CMDS, name + '.md') });
    }
  }
  for (const m of plan.setupMoves) {
    actions.push(`setup command ${m.to.startsWith(CMDS + path.sep) ? 'enable' : 'disable'}: /${m.name}`);
  }

  // agent moves
  const activeAgentDirs = new Set(mdFilesIn(AGENTS));
  const disabledAgentDirs = new Set(mdFilesIn(DIS_AGENTS));
  const allAgentIds = uniq([...activeAgentDirs, ...disabledAgentDirs]).sort();
  const special = {};
  const buildAgentsActive = mode !== 'build';
  for (const a of BUILD_AGENTS) special[a] = buildAgentsActive;
  special['accessibility-auditor'] = desiredEnabledSkills.has('accessibility-engineering');
  special['web-performance-auditor'] = enabledCmdsSet.has('webperf');
  plan.agentMoves = [];
  for (const name of Object.keys(special)) {
    if (!allAgentIds.includes(name)) {
      issues.push(`expected agent file missing: ${name}.md (agents/ or .disabled/agents/)`);
      continue;
    }
    const want = special[name];
    const active = activeAgentDirs.has(name);
    if (want && !active) plan.agentMoves.push({ name, from: path.join(DIS_AGENTS, name + '.md'), to: path.join(AGENTS, name + '.md') });
    else if (!want && active) plan.agentMoves.push({ name, from: path.join(AGENTS, name + '.md'), to: path.join(DIS_AGENTS, name + '.md') });
  }
  for (const m of plan.agentMoves) actions.push(`agent ${m.to.startsWith(AGENTS + path.sep) ? 'enable' : 'disable'}: ${m.name}`);

  // desired active agents
  const desiredActiveAgents = new Set();
  for (const name of allAgentIds) {
    if (Object.prototype.hasOwnProperty.call(special, name)) {
      if (special[name]) desiredActiveAgents.add(name);
    } else if (activeAgentDirs.has(name)) desiredActiveAgents.add(name);
  }
  plan.desiredActiveAgents = desiredActiveAgents;

  // agents.json normalization
  plan.agentsJson = null;
  plan.agentsJsonChanged = false;
  if (exists(AGENTS_JSON)) {
    let agentsState;
    try { agentsState = readJson(AGENTS_JSON); }
    catch (e) { issues.push(`cannot parse .opencode/.setup/agents.json: ${e.message}`); agentsState = null; }
    if (agentsState && typeof agentsState === 'object') {
      const original = JSON.parse(JSON.stringify(agentsState));
      const models = ensureObj(agentsState.models);
      const normalizedModels = {};
      for (const [id, val] of Object.entries(models)) {
        if (!desiredActiveAgents.has(id)) {
          actions.push(`remove stale agent model setting for inactive agent: ${id}`);
          continue;
        }
        normalizedModels[id] = val;
      }
      for (const id of desiredActiveAgents) {
        if (!Object.prototype.hasOwnProperty.call(normalizedModels, id)) {
          normalizedModels[id] = 'inherit';
          actions.push(`add inherit model setting for active agent: ${id}`);
        }
      }
      agentsState.models = normalizedModels;
      if (JSON.stringify(agentsState) !== JSON.stringify(original)) {
        plan.agentsJsonChanged = true;
        plan.agentsJson = agentsState;
      } else {
        plan.agentsJson = agentsState;
      }
    } else {
      plan.agentsJson = agentsState;
    }
  } else if (flow.steps.apply === true) {
    issues.push('.opencode/.setup/agents.json is missing — agent model settings are not configured (run /setup-agents)');
  }

  // FLOW.md
  plan.flowMdContent = flowMarkdown(flow);
  const currentFlowMd = exists(FLOW_MD) ? readText(FLOW_MD) : null;
  plan.flowMdChanged = currentFlowMd !== plan.flowMdContent;
  if (plan.flowMdChanged) actions.push(exists(FLOW_MD) ? 'update .opencode/FLOW.md from flow.json' : 'create .opencode/FLOW.md from flow.json');

  // config
  const configPath = findConfigPath();
  plan.configPath = configPath || path.join(ROOT, 'opencode.json');
  const configIsNew = !configPath;
  let config = null;
  if (configPath) {
    try { config = parseConfigFile(configPath); }
    catch (e) { issues.push(`cannot parse effective config ${path.relative(ROOT, configPath)}: ${e.message}`); }
  }
  if (config === null && !configPath) config = {};
  if (config) {
    const originalConfig = JSON.parse(JSON.stringify(config));
    const instructions = Array.isArray(config.instructions) ? [...config.instructions] : [];
    const addInstruction = (rel) => { if (!instructions.includes(rel)) instructions.push(rel); };
    addInstruction('.opencode/AGENTS.md');
    // determine ollama usage from saved models (or existing config if no state)
    let usesOllama = false;
    if (plan.agentsJson && plan.agentsJson.models) {
      for (const val of Object.values(plan.agentsJson.models)) {
        if (typeof val === 'string' && val.split('/')[0].toLowerCase() === 'ollama') usesOllama = true;
      }
    } else {
      usesOllama = instructions.includes('.opencode/providers/ollama.md');
    }
    if (usesOllama) {
      if (exists(path.join(OC, 'providers', 'ollama.md'))) addInstruction('.opencode/providers/ollama.md');
      else issues.push('.opencode/providers/ollama.md is missing but an Ollama model is configured');
    } else {
      const idx = instructions.indexOf('.opencode/providers/ollama.md');
      if (idx >= 0) instructions.splice(idx, 1);
    }
    addInstruction('.opencode/FLOW.md');
    config.instructions = instructions;
    if (!config.$schema) config.$schema = 'https://opencode.ai/config.json';

    if (plan.agentsJson && plan.agentsJson.models) {
      config.agents = ensureObj(config.agents);
      for (const [id, val] of Object.entries(plan.agentsJson.models)) {
        const entry = ensureObj(config.agents[id]);
        if (val === 'inherit') {
          if (Object.prototype.hasOwnProperty.call(entry, 'model')) {
            delete entry.model;
            if (Object.keys(entry).length === 0) delete config.agents[id];
            else config.agents[id] = entry;
          }
        } else {
          if (entry.model !== val) {
            entry.model = val;
            config.agents[id] = entry;
          }
        }
      }
      // clean model bindings for inactive kit agents
      for (const id of Object.keys(config.agents)) {
        if (desiredActiveAgents.has(id)) continue;
        const isKnownAgent = allAgentIds.includes(id);
        if (isKnownAgent && config.agents[id] && typeof config.agents[id] === 'object' && 'model' in config.agents[id]) {
          const entry = { ...config.agents[id] };
          delete entry.model;
          if (Object.keys(entry).length === 0) delete config.agents[id];
          else config.agents[id] = entry;
        }
      }
    }
    const configChanged = configIsNew || JSON.stringify(config) !== JSON.stringify(originalConfig);
    if (configChanged) {
      plan.config = config;
      plan.configChanged = true;
      plan.configIsNew = configIsNew;
      actions.push(configIsNew ? 'create root opencode.json with instructions/agents' : `update config ${path.relative(ROOT, configPath)} (instructions/agents)`);
      if (configPath && configPath.endsWith('.jsonc')) {
        plan.configJsonc = true;
        issues.push(`effective config ${path.relative(ROOT, configPath)} is JSONC; automatic sync will not rewrite it — update instructions/agents manually`);
      }
    }
  }

  // detect backup-worthy action list; flowJson changes etc
  return plan;
}

function applyPlan(plan, stamp) {
  const backups = [];
  const doBackup = (file) => {
    if (exists(file)) {
      const b = backupPath(file, stamp);
      fs.copyFileSync(file, b);
      backups.push(path.relative(ROOT, b));
    }
  };
  // moves first (skills, agents, then commands)
  for (const list of [plan.skillMoves, plan.commandMoves, plan.setupMoves, plan.agentMoves]) {
    for (const m of list || []) {
      if (!exists(m.from)) {
        plan.issues.push(`cannot move missing path: ${path.relative(ROOT, m.from)}`);
        continue;
      }
      if (exists(m.to)) {
        plan.issues.push(`target already exists: ${path.relative(ROOT, m.to)}`);
        continue;
      }
      mkdirp(path.dirname(m.to));
      fs.renameSync(m.from, m.to);
    }
  }
  // agents.json (write before config so config uses normalized state if needed; plan already computed)
  if (plan.agentsJsonChanged && plan.agentsJson) {
    doBackup(AGENTS_JSON);
    plan.agentsJson.updated_at = new Date().toISOString();
    fs.writeFileSync(AGENTS_JSON, formatJson(plan.agentsJson));
  }
  if (plan.flowJsonChanged && plan.flowJson) {
    doBackup(FLOW_JSON);
    plan.flowJson.updated_at = new Date().toISOString();
    fs.writeFileSync(FLOW_JSON, formatJson(plan.flowJson));
  }
  if (plan.flowMdChanged) {
    doBackup(FLOW_MD);
    fs.writeFileSync(FLOW_MD, plan.flowMdContent);
  }
  if (plan.configChanged && plan.config && !plan.configJsonc) {
    if (!plan.configIsNew) doBackup(plan.configPath);
    mkdirp(path.dirname(plan.configPath));
    fs.writeFileSync(plan.configPath, formatJson(plan.config));
  }
  return backups;
}

function main() {
  const mode = process.argv[2] || 'check';
  const plan = buildPlan();
  if (plan.notConfigured) {
    const present = plan.presentSetupConfigs || [];
    const missing = plan.missingSetupConfigs || SETUP_CONFIG_FILES;
    if (present.length > 0) {
      const detail = `setup configs incomplete — present: ${present.join(', ')}; missing: ${missing.join(', ')}`;
      if (mode === 'sync') {
        console.log(`SETUP_SYNC: cannot sync — ${detail}. Copy the missing files into .opencode/.setup/ or run /setup-flow.`);
      } else {
        console.log(`SETUP_CHECK: ${detail}. Run /setup-flow or copy the missing setup files and run /setup-sync.`);
      }
      process.exit(1);
    }
    if (mode === 'sync') {
      console.log('SETUP_SYNC: no setup configs found in .opencode/.setup/ (flow.json, agents.json, settings.json). Run /setup-flow first, or copy the setup folder (.opencode/.setup/) from another project into this project, then run /setup-sync.');
      process.exit(1);
    }
    console.log('SETUP_CHECK: no setup configs found in .opencode/.setup/ (flow.json, agents.json, settings.json). Run /setup-flow first, or copy the setup folder (.opencode/.setup/) from another project and run /setup-sync.');
    process.exit(0);
  }
  if (mode === 'check') {
    const problems = [];
    for (const m of plan.skillMoves || []) problems.push(`skill "${m.name}" should be ${m.to.startsWith(SKILLS + path.sep) ? 'enabled' : 'disabled'} (move ${path.relative(ROOT, m.from)} -> ${path.relative(ROOT, m.to)})`);
    for (const m of plan.commandMoves || []) problems.push(`command /${m.name} should be ${m.to.startsWith(CMDS + path.sep) ? 'enabled' : 'disabled'}`);
    for (const m of plan.setupMoves || []) problems.push(`setup command /${m.name} should be ${m.to.startsWith(CMDS + path.sep) ? 'active' : 'disabled'}`);
    for (const m of plan.agentMoves || []) problems.push(`agent "${m.name}" should be ${m.to.startsWith(AGENTS + path.sep) ? 'enabled' : 'disabled'}`);
    if (plan.flowJsonChanged) problems.push('flow.json is missing normalized fields or defaults');
    if (plan.agentsJsonChanged) problems.push('agents.json models do not match active agents (stale/missing entries)');
    if (plan.flowMdChanged) problems.push('FLOW.md is missing or out of sync with flow.json');
    if (plan.configChanged) problems.push(`effective config is missing synced instructions/agents (${path.relative(ROOT, plan.configPath)})`);
    for (const i of plan.issues) problems.push(i);
    if (problems.length === 0) {
      console.log('SETUP_CHECK: ok — setup state matches project files.');
      process.exit(0);
    }
    console.log(`SETUP_CHECK: ${problems.length} issue(s) found:`);
    for (const p of problems) console.log(`  - ${p}`);
    console.log('Run /setup-sync to bring project files and setup state back in sync.');
    process.exit(1);
  }
  if (mode === 'sync') {
    if (plan.issues.length > 0 && !plan.actions.length && !plan.flowJsonChanged && !plan.flowMdChanged && !plan.configChanged) {
      console.log('SETUP_SYNC: nothing applied — issues found:');
      for (const i of plan.issues) console.log(`  - ${i}`);
      process.exit(1);
    }
    const beforeActions = [...plan.actions];
    const backups = applyPlan(plan, nowStamp());
    console.log(`SETUP_SYNC: ${beforeActions.length ? 'applied ' + beforeActions.length + ' change(s)' : 'no changes needed'}`);
    for (const a of beforeActions) console.log(`  - ${a}`);
    if (backups.length) console.log('Backups: ' + backups.join(', '));
    const verify = buildPlan();
    const remaining = [];
    if (verify.skillMoves?.length) remaining.push(...verify.skillMoves.map((m) => `skill ${m.name} not in desired location`));
    if (verify.commandMoves?.length) remaining.push(...verify.commandMoves.map((m) => `command /${m.name} not in desired location`));
    if (verify.setupMoves?.length) remaining.push(...verify.setupMoves.map((m) => `setup command /${m.name} not in desired location`));
    if (verify.agentMoves?.length) remaining.push(...verify.agentMoves.map((m) => `agent ${m.name} not in desired location`));
    if (verify.flowJsonChanged) remaining.push('flow.json still needs normalization');
    if (verify.agentsJsonChanged) remaining.push('agents.json still out of sync');
    if (verify.flowMdChanged) remaining.push('FLOW.md still out of sync');
    if (verify.configChanged) remaining.push('config still out of sync');
    if (verify.issues?.length) remaining.push(...verify.issues);
    if (remaining.length === 0) {
      console.log('SETUP_SYNC: ok — setup state and project files are in sync.');
      process.exit(0);
    }
    console.log('SETUP_SYNC: completed with remaining issues:');
    for (const r of remaining) console.log(`  - ${r}`);
    process.exit(1);
  }
  console.error('Usage: setup-state.js check|sync');
  process.exit(2);
}

main();
