set -eu
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq curl ca-certificates xz-utils debian-keyring debian-archive-keyring apt-transport-https gnupg > /tmp/pahany-apt.log 2>&1
cd /tmp
curl -fsSLO https://nodejs.org/dist/v24.18.1/node-v24.18.1-linux-x64.tar.xz
curl -fsSLO https://nodejs.org/dist/v24.18.1/SHASUMS256.txt
awk '$2=="node-v24.18.1-linux-x64.tar.xz"' SHASUMS256.txt | sha256sum -c -
tar -xJf node-v24.18.1-linux-x64.tar.xz -C /opt
ln -sf /opt/node-v24.18.1-linux-x64/bin/node /usr/local/bin/node
curl -1fsSL https://dl.cloudsmith.io/public/caddy/stable/gpg.key | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1fsSL https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt > /etc/apt/sources.list.d/caddy-stable.list
chmod o+r /usr/share/keyrings/caddy-stable-archive-keyring.gpg /etc/apt/sources.list.d/caddy-stable.list
apt-get update -qq
apt-get install -y -qq caddy >> /tmp/pahany-apt.log 2>&1
id pahany >/dev/null 2>&1 || useradd --system --home /opt/pahany --shell /usr/sbin/nologin pahany
install -d -o pahany -g pahany -m 750 /opt/pahany /opt/pahany/data /opt/pahany/data/uploads
node --version
caddy version
