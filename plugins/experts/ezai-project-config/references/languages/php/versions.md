# PHP Versions & RFCs

Load with `config.md` for any task that writes PHP syntax, picks a framework or tool
version, or sets `require.php`.

PHP's equivalent of PEPs is the **RFC** (`wiki.php.net/rfc`): every language change is a
voted RFC with a target version. **PSRs** and **PERs** (PHP-FIG) standardise shared
interfaces and coding style.

## The rule — the floor gates the feature

A feature is usable only if the project's **floor** (`require.php` in `composer.json`)
is at least the version that introduced it. The dev interpreter never decides.

- **New project** — `"php": ">=8.5"`.
- **Existing project** — keep its floor; raising it is a breaking change for its users.
- **Libraries** — the floor is also capped by the frameworks and tools below.

## Lifecycle

Two years of active support, then two years of security fixes only; a new minor every
November. Source: `php.net/supported-versions`.

| Version | Release    | Active support until | Security until | Status (2026-12) |
| :------ | :--------- | :------------------- | :------------- | :--------------- |
| 8.6     | 2026-11-19 | 2028-12-31           | 2030-12-31     | Active           |
| 8.5     | 2025-11-20 | 2027-12-31           | 2029-12-31     | Active           |
| 8.4     | 2024-11-21 | 2026-12-31           | 2028-12-31     | Active           |
| 8.3     | 2023-11-23 | 2025-12-31           | 2027-12-31     | Security only    |
| 8.2     | 2022-12-08 | 2024-12-31           | 2026-12-31     | Security only    |
| 8.1     | 2021       | —                    | ended          | End of life      |

Never target an end-of-life version as a floor. The CI matrix runs from the floor up to the
latest release.

## Features by floor

### 8.1

- Enums (backed `enum Status: string`), `readonly` properties, `never`, first-class
  callables `strlen(...)`, `new` in initializers, pure intersection types, fibers,
  `final` class constants, `0o` octal prefix.
- Deprecated: passing `null` to non-nullable internal parameters, `Serializable`.

### 8.2

- `readonly class` (every property readonly — don't repeat `readonly` on each one), DNF
  types `(A&B)|null`, `true` / `false` / `null` as types, `Random\Randomizer`, constants in
  traits, `#[\SensitiveParameter]`.
- Deprecated: dynamic properties (opt-out `#[\AllowDynamicProperties]`), `${}`
  interpolation, `utf8_encode` / `utf8_decode`.

### 8.3

- Typed class constants, `#[\Override]`, `json_validate()`, dynamic class constant fetch
  `Foo::{$name}`, readonly properties re-initialisable in `__clone`.
- Deprecated: `get_class()` without argument, `assert.*` INI settings.

### 8.4

- Property hooks, asymmetric visibility (`public private(set)`), lazy objects,
  `#[\Deprecated]`, `new Foo()->bar()` without parentheses, `array_find()` /
  `array_find_key()` / `array_any()` / `array_all()`, HTML5 DOM (`Dom\HTMLDocument`),
  `BcMath\Number`, new JIT (IR-based; **off by default**, `opcache.jit=disable`).
- Deprecated: implicitly nullable parameters (`Foo $x = null` → `?Foo $x = null`),
  `E_STRICT`, `trigger_error()` with `E_USER_ERROR`.
- Unbundled to PECL: IMAP, OCI8, PDO_OCI, pspell.

### 8.5 — default floor

- Pipe operator: `$slug = $title |> trim(...) |> strtolower(...);`
- `clone($obj, ['prop' => $value])` — "with-ers" on readonly objects.
- `#[\NoDiscard]` — warns when a return value is ignored.
- URI extension, always available: `Uri\Rfc3986\Uri`, `Uri\WhatWg\Url`.
- `array_first()` / `array_last()`; closures and first-class callables in constant
  expressions; persistent cURL share handles.
- OPcache is always compiled in: don't install it, remove `zend_extension=opcache`.
- Deprecated: backtick operator, non-canonical casts (`(integer)`, `(boolean)`,
  `(double)`, `(binary)`), `null` as an array offset, `case X;` with a semicolon;
  `__sleep()` / `__wakeup()` soft-deprecated in favour of `__serialize()` /
  `__unserialize()`.

### 8.6

- Partial function application: `array_filter($versions, version_compare(?, '8.6', '>='))`.
- Default values on readonly properties, including in readonly classes.
- `\Time\Duration`, `clamp()`, `SortDirection` enum, `Io\Poll`, `Uri\Rfc3986\UriBuilder`.
- `#[\Override]` on class constants and enum cases.
- Deprecated: `return` inside `finally`, returning a value from `__construct()` /
  `__destruct()`, `mb_ereg*()` / `mb_split()`, `spl_object_hash()` (use
  `spl_object_id()`), `strcoll()`, the `is_long` / `is_integer` / `is_double` /
  `doubleval` aliases.

## Ecosystem floors

Frameworks and tools raise the floor on their own. Check them before choosing one.

| Package               | Current                     | PHP required                                  |
| :-------------------- | :-------------------------- | :-------------------------------------------- |
| Symfony               | 8.2 (stable), 7.4 (LTS)     | 8.x → 8.4+; 7.4 LTS → 8.2+ (security to 2029-11) |
| Laravel               | 13 (2026-03), 12            | 13 → 8.3–8.5; 12 → 8.2–8.5 (security to 2027-02) |
| PHPUnit               | 13 (12 until 2027-02)       | 13 → 8.4+; 12 → 8.3+; 11 and older: life support |
| Pest                  | 5                           | 8.4+ (built on PHPUnit 13)                    |
| PHPStan               | 2.x — levels 0–10           | Level 10 (new in 2.0) is strict on `mixed`    |
| Larastan              | 3.x                         | 8.2+, Laravel 11.15+                          |
| FrankenPHP            | —                           | 8.2+                                          |

## PSR / PER — the standards to follow

| Standard        | Use                                                                    |
| :-------------- | :--------------------------------------------------------------------- |
| PER Coding Style 3.x | The coding style — replaces PSR-12 (and PSR-2, deprecated). In PHP-CS-Fixer: `@PER-CS` |
| PSR-4           | Autoloading — always, through Composer                                 |
| PSR-3           | `LoggerInterface` — type-hint it, never a concrete logger              |
| PSR-7 / 17 / 18 | HTTP messages, factories, client — depend on these, not on Guzzle directly |
| PSR-11          | `ContainerInterface`                                                   |
| PSR-14          | Event dispatcher                                                       |
| PSR-15          | HTTP middleware and request handlers                                   |
| PSR-20          | `ClockInterface` — inject the clock instead of calling `new \DateTimeImmutable()` |

PSR-0 and PSR-2 are deprecated; PSR-5 (PHPDoc) and PSR-19 are still drafts.

## PHP-CS-Fixer migration sets

Enable the migration set of the **floor**, never above it: `@PHP8x4Migration`,
`@PHP8x5Migration` (and their `:risky` variants). The old names `@PHP84Migration` /
`@PHP85Migration` are deprecated. There is no 8.6 set yet.
