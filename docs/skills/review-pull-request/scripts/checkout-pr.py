#!/usr/bin/env python3
"""Check a GitHub pull request out into a temp directory for review."""

from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import urllib.error
import urllib.request
from pathlib import Path

JIRA_KEY = re.compile(r"\b([A-Z][A-Z0-9]+-\d+)\b")
BROWSE_URL = re.compile(
    r"(https://[^\s)>\]\"']+/browse/([A-Z][A-Z0-9]+-\d+))"
)
PR_URL = re.compile(
    r"https://github\.com/[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+/pull/\d+"
)
PR_PAGE = re.compile(
    r"github\.com[:/](?P<owner>[^/]+)/(?P<repo>[^/]+?)/pull/(?P<num>\d+)"
)
DENY_PROJECTS = {
    "AES",
    "BSD",
    "CSS",
    "CSV",
    "CVE",
    "DES",
    "DNS",
    "FIXME",
    "GPL",
    "HTML",
    "HTTP",
    "HTTPS",
    "ISO",
    "JSON",
    "MD",
    "MIT",
    "NOTE",
    "PDF",
    "PR",
    "RFC",
    "RSA",
    "SHA",
    "SQL",
    "SSH",
    "SSL",
    "TCP",
    "TLS",
    "TODO",
    "UDP",
    "UTF",
    "WIP",
    "XML",
    "YAML",
}


def die(message: str, code: int = 1) -> None:
    print(f"error: {message}", file=sys.stderr)
    raise SystemExit(code)


def git_env() -> dict[str, str]:
    env = os.environ.copy()
    env["GIT_SSH_COMMAND"] = "ssh -o BatchMode=yes -o ConnectTimeout=15"
    env["GIT_TERMINAL_PROMPT"] = "0"
    return env


def run(cmd: list[str], env: dict[str, str]) -> None:
    subprocess.run(cmd, check=True, env=env)


def capture(cmd: list[str], env: dict[str, str]) -> str:
    result = subprocess.run(
        cmd,
        check=True,
        env=env,
        text=True,
        stdout=subprocess.PIPE,
    )
    return result.stdout


def parse_pr_url(url: str) -> tuple[str, str, str]:
    match = PR_PAGE.search(url)
    if not match:
        die(
            "expected a GitHub pull request URL "
            "(https://github.com/owner/repo/pull/123)",
            code=2,
        )
    repo = match.group("repo")
    if repo.endswith(".git"):
        repo = repo[: -len(".git")]
    return match.group("owner"), repo, match.group("num")


def canonical_pr(owner: str, repo: str, num: str) -> str:
    return f"https://github.com/{owner}/{repo}/pull/{num}"


def github_headers() -> dict[str, str]:
    headers = {
        "Accept": "application/vnd.github+json",
        "User-Agent": "pr-review-skill",
        "X-GitHub-Api-Version": "2022-11-28",
    }
    token = os.environ.get("GH_TOKEN") or os.environ.get("GITHUB_TOKEN")
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return headers


def fetch_json(url: str) -> object | None:
    request = urllib.request.Request(url, headers=github_headers())
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            return json.load(response)
    except urllib.error.HTTPError as error:
        print(f"warning: GitHub API returned {error.code} for {url}", file=sys.stderr)
    except urllib.error.URLError as error:
        print(f"warning: GitHub API unreachable ({error.reason})", file=sys.stderr)
    return None


def project_of(key: str) -> str:
    return key.rsplit("-", 1)[0]


def extract_refs(text: str, current: str) -> tuple[dict[str, str], list[str]]:
    jira: dict[str, str] = {}
    for browse, key in BROWSE_URL.findall(text):
        jira[key] = browse
    for key in JIRA_KEY.findall(text):
        if project_of(key) in DENY_PROJECTS:
            continue
        jira.setdefault(key, "")

    linked: list[str] = []
    seen: set[str] = set()
    current_norm = current.rstrip("/").lower()
    for raw in PR_URL.findall(text):
        cleaned = raw.rstrip("/")
        if cleaned.lower() == current_norm:
            continue
        if cleaned not in seen:
            seen.add(cleaned)
            linked.append(cleaned)
    return jira, linked


