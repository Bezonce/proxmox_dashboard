#!/bin/sh
# Runs on the container as root, from /opt/dashboard, after every ./deploy.sh: installs
# the Python packages and (re)starts the dashboard. Safe to run again.
# IdaLab already made the user "dashboard" and /etc/dashboard/dashboard.env (the settings
# and keys that used to be in .env).
set -eu
cd "$(dirname "$0")/.."

dpkg -s python3-venv >/dev/null 2>&1 || {
	apt-get update -qq
	DEBIAN_FRONTEND=noninteractive apt-get install -y -qq python3-venv
}

# Packages from requirements.txt, in a venv that deploy.sh keeps between deploys.
if ! .venv/bin/python -c '' 2>/dev/null; then rm -rf .venv; python3 -m venv .venv; fi
.venv/bin/pip install --quiet --disable-pip-version-check -r requirements.txt

install -m 0644 deploy/dashboard.service /etc/systemd/system/dashboard.service
systemctl daemon-reload
systemctl enable --quiet dashboard
systemctl restart dashboard

for _ in $(seq 1 40); do
	if curl -fsS -o /dev/null http://127.0.0.1:8501/_stcore/health; then
		echo "dashboard $(cat REVISION 2>/dev/null) is running"
		exit 0
	fi
	sleep 1
done
echo "The dashboard does not answer. Look at: journalctl -u dashboard -n 50" >&2
exit 1
