"""Verify the transcript boundary before unblinding and saving portable evidence."""

import hashlib
from statistics import median

from trials import Path, command, decode, json, plan, scratch, target


def read(path):
    return json.loads(path.read_text())


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def tree(repo):
    files = command("git", "ls-tree", "-r", "HEAD", cwd=repo).splitlines()
    return [
        f
        for f in files
        if not f.endswith(".md")
        and "120000 " not in f
        and not f.endswith(".codex/config.toml")
    ]


assert tree(scratch / "A") == tree(scratch / "B") == tree(scratch / "C")
for arm in "BC":
    assert (scratch / arm / ".codex/config.toml").read_text() == (
        scratch / "A/.codex/config.toml"
    ).read_text().split("\n", 1)[1]
    assert command("git", "ls-files", "*.md", cwd=scratch / arm) == "AGENTS.md"
order = read(scratch / "order.json")
grades = read(scratch / "grades.json")
mapping = read(scratch / "key.json")
judge = (scratch / "judge.input").read_text()
assert len(set(order)) == len(grades) == len(mapping) == 9
assert not any(k in judge for k in mapping)
sessions = set()
rows = []
for i, key in enumerate(order):
    d = scratch / key
    arm = mapping[key]
    rec = read(d / "record.json")
    assert rec["commit"] == command("git", "rev-parse", "HEAD", cwd=scratch / arm)
    assert rec["commit"] not in judge and not command(
        "git", "status", "--porcelain", cwd=d / "repo"
    )
    assert digest(d / "repo" / target) == rec["source"]
    turns = []
    for tag in ("request", "patch"):
        prompt = (d / (tag + ".input")).read_text()
        assert (d / "repo/AGENTS.md").read_text() in prompt
        assert ("argent rules (managed" in prompt) == (arm == "A")
        assert (plan["domain"] in prompt) == (arm == "B")
        if arm != "A":
            assert "SKILL.md" not in prompt
        if tag == "patch":
            for path in rec["opened"]:
                assert (
                    "\n" + path + "\n" + (d / "repo" / path).read_text()[:18000]
                    in prompt
                )
        output = read(d / (tag + ".output"))
        assert (
            output["session_id"] not in sessions
            and output["num_turns"] == 1
            and not output["is_error"]
        )
        sessions.add(output["session_id"])
        assert not any(output["usage"]["server_tool_use"].values())
        turns.append(
            dict(
                inputSHA256=digest(d / (tag + ".input")),
                model=list(output["modelUsage"]),
                inputTokens=sum(
                    v for k, v in output["usage"].items() if k.endswith("input_tokens")
                ),
                response=decode(output["result"]),
            )
        )
    assert rec["opened"] == turns[0]["response"]
    probes = read(d / "after.json")
    grade = grades[i]
    rows.append(
        dict(
            sample=i + 1,
            arm=arm,
            **rec,
            turns=turns,
            jsSHA256=digest(d / "after.js"),
            probes=probes,
            judge=grade,
            total=sum(probes) + grade["maintainability"] + grade["complexity"],
        )
    )
Path("audit/evidence.jsonl").write_text(
    "".join(json.dumps(r, ensure_ascii=False) + "\n" for r in rows)
)
scores = {}
for arm in "ABC":
    group = [r for r in rows if r["arm"] == arm]
    assert len(group) == 3
    vals = [r["total"] for r in group]
    scores[arm] = median(vals)
    print(
        arm,
        vals,
        scores[arm],
        median(sum(t["inputTokens"] for t in r["turns"]) for r in group),
    )
winner = "C"
for arm in "BA":
    if scores[arm] >= scores[winner] + 2:
        winner = arm
print("Selected", winner, "Judge", list(read(scratch / "judge.output")["modelUsage"]))