def try_clone(
    owner: str,
    repo: str,
    dest: Path,
    branch: str | None,
    env: dict[str, str],
) -> bool:
    remotes = (
        ("SSH", f"git@github.com:{owner}/{repo}.git"),
        ("HTTPS", f"https://github.com/{owner}/{repo}.git"),
    )
    for label, remote in remotes:
        if dest.exists():
            shutil.rmtree(dest)
        cmd = [
            "git",
            "clone",
            "--filter=blob:none",
            "--no-checkout",
            "--no-tags",
            "--single-branch",
        ]
        if branch:
            cmd.extend(["--branch", branch])
        cmd.extend([remote, str(dest)])
        print(f"cloning {owner}/{repo} via {label}", file=sys.stderr)
        try:
            run(cmd, env)
            return True
        except subprocess.CalledProcessError:
            print(f"{label} clone failed", file=sys.stderr)
    return False


def clone_repo(
    owner: str,
    repo: str,
    dest: Path,
    branch: str | None,
    env: dict[str, str],
) -> None:
    if try_clone(owner, repo, dest, branch, env):
        return
    if branch and try_clone(owner, repo, dest, None, env):
        print(
            f"warning: cloned the default branch instead of {branch}",
            file=sys.stderr,
        )
        return
    die(f"could not clone {owner}/{repo}")


