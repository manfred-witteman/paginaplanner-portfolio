# Paginaplanner — AI-first engineering portfolio

**Manfred Witteman** · Product engineering · AI-assisted development · Human-centred software

Paginaplanner is a working publishing prototype for planning and composing newspaper pages. It combines a browser-based editorial workspace, a Python backend, SQLite, AI-assisted editorial operations and Adobe InDesign rendering. It puts the editor and designer in control and treats responsiveness, privacy and traceable decisions as architectural requirements.

This public repository is a **selected engineering portfolio, not the complete application**. The four source files in `lube/` and `web/js/` are authentic snapshots from the original private project's source, inspected before sharing. They are accompanied by a small, runnable offline test suite created for the portfolio. No live editorial material, account databases, credentials, InDesign templates, or private repository history is included.

## What to inspect

| Example | Code | Verification |
|---|---|---|
| Authorize AI processing by purpose, content classification and allowed execution location | [`lube/ai.py`](lube/ai.py) | [AI policy tests](tests/test_ai_policy.py) |
| Safely retain only supported rich-text formatting from untrusted input | [`lube/tekstinhoud.py`](lube/tekstinhoud.py) | [Text input tests](tests/test_text_input.py) |
| Give the user a meaningful reason for a denied action, appropriate to their role or assignment | [`web/js/rechten.js`](web/js/rechten.js) | [Browser permission tests](tests/browser-rights.test.mjs) |
| Organize state for editing, asynchronous rendering, collaboration and user preferences | [`web/js/toestand.js`](web/js/toestand.js) | [Browser permission tests](tests/browser-rights.test.mjs); integration with the full application is outside this export |

- [Product requirements and user experience](docs/requirements.md)
- [Agent workflow and historical engineering evidence](docs/engineering-evidence.md)
- [Agent instructions](AGENTS.md) and [repository-local skills](.agents/skills/)
- [Local demonstration using the original application](docs/local-demo.md)
- [Source provenance and limits](docs/provenance.md)

## Run offline checks

Python 3.11+ and Node.js 20+; no third-party packages, model credentials, network calls or live data required.

```sh
python3 -m unittest discover -s tests -p 'test_*.py' -v
node --test tests/browser-rights.test.mjs
```

The Python tests exercise the selected production modules with isolated test doubles for dependencies outside this export. The JavaScript tests exercise the actual browser permission logic with synthetic state. They are focused verification of this portfolio, not the full private application's integration and native-renderer acceptance suite.

For a more complete technical demonstration, I can show the original application, redacted development handovers, agent collaboration and real workflow in a controlled environment.

The public code is provided for portfolio review; no open-source license is asserted by this export.
