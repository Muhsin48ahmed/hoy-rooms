"""Local preview server that tells browsers not to reuse old copies of files.

Python's built-in server sends no caching instructions, so browsers (Safari especially) keep
showing an old stylesheet or script after it changes. This one marks every file "no-cache":
the browser checks for a newer version on each load, and still reuses unchanged files.

    python3 tools/serve.py          # serves this site on http://localhost:8000
    python3 tools/serve.py 9000     # another port
"""
import functools
import http.server
import os
import sys

DEFAULT_PORT = 8000
SITE_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_PORT
    handler = functools.partial(NoCacheHandler, directory=SITE_ROOT)
    with http.server.ThreadingHTTPServer(("", port), handler) as server:
        print(f"Serving {SITE_ROOT} on http://localhost:{port} (no-cache)")
        server.serve_forever()


if __name__ == "__main__":
    main()
