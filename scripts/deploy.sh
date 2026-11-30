#!/usr/bin/env bash
# Deploy the dashboard from GitHub: SSH to the Proxmox host and run the IdaLab Ansible role,
# which pulls origin/main into CT 108, installs requirements and restarts the service.
#
# Usage (Git Bash):  scripts/deploy.sh
# Settings (env vars, all optional):
#   DEPLOY_HOST   SSH target                      default: bezonce@192.168.0.4
#   IDALAB_DIR    IdaLab repo on that host        default: /home/bezonce/git/IdaLab
#   DEPLOY_SUDO   "1" = run ansible with sudo     default: off
#   DASHBOARD_URL checked after the deploy        default: http://main.home.arpa
#   SSH_BIN       ssh client                      default: Windows OpenSSH (it has the agent keys)
set -euo pipefail

DEPLOY_HOST="${DEPLOY_HOST:-bezonce@192.168.0.4}"
IDALAB_DIR="${IDALAB_DIR:-/home/bezonce/git/IdaLab}"
DASHBOARD_URL="${DASHBOARD_URL:-http://main.home.arpa}"
SUDO=""
[ "${DEPLOY_SUDO:-}" = "1" ] && SUDO="sudo "
# Git Bash's own ssh can't see the keys loaded in the Windows ssh-agent
WIN_SSH="/c/Windows/System32/OpenSSH/ssh.exe"
SSH_BIN="${SSH_BIN:-$([ -x "$WIN_SSH" ] && echo "$WIN_SSH" || echo ssh)}"

cd "$(dirname "$0")/.."

# --- 1. What will be deployed: the server pulls main from GitHub, not this working copy.
#        Read it over HTTPS (public repo), so no GitHub SSH key is needed on this machine.
repo_url="$(git remote get-url origin | sed -E 's#^git@github\.com:#https://github.com/#')"
remote_sha="$(GIT_TERMINAL_PROMPT=0 git ls-remote "$repo_url" refs/heads/main | cut -f1)"
[ -n "$remote_sha" ] || { echo "Could not read main from $repo_url"; exit 1; }
if git cat-file -e "$remote_sha^{commit}" 2>/dev/null; then
    target="$(git log -1 --format='%h %s' "$remote_sha")"
else
    target="${remote_sha:0:7} (not in your local copy)"
fi
echo "Deploying main from GitHub: $target"

if [ -n "$(git status --porcelain)" ]; then
    echo "  note: you have uncommitted changes; they are NOT deployed."
fi
if ! git merge-base --is-ancestor HEAD "$remote_sha" 2>/dev/null; then
    echo "  note: your current commit ($(git rev-parse --short HEAD) on $(git branch --show-current)) is not on GitHub main yet."
    read -r -p "  Deploy GitHub main anyway? [y/N] " answer
    [[ "$answer" =~ ^[Yy]$ ]] || { echo "Cancelled."; exit 1; }
fi

# --- 2. Run the Ansible role on the Proxmox host (-t: allows password / sudo prompts)
echo "Running Ansible on $DEPLOY_HOST ..."
"$SSH_BIN" -t "$DEPLOY_HOST" \
    "cd $IDALAB_DIR/ansible && ${SUDO}ansible-playbook site.yml --tags dashboard --limit dashboard -e dashboard_update=true"

# --- 3. Wait for Streamlit to answer again
echo -n "Waiting for $DASHBOARD_URL "
for _ in $(seq 1 20); do
    if [ "$(curl -s -m 3 "$DASHBOARD_URL/_stcore/health" || true)" = "ok" ]; then
        echo " up."
        echo "Deployed: $target"
        exit 0
    fi
    echo -n "."
    sleep 3
done
echo " no answer after 60 s. Check on the host: pct exec 108 -- journalctl -u dashboard -n 50"
exit 1
