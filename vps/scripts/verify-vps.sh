set -eu
backup_dir=/opt/pahany-backups/2026-10-04-initial
install -d -m 700 "$backup_dir"
cd /opt/pahany
tar -czf "$backup_dir/code.tar.gz" .build dist package.json migrations scripts
cp .env "$backup_dir/runtime.env"
chmod 600 "$backup_dir/runtime.env"
python3 - <<'PY'
import sqlite3
source=sqlite3.connect('/opt/pahany/data/pahany.sqlite')
dest=sqlite3.connect('/opt/pahany-backups/2026-10-04-initial/pahany.sqlite')
source.backup(dest)
print('SQLite integrity:', source.execute('PRAGMA integrity_check').fetchone()[0])
print('products:',source.execute('SELECT count(*) FROM products').fetchone()[0])
print('images:',source.execute('SELECT count(*) FROM product_images').fetchone()[0])
print('forwarded receipts:',source.execute('SELECT count(*) FROM forwarded_posts').fetchone()[0])
source.close();dest.close()
PY
cp -a data/uploads "$backup_dir/uploads"
systemctl is-active pahany caddy
journalctl -u pahany --since '-10 minutes' --no-pager | tail -8