def has_ref(dest: Path, ref: str, env: dict[str, str]) -> bool:
    result = subprocess.run(
        ["git", "-C", str(dest), "rev-parse", "--verify", "--quiet", ref],
        env=env,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    return result.returncode == 0


def default_branch(dest: Path, env: dict[str, str]) -> str:
    ref = capture(
        [
            "git",
            "-C",
            str(dest),
            "symbolic-ref",
            "--short",
            "refs/remotes/origin/HEAD",
        ],
        env,
    ).strip()
    return ref.split("/", 1)[1]


def ensure_base(dest: Path, base: str, env: dict[str, str]) -> str:
    if has_ref(dest, f"origin/{base}", env):
        return base
    print(f"fetching base branch {base}", file=sys.stderr)
    try:
        run(
            [
                "git",
                "-C",
                str(dest),
                "fetch",
                "origin",
                f"{base}:refs/remotes/origin/{base}",
            ],
            env,
        )
    except subprocess.CalledProcessError:
        print(f"warning: could not fetch base {base}", file=sys.stderr)
        return default_branch(dest, env)
    return base


def checkout_pr(dest: Path, num: str, env: dict[str, str]) -> None:
    print(f"fetching pull/{num}/head", file=sys.stderr)
    try:
        run(
            [
                "git",
                "-C",
                str(dest),
                "fetch",
                "origin",
                f"pull/{num}/head:pr-{num}",
            ],
            env,
        )
    except subprocess.CalledProcessError:
        die(
            f"could not fetch pull/{num}/head. "
            "Check the URL and that you can access the repo."
        )
    run(["git", "-C", str(dest), "checkout", "-q", f"pr-{num}"], env)


def commit_messages(commits_api: object) -> list[str]:
    if not isinstance(commits_api, list):
        return []
    messages: list[str] = []
    for item in commits_api:
        if not isinstance(item, dict):
            continue
        message = ((item.get("commit") or {}).get("message") or "").strip()
        if message:
            messages.append(message)
    return messages


def file_names_from_api(files_api: object) -> list[str]:
    if not isinstance(files_api, list):
        return []
    return [
        item["filename"]
        for item in files_api
        if isinstance(item, dict) and item.get("filename")
    ]


def comment_lines(comments: object) -> list[str]:
    if not isinstance(comments, list):
        return []
    lines: list[str] = []
    for comment in comments[:50]:
        if not isinstance(comment, dict):
            continue
        path = comment.get("path") or "?"
        line = comment.get("line") or comment.get("original_line") or "?"
        user = (comment.get("user") or {}).get("login") or "?"
        body = (comment.get("body") or "").replace("\r\n", "\n").strip()
        if len(body) > 500:
            body = body[:500].rstrip() + "..."
        body = body.replace("\n", " ")
        lines.append(f"- `{path}:{line}` @{user}: {body}")
    return lines


def write_context(
    path: Path,
    *,
    url: str,
    title: str,
    author: str,
    base: str,
    head: str,
    draft: str,
    repo_dir: str,
    diff_file: str,
    jira: dict[str, str],
    linked: list[str],
    commits: str,
    files: str,
    diff_stat: str,
    body: str,
    existing: list[str],
) -> None:
    jira_lines = ["(none)"]
    if jira:
        jira_lines = []
        for key in sorted(jira):
            browse = jira[key]
            if browse:
                jira_lines.append(f"- {key} — {browse}")
            else:
                jira_lines.append(f"- {key} — (no browse URL in the pull request)")
    linked_lines = ["(none)"] if not linked else [f"- {item}" for item in linked]
    existing_lines = ["(none)"] if not existing else existing
    text = "\n".join(
        [
            "# PR context",
            "",
            f"- URL: {url}",
            f"- Title: {title}",
            f"- Author: {author}",
            f"- Base: {base}",
            f"- Head: {head}",
            f"- Draft: {draft}",
            f"- Repo dir: {repo_dir}",
            f"- Diff: {diff_file}",
            "",
            "## Jira",
            "",
            *jira_lines,
            "",
            "## Linked pull requests",
            "",
            *linked_lines,
            "",
            "## Commits",
            "",
            commits.strip() or "(none)",
            "",
            "## Files",
            "",
            files.strip() or "(none)",
            "",
            "## Diff stat",
            "",
            diff_stat.strip() or "(none)",
            "",
            "## Existing review comments",
            "",
            *existing_lines,
            "",
            "## Description",
            "",
            body.strip() or "(empty)",
            "",
        ]
    )
    path.write_text(text, encoding="utf-8")


def emit(
    *,
    work_dir: Path,
    repo_dir: str,
    context_file: Path,
    diff_file: str,
    url: str,
    title: str,
    base: str,
    head: str,
    jira: dict[str, str],
    linked: list[str],
    changed_files: int,
    diff_lines: int,
) -> None:
    keys = " ".join(sorted(jira)) if jira else "none"
    print(f"work_dir: {work_dir}")
    print(f"repo_dir: {repo_dir}")
    print(f"context_file: {context_file}")
    print(f"diff_file: {diff_file}")
    print(f"url: {url}")
    print(f"title: {title}")
    print(f"base: {base}")
    print(f"head: {head}")
    print(f"jira_keys: {keys}")
    if linked:
        for item in linked:
            print(f"linked_pr: {item}")
    else:
        print("linked_pr: none")
    print(f"changed_files: {changed_files}")
    print(f"diff_lines: {diff_lines}")


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Check a GitHub pull request out into a temp directory."
    )
    parser.add_argument("url", help="GitHub pull request URL")
    parser.add_argument(
        "--meta-only",
        action="store_true",
        help="Write metadata only; do not clone",
    )
    args = parser.parse_args()

    owner, repo, num = parse_pr_url(args.url)
    url = canonical_pr(owner, repo, num)
    env = git_env()

    pr = fetch_json(f"https://api.github.com/repos/{owner}/{repo}/pulls/{num}")
    if args.meta_only and not isinstance(pr, dict):
        die(
            "GitHub API did not return this pull request. "
            "Run without --meta-only to check it out via git."
        )

    title = "(title unavailable)"
    author = "(unknown)"
    base = ""
    head = f"pr-{num}"
    draft = "unknown"
    body = ""
    if isinstance(pr, dict):
        title = (pr.get("title") or title).replace("\n", " ")
        author = (pr.get("user") or {}).get("login") or author
        base = (pr.get("base") or {}).get("ref") or ""
        head = (pr.get("head") or {}).get("ref") or head
        draft = "yes" if pr.get("draft") else "no"
        body = pr.get("body") or ""

    commits_api = fetch_json(
        f"https://api.github.com/repos/{owner}/{repo}/pulls/{num}/commits?per_page=100"
    )
    messages = commit_messages(commits_api)
    commit_text = "\n".join(messages)

    comments = fetch_json(
        f"https://api.github.com/repos/{owner}/{repo}/pulls/{num}/comments?per_page=50"
    )
    existing = comment_lines(comments)

    work_dir = Path(tempfile.mkdtemp(prefix=f"pr-review.{repo}.{num}."))
    print(f"work_dir: {work_dir}", file=sys.stderr)
    repo_dir = ""
    diff_file = ""
    files = ""
    diff_stat = ""
    commits = ""
    patch = ""

    text_for_refs = "\n".join([title, body, commit_text])
    if not args.meta_only:
        dest = work_dir / "repo"
        clone_repo(owner, repo, dest, base or None, env)
        checkout_pr(dest, num, env)
        if not base:
            base = default_branch(dest, env)
        base = ensure_base(dest, base, env)
        diff_range = f"origin/{base}...HEAD"
        try:
            files = capture(
                ["git", "-C", str(dest), "diff", "--name-only", "-M", diff_range],
                env,
            )
            diff_stat = capture(
                ["git", "-C", str(dest), "diff", "--stat", "-M", diff_range],
                env,
            )
            patch = capture(
                ["git", "-C", str(dest), "diff", "-M", "--unified=3", diff_range],
                env,
            )
            commits = capture(
                [
                    "git",
                    "-C",
                    str(dest),
                    "log",
                    "--reverse",
                    "--stat",
                    "-M",
                    "--format=format:%h%n%n%s%n%n%b",
                    f"origin/{base}..HEAD",
                ],
                env,
            )
        except subprocess.CalledProcessError:
            die(f"could not diff origin/{base}...HEAD in {dest}")
        text_for_refs = "\n".join([text_for_refs, commits])
        diff_path = work_dir / "diff.patch"
        diff_path.write_text(patch, encoding="utf-8")
        repo_dir = str(dest)
        diff_file = str(diff_path)
    else:
        files = "\n".join(
            file_names_from_api(
                fetch_json(
                    "https://api.github.com/repos/"
                    f"{owner}/{repo}/pulls/{num}/files?per_page=100"
                )
            )
        )
        commits = "\n".join(message.splitlines()[0] for message in messages)

    jira, linked = extract_refs(text_for_refs, url)
    context_file = work_dir / "review-context.md"
    write_context(
        context_file,
        url=url,
        title=title,
        author=author,
        base=base or "(unknown)",
        head=head,
        draft=draft,
        repo_dir=repo_dir or "(not checked out)",
        diff_file=diff_file or "(not checked out)",
        jira=jira,
        linked=linked,
        commits=commits,
        files=files,
        diff_stat=diff_stat,
        body=body,
        existing=existing,
    )
    file_names = [line for line in files.splitlines() if line.strip()]
    emit(
        work_dir=work_dir,
        repo_dir=repo_dir or "(not checked out)",
        context_file=context_file,
        diff_file=diff_file or "(not checked out)",
        url=url,
        title=title,
        base=base or "(unknown)",
        head=head,
        jira=jira,
        linked=linked,
        changed_files=len(file_names),
        diff_lines=patch.count("\n"),
    )


if __name__ == "__main__":
    main()
