# Python web (Django, Django REST Framework, Flask, FastAPI)

## Django
- **Settings:** `DEBUG = True` in production settings (leaks settings and stack traces), `SECRET_KEY` hard-coded in the repo (session and password-reset token forgery, signed cookie tampering), `ALLOWED_HOSTS = ['*']` (host header attacks on reset emails), `SESSION_COOKIE_SECURE`/`CSRF_COOKIE_SECURE` false behind HTTPS.
- **Views without access control:** function views missing `@login_required` / `@permission_required`; class views missing `LoginRequiredMixin`/`PermissionRequiredMixin`; and above all, querysets not scoped to the user: `Order.objects.get(pk=pk)` instead of `request.user.orders.get(pk=pk)`.
- **SQL:** `raw()`, `extra()`, `RawSQL`, `cursor.execute()` with `%` formatting or f-strings (parameters must be passed separately); `order_by(request.GET['sort'])` without an allowlist.
- **ORM injection via kwargs:** `Model.objects.filter(**request.GET.dict())` lets users filter on any field (`password__startswith=`).
- **XSS:** `mark_safe`, `|safe`, `{% autoescape off %}`, `format_html` misused with pre-formatted strings.
- **CSRF:** `@csrf_exempt` on state-changing views that use session auth.
- **Files:** `FileResponse(open(os.path.join(MEDIA_ROOT, name)))` without containment; user uploads served from the app domain.
- **Mass assignment:** `ModelForm` with `fields = '__all__'` or `exclude` lists on user-facing forms.

## Django REST Framework
- `DEFAULT_PERMISSION_CLASSES` = `AllowAny` (the default when unset!) with views that don't override it.
- `get_queryset()` returning `Model.objects.all()` instead of filtering by `request.user`; object-level permissions (`has_object_permission`) only run when `get_object()` is used, not in custom list/update logic.
- Serializers with `fields = '__all__'` exposing sensitive fields on read, or accepting `is_staff`, `owner`, `role` on write (`read_only_fields` missing).
- `@action` methods on viewsets with weaker `permission_classes` than the viewset.

## Flask
- `app.run(debug=True)` or `FLASK_DEBUG=1` reachable from the network: the Werkzeug debugger console allows remote code execution (Critical when exposed).
- `render_template_string(user_input)` or building templates by string concatenation: server-side template injection, often RCE.
- `app.secret_key` hard-coded: Flask's session cookie is signed, not encrypted. With the key, users can forge sessions (`{"user_id": 1, "is_admin": true}`); without it, they can still read the contents.
- `send_file`/`send_from_directory` with user paths: `send_from_directory` is safe-ish; `send_file(os.path.join(...))` is not.
- Routes missing `@login_required` (Flask-Login) while siblings have it.
- `Markup(user_input)`, `|safe` in Jinja.

## FastAPI
- Routes missing `Depends(get_current_user)` while siblings have it; a router-level `dependencies=[...]` applied to only some routers.
- Path operations looking up `item_id` without checking `item.owner_id == current_user.id`.
- No `response_model` (or a model including sensitive fields), so the whole ORM object is returned with hashed passwords and internal fields.
- Pydantic models used for updates that include `role`, `is_admin`, `owner_id` (mass assignment); `model.dict()` spread into the ORM.
- `CORSMiddleware(allow_origins=["*"], allow_credentials=True)`: browsers reject `*` with credentials, but `allow_origin_regex=".*"` reflects any origin and works. Treat it as permissive.
- SQLAlchemy `text(f"...")` or `session.execute(f"...")`.
- JWT via `python-jose`/`PyJWT`: `jwt.decode(..., options={"verify_signature": False})`, no `algorithms=[...]`.

## Python-wide
- `pickle.loads`, `yaml.load` without `SafeLoader`, `shelve`, `jsonpickle` on untrusted data: RCE.
- `subprocess.*(..., shell=True)` or `os.system`/`os.popen` with user input.
- `eval`/`exec` with user input.
- `requests.get(user_url)` (SSRF); `verify=False` on outbound calls.
- `hashlib.md5/sha1` for passwords (use `bcrypt`/`argon2`/Django's hashers).
- `random` (not `secrets`) for tokens, reset codes, session ids.
- `lxml` / `xml.etree` parsing untrusted XML: prefer `defusedxml`.
- Logging `request.data` including passwords or tokens.

## Tools
`pip-audit` (dependencies), `bandit -r .` (pattern scanner: treat output as leads), `python manage.py check --deploy` (Django production settings).
