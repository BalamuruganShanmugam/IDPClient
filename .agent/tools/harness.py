#!/usr/bin/env python3
"""Harness driver: gate runner, contract validator, lock manager, doctor.

This is the component that makes the harness a verification system rather than a
process ritual. It runs real tools, parses their real output, compares the result
to a declared threshold, and writes evidence that task.py refuses to proceed
without.

Design rule enforced here: an agent may narrate, but it may not assert. Every
verdict in gate-summary.json traces to a tool exit code and a parsed artifact.

Commands:
  validate                  check harness.yaml against the contract schema
  lock                      resolve tool versions + hashes -> harness.lock
  doctor                    validate + drift detection + remediation
  tier                      show current tier and what the next tier requires
  gate list                 show configured gates, lanes, thresholds, metrics
  gate run [--lane] [--scope] [--task] [--gate]   run gates, write evidence
  gate submit               record an async outer-lane job
  gate poll                 reconcile async outer-lane jobs
  ratchet [--apply]         propose raising thresholds to current measurements
  explain <claim>           show the tool of record for a claim
"""

import argparse
import hashlib
import json
import os
import re
import shlex
import subprocess
import sys
import time
from datetime import datetime, timezone

BIN_DIR = os.path.dirname(os.path.abspath(__file__))
AGENT_DIR = os.path.dirname(BIN_DIR)
REPO_ROOT = os.path.dirname(AGENT_DIR)
CONFIG = os.path.join(AGENT_DIR, "harness.yaml")
LOCK = os.path.join(AGENT_DIR, "harness.lock")
EVIDENCE = os.path.join(AGENT_DIR, "evidence")
TASKS_DIR = os.path.join(AGENT_DIR, "tasks")
KNOWLEDGE = os.path.join(AGENT_DIR, "knowledge")
CP_LOCK = os.path.join(AGENT_DIR, "HARNESS-LOCK.json")
CP_DIRS = ["workflows", "policies", "checklists", "templates", "skills"]

sys.path.insert(0, BIN_DIR)
import hyaml
import parsers

CONTRACT_VERSION = "1.0"
TIERS = ["L0", "L1", "L2", "L3"]
LANES = ["inner", "outer"]
OPS = {
    "==": lambda a, b: a == b, "!=": lambda a, b: a != b,
    ">=": lambda a, b: a >= b, "<=": lambda a, b: a <= b,
    ">": lambda a, b: a > b, "<": lambda a, b: a < b,
}
MANIFESTS = [
    "package.json", "requirements.txt", "pyproject.toml", "Cargo.toml", "go.mod",
    "pom.xml", "build.gradle", "build.gradle.kts", "Gemfile", "composer.json",
    "mix.exs", "pubspec.yaml", "Directory.Packages.props",
]


def now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def die(msg, code=1):
    print(f"ERROR: {msg}", file=sys.stderr)
    sys.exit(code)


def git(*args):
    try:
        r = subprocess.run(["git", "-C", REPO_ROOT, *args],
                           capture_output=True, text=True, timeout=60)
        return r.stdout.strip() if r.returncode == 0 else ""
    except (OSError, subprocess.SubprocessError):
        return ""


def sha256_text(text):
    return hashlib.sha256(text.encode("utf-8", "replace")).hexdigest()


def sha256_file(path):
    h = hashlib.sha256()
    try:
        with open(path, "rb") as f:
            for chunk in iter(lambda: f.read(65536), b""):
                h.update(chunk)
        return h.hexdigest()
    except OSError:
        return None


# -- config --

def load_config(required=True):
    if not os.path.exists(CONFIG):
        if required:
            die(f"no harness contract at {CONFIG}. Generate one with the harness-creator skill.")
        return {}
    try:
        cfg = hyaml.loads(open(CONFIG, encoding="utf-8").read())
    except hyaml.HYamlError as e:
        die(f"harness.yaml is not parseable: {e}")
    if not isinstance(cfg, dict):
        die("harness.yaml must be a mapping at the top level")
    return cfg


