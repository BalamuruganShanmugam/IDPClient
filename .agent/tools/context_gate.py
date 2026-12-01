#!/usr/bin/env python3
"""Context Gate - makes "understand the goal before reading src/**" machine-checked.

Policy: .agent/policies/context-before-source.md

  harness.py context start <type> [--task T-xxx]   load the workflow + references, open the gate
  harness.py context pass  <GATE> --evidence ...   record a gate (strict order, validated)
  harness.py context check [--task T-xxx]          exit 0 only when CONTEXT READY
  harness.py context status [--task T-xxx]         show gate state

State: .agent/evidence/context/<task>.json (gitignored). task.py done refuses without it.
Honest limit: this records and validates; it cannot physically stop a host from opening a file.
"""
import json
import os
import re
import subprocess
import sys
from datetime import datetime, timezone

BIN_DIR = os.path.dirname(os.path.abspath(__file__))
AGENT_DIR = os.path.dirname(BIN_DIR)
REPO_ROOT = os.path.dirname(AGENT_DIR)
STATE_DIR = os.path.join(AGENT_DIR, "evidence", "context")
INDEX_FILE = os.path.join(AGENT_DIR, "tasks", "index.json")

BUG_TYPES = ("bugfix", "incident")
GATED_TYPES = ("bugfix", "feature", "refactor", "api-change", "performance", "security",
               "incident", "test-backfill", "dependency-upgrade", "escalation")
LOAD_NOW = {
    "bugfix": ["skills/bug-isolation/SKILL.md"],
    "incident": ["skills/bug-isolation/SKILL.md"],
}
MIN_LEN = {"REQUIREMENT": 20, "ISOLATION": 40, "SCOPE": 40, "LOCKED": 80}


def gates_for(wtype):
    return ["ORIENT", "ROUTE", "REQUIREMENT", "SPEC",
            "ISOLATION" if wtype in BUG_TYPES else "SCOPE", "LOCKED"]


def now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def die(msg, code=1):
    print(msg)
    sys.exit(code)


