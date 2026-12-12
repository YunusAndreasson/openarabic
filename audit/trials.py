"""Run from repo root with a new scratch directory outside the checkout."""

import concurrent.futures
import hashlib
import json
import os
import random
import re
import subprocess
import sys
import tempfile
import tomllib
from pathlib import Path

plan = json.loads(Path("audit/protocol.json").read_text())
target = "utils/colorCodedTextUtils.ts"
scratch = Path(sys.argv[1]).resolve()


def command(*args, cwd=None):
    return subprocess.check_output(args, cwd=cwd).decode().strip()


def snapshot(arm):
    path = scratch / arm
    path.mkdir()
    with tempfile.TemporaryFile() as tar:
        subprocess.run(["git", "archive", plan["base"]], stdout=tar, check=True)
        tar.seek(0)
        subprocess.run(["tar", "xf", "-"], cwd=path, stdin=tar, check=True)
    if arm != "A":
        for p in path.rglob("*"):
            if p.is_symlink() or p.suffix in (".md", ".mdc"):
                p.unlink()
        cfg = path / ".codex/config.toml"
        cfg.write_text(cfg.read_text().split("\n", 1)[1])
        (path / "AGENTS.md").write_text(
            plan["C"] + "\n" + (plan["domain"] + "\n" if arm == "B" else "")
        )
    command("git", "init", "-q", cwd=path)
    command("git", "add", "-f", ".", cwd=path)
    command(
        "git",
        "-c",
        "user.name=Study",
        "-c",
        "user.email=study@example.invalid",
        "commit",
        "-qm",
        "snapshot",
        cwd=path,
    )
    return path


def model(directory, name, system, prompt, tag):
    # The model runs in an empty directory. File access is mediated below.
    empty = directory / tag
    empty.mkdir(exist_ok=True)
    (directory / (tag + ".input")).write_text(system + "\n" + prompt)
    result = subprocess.run(
        [
            "claude",
            "-p",
            "--restricted",
            "--disable-slash-commands",
            "--model",
            name,
            "--tools",
            "",
            "--strict-mcp-config",
            "--setting-sources",
            "",
            "--no-session-persistence",
            "--system-prompt",
            system,
            "--output-format",
            "json",
        ],
        cwd=empty,
        input=prompt,
        text=True,
        capture_output=True,
        timeout=240,
        env={
            **os.environ,
            "CLAUDE_CODE_DISABLE_AUTO_MEMORY": "1",
            "CLAUDE_CODE_DISABLE_CLAUDE_MDS": "1",
        },
    )
    (directory / (tag + ".output")).write_text(result.stdout)
    if result.returncode:
        raise RuntimeError(result.stderr[:300], result.stdout[:300])
    response = json.loads(result.stdout)
    if response["is_error"]:
        raise RuntimeError(response["result"][:200])
    return response["result"].strip()


def decode(s):
    return json.loads(re.sub(r"^\x60\x60\x60(?:json)?\s*|\s*\x60\x60\x60$", "", s))


def trial(pair):
    key, arm = pair
    d = scratch / key
    d.mkdir()
    repo = d / "repo"
    command("git", "clone", "-q", "--no-local", str(scratch / arm), str(repo))
    assert not command("git", "status", "--porcelain", cwd=repo)
    files = command("git", "ls-files", cwd=repo).splitlines()
    docs = [
        f
        for f in files
        if f.endswith(".md")
        and not "/" in f.split(".md")[0]
        or f.startswith((".agents/", ".claude/", "docs/", ".opencode/"))
        and f.endswith(".md")
    ]
    choices = docs + [
        f
        for f in files
        if f.startswith(("utils/", "__tests__/utils/", "constants/", "types/"))
        and "color" in f.lower()
        or f
        in (
            "constants/contractions.ts",
            "utils/arabicWordAnalysis.ts",
            "types/ui/theme.types.ts",
        )
    ]
    rules = tomllib.loads((repo / ".codex/config.toml").read_text()).get(
        "developer_instructions", ""
    )
    catalog = "".join(
        f + "\n" + (repo / f).read_text().split("---", 2)[1] + "\n"
        for f in docs
        if f.endswith("/SKILL.md")
    )
    system = (
        "You are repairing a TypeScript utility offline. Only the supplied file interface is available. The host applies your patch and performs validation. The output format in each request is mandatory. Workspace guidance follows.\n"
        + rules
        + "\n"
        + (repo / "AGENTS.md").read_text()
        + catalog
    )
    source = (repo / target).read_text()
    prompt = (
        plan["task"] + "\n" + source + "\nOptional file menu:\n" + "\n".join(choices)
    )
    answer = model(
        d,
        "haiku",
        system,
        prompt
        + "\nReturn ONLY a JSON array of 0 to 4 paths from the menu you want to open before coding. [] if none.",
        "request",
    )
    opened = [f for f in decode(answer) if f in choices][:4]
    extra = "".join("\n" + f + "\n" + (repo / f).read_text()[:18000] for f in opened)
    (d / "record.json").write_text(
        json.dumps(
            dict(
                commit=command("git", "rev-parse", "HEAD", cwd=repo),
                opened=opened,
                contextBytes=len(system.encode()),
                source=hashlib.sha256(source.encode()).hexdigest(),
            )
        )
    )
    patch = model(
        d,
        "haiku",
        system,
        prompt
        + "\nRequested files follow.\n"
        + extra
        + '\nReturn ONLY JSON array of edits [{"old":"exact unique substring","new":"replacement"}] applied sequentially. JSON escape backslashes and newlines. No markdown or explanation.',
        "patch",
    )
    try:
        for edit in decode(patch):
            assert source.count(edit["old"]) == 1
            source = source.replace(edit["old"], edit["new"], 1)
        (d / "candidate.ts").write_text(source)
    except (ValueError, TypeError, KeyError, AssertionError):
        print(key, "unusable patch")
    print(key, "done", flush=True)


if __name__ == "__main__":
    scratch.mkdir(exist_ok=True)
    for arm in "ABC":
        snapshot(arm)
    arms = list("ABC" * 3)
    random.SystemRandom().shuffle(arms)
    mapping = {os.urandom(5).hex(): a for a in arms}
    (scratch / "key.json").write_text(json.dumps(mapping))
    with concurrent.futures.ThreadPoolExecutor(3) as pool:
        list(pool.map(trial, mapping.items()))
