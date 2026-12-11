# Tooling — PHP

Load for CI installs, dependency security, PHP extensions, or choosing an application
server. Composer has no competitor: unlike Python or JS, there is no manager to detect.

## Composer in CI

There is no `--frozen-lockfile`. `composer install` already installs exactly what
`composer.lock` lists; what CI must catch is a lock that no longer matches
`composer.json`:

```bash
composer validate --strict --check-lock     # fails on warnings and on a stale lock
composer install --no-interaction --prefer-dist
composer audit                               # fails on known advisories by default
```

- Never `composer update` in CI.
- Production images: `composer install --no-dev --no-scripts --optimize-autoloader`.
- `composer bump` raises the lower bounds in `composer.json` to the installed versions —
  for applications only, not libraries.

## Dependency security policies (Composer 2.11)

Configured under `config.policy` in `composer.json`.

| Policy                        | Default | Effect                                                         |
| :---------------------------- | :------ | :------------------------------------------------------------- |
| `policy.advisories.block`     | `true`  | `update` / `require` refuse versions with a known advisory     |
| `policy.advisories.audit`     | `fail`  | `composer audit` exits non-zero on an advisory                 |
| `policy.abandoned.audit`      | `fail`  | Abandoned packages fail the audit (blocking stays `false`)     |
| `policy.cooldown.period`      | off     | Delay before a new release can be installed, e.g. `"7 days"`   |

```json
{
    "config": {
        "policy": {
            "cooldown": { "period": "3 days" }
        }
    }
}
```

- The cooldown is Composer's equivalent of pnpm's `minimumReleaseAge`: enable it on
  applications; bypass once with `--no-cooldown` for an urgent security fix.
- Never set `"policy": false` — it disables all enforcement, audit included.
- `audit.block-insecure` is the deprecated spelling of `policy.advisories.block`.

## PHP extensions

| Extension source                         | Install with                                   |
| :--------------------------------------- | :--------------------------------------------- |
| Bundled with PHP (`pdo_pgsql`, `intl`…)  | `docker-php-ext-install` in the official image |
| Third-party (`redis`, `xdebug`, `apcu`…) | **PIE** — `pie install <vendor>/<extension>`   |
| GitHub Actions                           | `shivammathur/setup-php` → `extensions:`       |

PIE (PHP Foundation) is the official extension installer and replaces PECL, which is
deprecated: don't write new `pecl install` instructions. Declare every required extension
in `composer.json` (`"ext-intl": "*"`) so Composer checks it.

OPcache needs neither: it is built in from PHP 8.5.

## Application servers

| Server              | When                                                                  |
| :------------------ | :-------------------------------------------------------------------- |
| PHP-FPM + nginx     | Default — shared-nothing requests, the most widely understood setup   |
| FrankenPHP          | Single binary (Caddy-based, PHP 8.2+), HTTPS and HTTP/3 built in, worker mode |
| Laravel Octane      | Laravel on long-lived workers: FrankenPHP, Swoole or RoadRunner        |

Worker modes keep the application in memory between requests: static state, singletons
and unclosed connections leak across requests. Adopt them only with tests that run several
requests on the same worker.