def load_index():
    try:
        with open(INDEX_FILE, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return {"tasks": []}


def active_tasks():
    idx = load_index()
    tasks = idx.get("tasks", idx) if isinstance(idx, dict) else idx
    return [t for t in tasks if isinstance(t, dict) and t.get("status") == "active"]


def branch():
    try:
        return subprocess.run(["git", "branch", "--show-current"], cwd=REPO_ROOT,
                              capture_output=True, text=True).stdout.strip()
    except OSError:
        return ""


def state_path(task):
    return os.path.join(STATE_DIR, f"{task}.json")


def load_state(task):
    try:
        with open(state_path(task), encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


def save_state(task, st):
    os.makedirs(STATE_DIR, exist_ok=True)
    with open(state_path(task), "w", encoding="utf-8") as f:
        json.dump(st, f, indent=2)


def resolve_task(args, need_active=True):
    if getattr(args, "task", None):
        return args.task
    act = active_tasks()
    if len(act) == 1:
        return act[0]["id"]
    if not act:
        die("No task id. Pass --task T-xxx (create one with task.py add / next).", 2)
    die("More than one active task; pass --task T-xxx.", 2)


def read(rel):
    with open(os.path.join(AGENT_DIR, rel), encoding="utf-8") as f:
        return f.read()


def binding_refs(text):
    m = re.search(r"^binding:\s*\[(.*?)\]", text, re.M)
    return [b.strip() for b in m.group(1).split(",")] if m else []


def skill_refs(text):
    return sorted(set(re.findall(r"\.agent/(skills/[\w-]+/SKILL\.md)", text)))


def cmd_start(args):
    wtype = args.type
    if wtype not in GATED_TYPES:
        die(f"'{wtype}' is not a gated workflow. Gated: {', '.join(GATED_TYPES)}", 2)
    wf = f"workflows/{wtype}.md"
    if not os.path.exists(os.path.join(AGENT_DIR, wf)):
        wf = f"workflows/{wtype}-workflow.md"
    if not os.path.exists(os.path.join(AGENT_DIR, wf)):
        die(f"missing {wf}", 2)

    act = active_tasks()
    task = args.task
    others = [t for t in act if t["id"] != task] if task else act
    if others:
        print("=" * 70)
        print("ASK THE USER NOW - do not continue, do not block or defer any task yourself.")
        print("=" * 70)
        for t in others:
            print(f"  active: {t['id']} - {t.get('title', '')}")
        print("\nQuestion to relay verbatim:")
        print('  "Task(s) above are already active (maxActive 1). Finish it, block it, or park it'
              ' so I can start this work?"')
        print("\nThen re-run: harness.py context start", wtype, "--task <id>")
        sys.exit(4)
    if not task:
        die("Pass --task T-xxx (the task for this work). Create it via task.py add, then next.", 2)

    gates = gates_for(wtype)
    st = {"task": task, "type": wtype, "gates": gates, "passed": {}, "started": now(),
          "branch": branch()}
    save_state(task, st)

    text = read(wf)
    print("#" * 70)
    print(f"# CONTEXT START - {wtype} - task {task}")
    print("# Read ALL of the following before any src/** access. src/** is LOCKED until")
    print("# `harness.py context check` prints CONTEXT READY.")
    print("#" * 70)
    print(f"\n===== WORKFLOW: {wf} (full) =====\n")
    print(text)
    for rel in LOAD_NOW.get(wtype, []):
        if os.path.exists(os.path.join(AGENT_DIR, rel)):
            print(f"\n===== REQUIRED REFERENCE (full): {rel} =====\n")
            print(read(rel))
    pols = [f"policies/{b}.md" for b in binding_refs(text)
            if os.path.exists(os.path.join(AGENT_DIR, "policies", f"{b}.md"))]
    skills = [s for s in skill_refs(text) if s not in LOAD_NOW.get(wtype, [])]
    print("\n===== REFERENCES TO OPEN WHEN THEIR STEP IS REACHED =====")
    for rel in skills + ["policies/context-before-source.md"] + pols:
        if os.path.exists(os.path.join(AGENT_DIR, rel)):
            print(f"  .agent/{rel}")
    print("  openspec/specs/INDEX.md  (if applicable to this task)")
    print("\n===== GATE ORDER (record each with: harness.py context pass <GATE> ...) =====")
    for i, g in enumerate(gates):
        print(f"  {i + 1}. {g}")
    print("\nNEXT: pass ORIENT, then ROUTE. " + (
        "At ISOLATION you must ask the user the bug-isolation questions and wait for their reply."
        if wtype in BUG_TYPES else
        "At SCOPE you must show the scope to the user and wait for their reply."))


def cmd_pass(args):
    task = resolve_task(args)
    st = load_state(task)
    if not st:
        die(f"No context for {task}. Run: harness.py context start <type> --task {task}", 2)
    gate = args.gate.upper()
    if gate not in st["gates"]:
        die(f"Unknown gate {gate} for {st['type']}. Order: {' > '.join(st['gates'])}", 2)
    if gate in st["passed"]:
        die(f"{gate} already passed.", 0)
    for g in st["gates"]:
        if g == gate:
            break
        if g not in st["passed"]:
            die(f"REFUSED: {gate} before {g}. Order: {' > '.join(st['gates'])}", 2)

    ev = (args.evidence or "").strip()
    note = ev
    if gate == "ORIENT":
        others = [t for t in active_tasks() if t["id"] != task]
        if others:
            die("REFUSED: another task is active: " + ", ".join(t["id"] for t in others) +
                ". Ask the user; never block or defer it yourself.", 4)
        note = f"branch={branch()}"
    elif gate == "ROUTE":
        if not ev.startswith("ROUTED:"):
            die('REFUSED: --evidence must be the printed line "ROUTED: <type> -> ..."', 2)
    elif gate == "SPEC":
        p = ev if os.path.isabs(ev) else os.path.join(REPO_ROOT, ev)
        if not (ev.endswith("spec.md") and "openspec/specs/" in ev.replace("\\", "/")
                and os.path.exists(p)):
            die("REFUSED: --evidence must be an existing openspec/specs/**/spec.md path", 2)
        if not re.search(r"Spec format:\*{0,2}\s*`?leaf-v3", open(p, encoding="utf-8").read()):
            die("REFUSED: spec is not leaf-v3. Run spec-repair on this one path first.", 2)
    else:
        if len(ev) < MIN_LEN.get(gate, 1):
            die(f"REFUSED: --evidence for {gate} needs at least {MIN_LEN[gate]} characters "
                f"(the actual content, not a placeholder).", 2)
    if gate in ("ISOLATION", "SCOPE"):
        uc = (args.user_confirmed or "").strip()
        if len(uc) < 2:
            die(f"REFUSED: {gate} needs --user-confirmed \"<the user's reply, quoted>\". "
                "Ask the user and wait; do not answer for them.", 2)
        st.setdefault("userConfirmations", {})[gate] = uc
    st["passed"][gate] = {"at": now(), "evidence": note[:2000]}
    save_state(task, st)
    print(f"GATE {gate}: ok")
    if gate == "LOCKED":
        print("CONTEXT READY - src/** may now be read (search-first, within the skill budget).")
    else:
        nxt = next(g for g in st["gates"] if g not in st["passed"])
        print(f"NEXT: {nxt}")


def cmd_check(args, quiet=False):
    task = resolve_task(args)
    st = load_state(task)
    if not st:
        print(f"CONTEXT NOT STARTED for {task}: src/** is LOCKED. "
              f"Run: harness.py context start <type> --task {task}")
        return 1
    missing = [g for g in st["gates"] if g not in st["passed"]]
    if missing:
        print(f"CONTEXT NOT READY for {task}: src/** is LOCKED. Pending: {', '.join(missing)}")
        return 1
    if not quiet:
        print(f"CONTEXT READY for {task} ({st['type']}).")
    return 0


def cmd_status(args):
    task = resolve_task(args)
    st = load_state(task)
    if not st:
        die(f"No context for {task}.", 1)
    print(f"{task} ({st['type']}) branch={st.get('branch')}")
    for g in st["gates"]:
        p = st["passed"].get(g)
        print(f"  [{'x' if p else ' '}] {g}" + (f"  {p['at']}" if p else ""))


def main(args):
    sub = args.ctxcmd
    if sub == "start":
        return cmd_start(args)
    if sub == "pass":
        return cmd_pass(args)
    if sub == "check":
        sys.exit(cmd_check(args))
    if sub == "status":
        return cmd_status(args)


def has_context(task_id):
    """Used by task.py done: True when CONTEXT READY for the task."""
    st = load_state(task_id)
    return bool(st) and all(g in st["passed"] for g in st["gates"])
