#!/bin/sh
# Deploys this app to its container, from your PC. The container itself (user, folders,
# settings in /etc/<app>/) is prepared by IdaLab (role app_host, IdaLab docs/apps.md).
#
# Sends the committed code (git archive HEAD) over SSH into /opt/$APP, keeps the version
# before as /opt/$APP.old, writes the commit to /opt/$APP/REVISION and runs
# deploy/install.sh there as root.
#   ./deploy.sh              deploy the last commit
#   ./deploy.sh --rollback   switch back to the version before (and again to undo)
# DEPLOY_HOST=root@... changes the target; SSH=... the ssh program (Windows: README).
set -eu
APP=dashboard
HOST=${DEPLOY_HOST:-root@192.168.0.108}
SSH=${SSH:-ssh}
cd "$(dirname "$0")"

remote() { $SSH "$HOST" "$@"; }

if [ "${1:-}" = "--rollback" ]; then
	remote "set -e; cd /opt
		test -d $APP.old || { echo 'No version before this one.' >&2; exit 1; }
		rm -rf $APP.swap; mv $APP $APP.swap; mv $APP.old $APP; mv $APP.swap $APP.old
		cd $APP && sh deploy/install.sh"
	exit
fi

if [ -n "$(git status --porcelain)" ]; then
	echo "Uncommitted changes. Commit them first: only committed code is deployed." >&2
	exit 1
fi
# Optional checks before sending anything (tests, lint). Stops the deploy if they fail.
if [ -x deploy/check.sh ]; then deploy/check.sh; fi

REV=$(git rev-parse --short HEAD)
echo "Deploying $APP $REV ($(git log -1 --format=%s)) to $HOST"
git archive --format=tar HEAD | remote "cat > /tmp/$APP-deploy.tar"
remote "set -e; cd /opt
	rm -rf $APP.new; mkdir $APP.new
	tar -xf /tmp/$APP-deploy.tar -C $APP.new; rm /tmp/$APP-deploy.tar
	echo $REV > $APP.new/REVISION
	if [ -d $APP/.venv ]; then mv $APP/.venv $APP.new/.venv; fi
	rm -rf $APP.old; if [ -d $APP ]; then mv $APP $APP.old; fi
	mv $APP.new $APP
	cd $APP && sh deploy/install.sh"
