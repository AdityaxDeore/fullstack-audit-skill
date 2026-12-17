# PHP (Laravel, WordPress, plain PHP)

## Laravel
- **Debug and keys:** `APP_DEBUG=true` in production (`.env`, `config/app.php`) leaks env and stack traces; old Ignition versions with debug on allowed RCE (CVE-2021-3129). `APP_KEY` committed to the repo lets attackers forge encrypted cookies and signed URLs, and has enabled deserialization RCE through cookie decryption.
- **Authorization:** controllers that fetch by id (`Order::find($id)`, route-model binding `Order $order`) without `$this->authorize('view', $order)`, a policy, a Gate, or a scoped query (`$request->user()->orders()->findOrFail($id)`). Route-model binding loads any record by default; `scopeBindings()` only scopes nested bindings.
- **Middleware:** routes outside the `auth` middleware group; `can:` middleware on some routes but not their siblings; API routes in `routes/api.php` without `auth:sanctum`.
- **Mass assignment:** `protected $guarded = [];` or `$fillable` including `role`, `is_admin`, `balance`, `user_id`; `Model::create($request->all())` / `->update($request->all())` instead of `$request->validated()` or `only([...])`.
- **SQL:** `DB::raw`, `whereRaw`, `selectRaw`, `orderByRaw`, `havingRaw`, `DB::select("... $var")` with user input; `orderBy($request->sort)` (column names can't be bound: needs an allowlist).
- **XSS:** Blade `{!! $var !!}` with user data; `{{ }}` is escaped. `Html::` helpers with raw input. JavaScript contexts: `var x = '{{ $var }}'` is not safe for every input; prefer `@json($var)`.
- **CSRF:** routes added to `VerifyCsrfToken::$except` (or `validateCsrfTokens(except: [...])` in Laravel 11+).
- **Uploads:** `storeAs($dir, $request->file('f')->getClientOriginalName())`; validation by extension only; public disk serving user HTML/SVG/PHP. Validate with `mimes:` plus storing outside `public/`.
- **Deserialization:** `unserialize()` on cookies, request data or cache values an attacker controls.
- **Signed URLs / password reset:** routes using signed URLs but missing the `signed` middleware.

## WordPress (themes and plugins)
- **AJAX handlers:** `add_action('wp_ajax_nopriv_xxx', ...)` is callable by anyone; `wp_ajax_xxx` by any logged-in user, including subscribers. Each handler needs `check_ajax_referer()` / `wp_verify_nonce()` (CSRF) **and** `current_user_can('capability')` (authorization). Nonces are not authorization.
- **REST routes:** `register_rest_route(..., ['permission_callback' => '__return_true'])` on anything non-public; missing `permission_callback` entirely.
- **Admin pages / `admin_init` / `admin_post_*`:** `admin_init` runs for any logged-in user visiting `admin-ajax.php`, so capability checks are still needed there.
- **SQL:** `$wpdb->query/get_results/get_var/get_row("... $var ...")` without `$wpdb->prepare()`; `prepare` with the variable concatenated into the format string defeats it; `esc_sql` alone inside unquoted contexts (`LIMIT`, `ORDER BY`).
- **XSS:** `echo $_GET[...]`, `echo get_option(...)` / post meta without `esc_html`, `esc_attr`, `esc_url`, `wp_kses`; `add_query_arg()` output echoed without `esc_url`.
- **Files:** `move_uploaded_file` without `wp_check_filetype_and_ext`; `include`/`require` with user input (LFI); `file_get_contents($_GET['url'])` (SSRF/LFI).
- **Options:** `update_option($_POST['name'], $_POST['value'])`: arbitrary option update (for example `users_can_register` + `default_role=administrator`) is Critical.
- **Unauthenticated `init` hooks** processing `$_POST`/`$_GET` actions.
- **Outdated core, plugins and themes:** record versions (`wp-content/plugins/*/readme.txt`, `Version:` headers) and report known-vulnerable ones as dependency advisories, with reachability checked where possible.
- **Config:** `WP_DEBUG_DISPLAY` true in production; `wp-config.php` backups (`wp-config.php.bak`) web-accessible; `xmlrpc.php` enabled (brute-force amplification, Low/Medium); directory listing on `uploads/`.

## Plain PHP
- `include`/`require` with `$_GET`/`$_POST` (LFI/RFI), `extract($_POST)` (variable overwrite), `eval`, `assert` with strings, `preg_replace` with `/e`, `system`/`exec`/`shell_exec`/`passthru`/backticks with user input.
- `mysqli_query`/`PDO::query` with interpolated variables (use prepared statements with bound parameters).
- Loose comparison in auth: `if ($hash == $input)` (magic hashes like `0e123...`), `strcmp` with arrays returning null, `in_array` without strict mode.
- `md5`/`sha1` for passwords instead of `password_hash`/`password_verify`.
- Sessions: `session_regenerate_id(true)` missing after login; `session.cookie_httponly`/`secure` off.
- `header("Location: " . $_GET['url'])`: open redirect; header injection on very old PHP.
- `unserialize($_COOKIE[...])`: object injection.

## Tools
`composer audit` (dependencies). WPScan (for WordPress, against the user's own site only, with permission). `php -l` for syntax checks after fixes.
