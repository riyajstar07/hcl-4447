#!/usr/bin/env bash
# Redeploy HRMS to the EC2 server (no Docker).
#
#   ./deploy.sh                  -> frontend + all 4 services
#   ./deploy.sh frontend         -> only the HTML/CSS/JS
#   ./deploy.sh attendance payroll
#
# Services: eureka attendance payroll gateway frontend
# Jars are built ON the server (it has a faster connection to Maven Central).
set -euo pipefail

HOST="${HOST:-ubuntu@13.60.189.73}"
KEY="${KEY:-$(cd "$(dirname "$0")/../.." && pwd)/rashu.pem}"
cd "$(dirname "$0")"

TARGETS=("$@")
[ ${#TARGETS[@]} -eq 0 ] && TARGETS=(frontend eureka attendance payroll gateway)

echo "→ Uploading source to $HOST"
COPYFILE_DISABLE=1 tar czf - --no-xattrs --exclude='*/target' --exclude='.idea' --exclude='.DS_Store' \
  Backend/hrmsEurekaServer Backend/hrmsAttendance Backend/hrmsPayroll Backend/hrmsapigateway Frontend/public |
  ssh -i "$KEY" "$HOST" 'rm -rf ~/hrms-src && mkdir -p ~/hrms-src && tar xzf - -C ~/hrms-src'

ssh -i "$KEY" "$HOST" "bash -s ${TARGETS[*]}" <<'REMOTE'
set -euo pipefail
declare -A DIR=([eureka]=hrmsEurekaServer [attendance]=hrmsAttendance [payroll]=hrmsPayroll [gateway]=hrmsapigateway)
declare -A PORT=([eureka]=8761 [attendance]=8081 [payroll]=8082 [gateway]=8080)

for t in "$@"; do
  if [ "$t" = frontend ]; then
    sudo rm -rf /var/www/hrms/* && sudo cp -r ~/hrms-src/Frontend/public/. /var/www/hrms/ && sudo chmod -R a+rX /var/www/hrms
    echo "✓ frontend updated"; continue
  fi
  d=${DIR[$t]:?unknown target $t}
  echo "→ Building $t"
  (cd ~/hrms-src/Backend/$d && chmod +x mvnw && ./mvnw -q -B -DskipTests package)
  sudo cp ~/hrms-src/Backend/$d/target/*-SNAPSHOT.jar /opt/hrms/$t.jar
  sudo systemctl restart hrms-$t
  for i in $(seq 1 90); do ss -tln | grep -q ":${PORT[$t]} " && break; sleep 2; done
  echo "✓ $t: $(systemctl is-active hrms-$t)"
done
rm -rf ~/.m2/repository ~/hrms-src/Backend/*/target   # keep the small disk free
REMOTE
echo "Done → http://${HOST#*@}/"