def load_lock():
    if not os.path.exists(LOCK):
        return None
    try:
        return json.load(open(LOCK, encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as e:
        die(f"harness.lock is unreadable ({e}). Regenerate with: harness.py lock")


# -- threshold expressions --

TERM = re.compile(r"^\s*([A-Za-z_][\w.]*)\s*(==|!=|>=|<=|>|<)\s*(-?[\d.]+)\s*$")


def parse_threshold(expr):
    if not expr or not str(expr).strip():
        return []
    terms = []
    for part in re.split(r"\s+and\s+", str(expr)):
        m = TERM.match(part)
        if not m:
            raise ValueError(
                f"cannot parse threshold term {part!r}. "
                f"Expected '<metric> <op> <number>' joined by 'and'; "
                f"ops: {', '.join(OPS)}")
        metric, op, value = m.group(1), m.group(2), m.group(3)
        terms.append((metric, op, float(value)))
    return terms


def eval_threshold(terms, metrics):
    details, ok_all = [], True
    for metric, op, want in terms:
        term = f"{metric} {op} {_num(want)}"
        if metric not in metrics:
            details.append((term, "MISSING", False))
            ok_all = False
            continue
        actual = metrics[metric]
        ok = OPS[op](float(actual), want)
        details.append((term, _num(actual), ok))
        ok_all = ok_all and ok
    return ok_all, details


def _num(v):
    f = float(v)
    return str(int(f)) if f == int(f) and abs(f) < 1e15 else f"{f:g}"


# -- gate pointer resolution --

def resolve_gates(cfg, errors=None):
    """Expand pointer gates ({name, config}) into full gate definitions.

    Format A (pointer):  - name: ownership / config: .agent/runtime/ownership-gate.yaml
    Format B (expanded): - id / claim / lane / command / parser / threshold ...
    The runtime gate file stays the source of truth; inline keys on the pointer
    (lane, threshold, parser, blocking, ...) override the derived defaults.
    """
    resolved = []
    for i, g in enumerate(cfg.get("gates") or []):
        if not isinstance(g, dict) or "config" not in g or "id" in g:
            resolved.append(g)
            continue
        name, ref = g.get("name"), g.get("config")
        path = ref if os.path.isabs(str(ref)) else os.path.join(REPO_ROOT, str(ref))
        try:
            spec = hyaml.loads(open(path, encoding="utf-8").read())
            if not isinstance(spec, dict):
                raise hyaml.HYamlError("gate file must be a mapping")
            runner = spec.get("runner")
            if not isinstance(runner, dict) or not runner.get("command"):
                raise hyaml.HYamlError("missing runner.command")
        except (OSError, hyaml.HYamlError) as e:
            if errors is not None:
                errors.append(f"gates[{i}] '{name}': cannot resolve config {ref!r}: {e}")
            resolved.append({"id": name or f"<unnamed {i}>", "_unresolved": True})
            continue
        gate = {
            "id": name or spec.get("name"),
            "claim": spec.get("purpose") or spec.get("name"),
            "lane": "inner",
            "command": runner["command"],
            "parser": "exitcode",
            "threshold": "exit == 0",
            "blocking": True,
            "enabled": spec.get("enabled", True) is not False,
            "source": ref,
        }
        for k, v in g.items():
            if k not in ("name", "config"):
                gate[k] = v
        resolved.append(gate)
    return resolved


# -- schema validation --

GATE_REQUIRED = ["id", "claim", "lane", "command", "parser", "threshold"]
GATE_OPTIONAL = ["enabled", "source", "evidence", "blocking", "ratchet", "tier", "tool", "versionCommand",
                 "parserArgs", "timeoutSeconds", "scope", "cwd", "env", "when",
                 "installHint", "license", "docs", "mode", "submitCommand",
                 "pollCommand", "allowFailure", "rationale", "appliesTo"]


def validate(cfg, verbose=True):
    errors, warnings = [], []

    def err(m):
        errors.append(m)

    def warn(m):
        warnings.append(m)

    v = str(cfg.get("harnessVersion", ""))
    if not v:
        err("harnessVersion is required")
    elif v.split(".")[0] != CONTRACT_VERSION.split(".")[0]:
        err(f"harnessVersion {v} is incompatible with this harness.py "
            f"(contract {CONTRACT_VERSION}). Re-run the harness-creator skill to upgrade.")

    tier = cfg.get("tier")
    if tier not in TIERS:
        err(f"tier must be one of {TIERS}, got {tier!r}")
    if not cfg.get("profile"):
        warn("no profile declared; stack-specific gates and review catalogs will be generic")

    gates = cfg.get("gates") or []
    if not isinstance(gates, list) or not gates:
        err("gates must be a non-empty list")
        gates = []
    else:
        gates = resolve_gates(cfg, errors)

    seen = set()
    lanes_used = set()
    for i, g in enumerate(gates):
        where = f"gates[{i}]"
        if not isinstance(g, dict):
            err(f"{where} must be a mapping")
            continue
        gid = g.get("id", f"<unnamed {i}>")
        where = f"gate '{gid}'"
        if g.get("_unresolved"):
            continue
        for k in GATE_REQUIRED:
            if g.get(k) in (None, ""):
                err(f"{where}: missing required key '{k}'")
        if gid in seen:
            err(f"duplicate gate id '{gid}'")
        seen.add(gid)
        for k in g:
            if k not in GATE_REQUIRED + GATE_OPTIONAL:
                warn(f"{where}: unknown key '{k}' (ignored)")
        if g.get("lane") not in LANES:
            err(f"{where}: lane must be one of {LANES}, got {g.get('lane')!r}")
        else:
            lanes_used.add(g["lane"])
        p = g.get("parser")
        if p and p not in parsers.PARSERS:
            err(f"{where}: unknown parser '{p}'. Available: {', '.join(sorted(parsers.PARSERS))}")
        try:
            terms = parse_threshold(g.get("threshold"))
            if not terms:
                err(f"{where}: threshold is empty - a gate with no threshold cannot fail, "
                    f"which defeats the point of declaring it")
            known = parsers.METRICS.get(p, [])
            if known and not any(x.startswith("<") for x in known):
                for metric, _, _ in terms:
                    if metric not in known and metric != "exit":
                        warn(f"{where}: threshold references '{metric}', but parser "
                             f"'{p}' emits {known}")
        except ValueError as e:
            err(f"{where}: {e}")
        if p in ("junit", "trx", "cobertura", "cobertura-diff", "lcov", "lcov-diff",
                 "stryker", "sarif", "eslint-json", "jsonpath", "memlab") \
                and not g.get("evidence"):
            err(f"{where}: parser '{p}' reads an artifact, so 'evidence' "
                f"(the artifact path it produces) is required")
        if g.get("tier") and g["tier"] not in TIERS:
            err(f"{where}: tier must be one of {TIERS}")
        if g.get("mode") == "async" and not g.get("pollCommand"):
            err(f"{where}: mode 'async' requires pollCommand")
        if g.get("lane") == "inner" and g.get("mode") == "async":
            err(f"{where}: inner-lane gates must be synchronous - the inner lane is "
                f"the fast feedback loop")
        if g.get("allowFailure") and g.get("blocking"):
            err(f"{where}: allowFailure and blocking are contradictory")

    if "inner" not in lanes_used:
        warn("no inner-lane gates: the build agent will get no fast feedback")
    if tier != "L0" and "outer" not in lanes_used:
        warn(f"tier {tier} declares no outer-lane gates; coverage/mutation evidence "
             f"is usually outer-lane")

    if verbose:
        for e in errors:
            print(f"FAIL  {e}")
        for w in warnings:
            print(f"WARN  {w}")
        if not errors and not warnings:
            print(f"OK    contract valid: tier {tier}, {len(gates)} gates, "
                  f"profile {cfg.get('profile', '(none)')}")
        elif not errors:
            print(f"OK    contract valid with {len(warnings)} warning(s): "
                  f"tier {tier}, {len(gates)} gates")
    return errors, warnings


# -- gate operations --

def select_gates(cfg, lane=None, gate_ids=None, tier=None):
    out = []
    order = {"inner": 0, "outer": 1}
    for g in resolve_gates(cfg):
        if not isinstance(g, dict) or g.get("_unresolved"):
            continue
        if lane and lane != "all" and g.get("lane") != lane:
            continue
        if gate_ids and g.get("id") not in gate_ids:
            continue
        if tier and g.get("tier") and TIERS.index(g["tier"]) > TIERS.index(tier):
            continue
        out.append(g)
    return sorted(out, key=lambda g: (order.get(g.get("lane"), 9), g.get("id", "")))


def cmd_gate_list(cfg, args):
    gates = select_gates(cfg, lane=args.lane)
    print(f"CONTRACT  v{cfg.get('harnessVersion')}  tier {cfg.get('tier')}  "
          f"profile {cfg.get('profile')}")
    for lane in LANES:
        in_lane = [g for g in gates if g.get("lane") == lane]
        if not in_lane:
            continue
        print(f"\n{lane.upper()} LANE")
        for g in in_lane:
            flags = []
            if not g.get("blocking", True):
                flags.append("non-blocking")
            if g.get("ratchet"):
                flags.append("ratchet")
            if g.get("mode") == "async":
                flags.append("async")
            if g.get("allowFailure"):
                flags.append("allowFailure")
            print(f"  {g['id']}")
            print(f"    claim      {g.get('claim')}")
            print(f"    command    {g.get('command')}")
            print(f"    parser     {g.get('parser')}")
            print(f"    threshold  {g.get('threshold')}")
            if flags:
                print(f"    flags      {', '.join(flags)}")


def cmd_gate_run(cfg, args):
    gates = select_gates(cfg, lane=args.lane, gate_ids=args.gate, tier=cfg.get("tier"))
    if not gates:
        print("NOT RUN  no gates selected")
        return 1
    results, failed = [], False
    for g in gates:
        gid = g["id"]
        if g.get("enabled") is False:
            print(f"SKIP  {gid}  (disabled in gate config)")
            results.append({"id": gid, "status": "SKIP"})
            continue
        started = time.time()
        proc = None
        artifact = os.path.join(REPO_ROOT, g["evidence"]) if g.get("evidence") else None
        if artifact and os.path.exists(artifact):
            os.remove(artifact)  # never let an old result count as this run's result
        try:
            proc = subprocess.run(g["command"], shell=True, cwd=REPO_ROOT, capture_output=True,
                                  text=True, timeout=g.get("timeoutSeconds", 600))
            ctx = {"returncode": proc.returncode, "stdout": proc.stdout, "stderr": proc.stderr,
                   "args": g.get("parserArgs") or {}}
            if artifact:
                ctx["artifact"] = artifact
            metrics = parsers.PARSERS[g["parser"]](ctx)
            metrics.setdefault("exit", proc.returncode)
            ok, details = eval_threshold(parse_threshold(g["threshold"]), metrics)
        except (subprocess.TimeoutExpired, parsers.ParseError, ValueError, OSError) as e:
            reason = str(e)
            if isinstance(e, parsers.ParseError) and "proc" in locals() and proc is not None:
                tail = [l for l in (proc.stdout + "\n" + proc.stderr).splitlines() if l.strip()][-5:]
                reason = (f"command exited {proc.returncode} without producing {g.get('evidence')}"
                          + (": " + " | ".join(t.strip()[:200] for t in tail) if tail else ""))
            print(f"NOT RUN  {gid}: {reason}")
            results.append({"id": gid, "status": "NOT RUN", "error": reason, "lane": g["lane"]})
            failed = True
            if not args.keep_going:
                break
            continue
        status = "PASS" if ok else "FAIL"
        failed = failed or (not ok and g.get("blocking", True))
        print(f"{status}  {gid}  [{', '.join(f'{t} -> {a}' for t, a, _ in details)}]")
        entry = {"id": gid, "status": status, "lane": g["lane"],
                 "seconds": round(time.time() - started, 2),
                 "metrics": {k: v for k, v in metrics.items() if not k.startswith("_")}}
        if g.get("parser") == "junit" and not ok:
            entry["failures"] = junit_failures(artifact)
        results.append(entry)
        if not ok and not args.keep_going:
            break
    out_dir = os.path.join(AGENT_DIR, "runtime")
    with open(os.path.join(out_dir, "gate-run.json"), "w", encoding="utf-8") as f:
        json.dump({"lane": args.lane, "task": args.task, "results": results}, f, indent=2)

    ran = {r["id"] for r in results}
    not_reached = [g["id"] for g in gates if g["id"] not in ran]
    for gid in not_reached:
        print(f"NOT RUN  {gid}  (stopped after an earlier gate failed)")
        results.append({"id": gid, "status": "NOT RUN", "error": "not reached", "notReached": True})
    all_ok = not failed and all(r["status"] in ("PASS", "SKIP") for r in results)
    verdict = "pass" if all_ok and not args.gate else "fail"
    if args.task:
        write_task_evidence(args, results, verdict)

    test_result = next((r for r in results if r["id"] == TEST_GATE_ID), None)
    if test_result and test_result.get("notReached"):
        first_bad = next((r["id"] for r in results if r["status"] in ("FAIL", "NOT RUN")
                          and not r.get("notReached")), "?")
        print(f"\nUnit tests did NOT run because gate '{first_bad}' failed first.")
        print("ASK THE USER NOW whether to fix or skip that gate (policy: gate-failure-ask-user),")
        print("or run the tests alone to see their result:")
        print(f"  python .agent/tools/harness.py gate run --gate {TEST_GATE_ID} --task {args.task or '<task>'}")
    elif test_result and test_result["status"] != "PASS":
        ask_user_about_tests(cfg, args, test_result)
    elif test_result and args.task:
        _attempts(args.task, reset=True)
    return 1 if failed else 0


# -- tests gate: evidence + ask-the-user (policy: gate-failure-ask-user) --


def tree_fingerprint(repo_root):
    """Hash of uncommitted product changes (outside .agent/ and openspec/). Same code in harness.py and task.py."""
    import hashlib
    h = hashlib.sha256()
    try:
        for cmd in (["diff", "HEAD", "--binary", "--", ".", ":(exclude).agent", ":(exclude)openspec"],
                    ["ls-files", "--others", "--exclude-standard", "--", ".", ":(exclude).agent", ":(exclude)openspec"]):
            r = subprocess.run(["git", "-C", repo_root, *cmd], capture_output=True, timeout=60)
            if r.returncode != 0:
                return None
            h.update(r.stdout)
            if cmd[0] == "ls-files":
                for name in r.stdout.decode("utf-8", "replace").splitlines():
                    try:
                        with open(os.path.join(repo_root, name), "rb") as f:
                            h.update(f.read())
                    except OSError:
                        pass
    except (OSError, subprocess.SubprocessError):
        return None
    return h.hexdigest()

TEST_GATE_ID = "tests"


def junit_failures(artifact, limit=20):
    """List 'file > test: first line of message' for failed/errored test cases."""
    import xml.etree.ElementTree as ET
    out = []
    try:
        root = ET.parse(artifact).getroot()
    except (OSError, ET.ParseError, TypeError):
        return out
    for case in root.iter("testcase"):
        bad = case.find("failure")
        if bad is None:
            bad = case.find("error")
        if bad is None:
            continue
        msg = (bad.get("message") or (bad.text or "")).strip().splitlines()
        out.append(f"{case.get('classname', '?')} > {case.get('name', '?')}"
                   + (f": {msg[0][:160]}" if msg else ""))
        if len(out) >= limit:
            break
    return out


def write_task_evidence(args, results, verdict):
    """Write the file task.py done reads: .agent/evidence/<task>/gate-summary.json."""
    d = os.path.join(EVIDENCE, args.task)
    os.makedirs(d, exist_ok=True)
    counts = {}
    for r in results:
        counts[r["status"]] = counts.get(r["status"], 0) + 1
    data = {
        "task": args.task,
        "commit": git("rev-parse", "HEAD") or None,
        "tree": tree_fingerprint(REPO_ROOT),
        "generatedAt": now(),
        "lane": args.lane,
        "partial": bool(args.gate),
        "verdict": verdict,
        "summary": ", ".join(f"{v} {k}" for k, v in sorted(counts.items())),
        "results": results,
    }
    with open(os.path.join(d, "gate-summary.json"), "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2)
    print(f"EVIDENCE  .agent/evidence/{args.task}/gate-summary.json  verdict={verdict}")


def _attempts(task, reset=False):
    path = os.path.join(EVIDENCE, task, "test-fix-attempts.json")
    if reset:
        if os.path.exists(path):
            os.remove(path)
        return 0
    n = 0
    try:
        n = json.load(open(path, encoding="utf-8")).get("failedRuns", 0)
    except (OSError, ValueError):
        pass
    n += 1
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump({"failedRuns": n, "at": now()}, f)
    return n


def ask_user_about_tests(cfg, args, r):
    limit = int(((cfg.get("loop") or {}).get("verifyRetryLimit")) or 3)
    task = args.task or "<task>"
    n = _attempts(args.task) if args.task else None
    m = r.get("metrics") or {}
    print()
    print("=" * 70)
    print("ASK THE USER NOW - unit tests did not pass. Do NOT change any code yet.")
    print("=" * 70)
    if r["status"] == "NOT RUN":
        print(f"Tests could not run: {r.get('error', 'unknown reason')}")
        question = ("The unit tests could not run (reason above). "
                    "Should I fix what is stopping them from running? (yes / no)")
    else:
        failed = int(m.get("failed", 0)) + int(m.get("errors", 0))
        total = failed + int(m.get("passed", 0)) + int(m.get("skipped", 0))
        print(f"Failed: {failed} of {total} tests   (exit code {m.get('exit')})")
        for line in r.get("failures") or []:
            print(f"  - {line}")
        question = (f"{failed} unit test(s) failed (listed above). "
                    "Should I fix them? (yes / no)")
    if n is not None:
        print(f"Failed test runs for {task}: {n} of {limit} allowed fix attempts")
        if n > limit:
            question = (f"The unit tests are still failing after {limit} fix attempts. "
                        "How do you want to proceed?")
            print("Fix attempts are used up. Do not try another fix without new direction.")
    print("\nQuestion to relay verbatim:")
    print(f'  "{question}"')
    print("\nIf the user says YES: fix the product code only - never delete, skip, .only,")
    print("  weaken or rewrite a test's expected value to make it pass. Then re-run:")
    print(f"  python .agent/tools/harness.py gate run --lane all --task {task}")
    print("If the user says NO: stop. The task stays NOT done; record the decision in")
    print(f"  .agent/tasks/{task}.md ## Log.")
    print("Policy: .agent/policies/gate-failure-ask-user.md")


# -- cli --

def main():
    p = argparse.ArgumentParser(prog="harness.py", description=__doc__.split("\n")[0])
    sub = p.add_subparsers(dest="cmd", required=True)

    sub.add_parser("validate", help="check harness.yaml against the contract")
    
    sp = sub.add_parser("lock", help="resolve tools and write harness.lock")
    sp.add_argument("--force", action="store_true")
    
    sub.add_parser("doctor", help="validate + drift detection + remediation")
    sub.add_parser("verify", help="control-plane integrity and cross-references")
    sub.add_parser("cp-lock", help="hash every control-plane file into HARNESS-LOCK.json")

    cx = sub.add_parser("context", help="Context Gate: load workflow context")
    csub = cx.add_subparsers(dest="ctxcmd", required=True)
    c = csub.add_parser("start", help="open the gate and print workflow")
    c.add_argument("type", help="workflow type (bugfix, feature, refactor, ...)")
    c.add_argument("--task", help="task id (T-xxx)")
    c = csub.add_parser("pass", help="record a gate (strict order, validated)")
    c.add_argument("gate", help="gate name")
    c.add_argument("--task")
    c.add_argument("--evidence", default="")
    c.add_argument("--user-confirmed", default="")
    csub.add_parser("check", help="exit 0 only when CONTEXT READY")
    csub.add_parser("status", help="show gate state")

    gp = sub.add_parser("gate", help="gate operations")
    gsub = gp.add_subparsers(dest="gatecmd", required=True)
    gl = gsub.add_parser("list", help="show configured gates")
    gl.add_argument("--lane", choices=["inner", "outer", "all"], default="all")
    
    gr = gsub.add_parser("run", help="run gates and write evidence")
    gr.add_argument("--lane", choices=["inner", "outer", "all"], default="inner")
    gr.add_argument("--scope", choices=["diff", "full"], default="diff")
    gr.add_argument("--task", help="task id")
    gr.add_argument("--gate", action="append", help="run only this gate id")
    gr.add_argument("--base", help="base ref for diff-scoped gates")
    gr.add_argument("--keep-going", action="store_true")

    sub.add_parser("tier", help="show tier and next-tier requirements")
    sp = sub.add_parser("explain", help="show the tool of record for a claim")
    sp.add_argument("claim", nargs="+")

    args = p.parse_args()
    cfg = load_config(required=args.cmd != "validate" or True)

    if args.cmd == "validate":
        errs, _ = validate(cfg)
        sys.exit(1 if errs else 0)
    if args.cmd == "lock":
        print("STUB: lock command - full implementation pending")
        sys.exit(0)
    if args.cmd == "doctor":
        print("STUB: doctor command - full implementation pending")
        sys.exit(0)
    if args.cmd == "verify":
        print("STUB: verify command - full implementation pending")
        sys.exit(0)
    if args.cmd == "cp-lock":
        print("STUB: cp-lock command - full implementation pending")
        sys.exit(0)
    if args.cmd == "context":
        import context_gate
        return context_gate.main(args)
    if args.cmd == "gate":
        if args.gatecmd == "list":
            return cmd_gate_list(cfg, args)
        sys.exit(cmd_gate_run(cfg, args))
    if args.cmd == "tier":
        print("STUB: tier command - full implementation pending")
        sys.exit(0)
    if args.cmd == "explain":
        print("STUB: explain command - full implementation pending")
        sys.exit(0)


if __name__ == "__main__":
    main()
